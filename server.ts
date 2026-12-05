import 'dotenv/config';
import crypto from 'crypto';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

type OAuthProviderKey = 'google' | 'youtube' | 'tiktok' | 'instagram';

interface PendingOAuthState {
  platform: OAuthProviderKey;
  createdAt: number;
}

const pendingOAuthStates = new Map<string, PendingOAuthState>();
const STATE_TTL_MS = 10 * 60 * 1000;

function prunePendingStates() {
  const now = Date.now();
  for (const [key, entry] of pendingOAuthStates.entries()) {
    if (now - entry.createdAt > STATE_TTL_MS) {
      pendingOAuthStates.delete(key);
    }
  }
  if (pendingOAuthStates.size > 500) {
    const oldestKey = pendingOAuthStates.keys().next().value;
    if (oldestKey) pendingOAuthStates.delete(oldestKey);
  }
}

function getAppBaseUrl(): string {
  const envUrl = process.env.APP_URL?.trim();
  if (envUrl && envUrl !== 'MY_APP_URL') {
    return envUrl.replace(/\/+$/, '');
  }
  return `http://localhost:${PORT}`;
}

function isValidPublicClientId(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^[a-zA-Z0-9._\-]{6,140}$/.test(value.trim())
  );
}

const PROVIDER_SCOPES: Record<OAuthProviderKey, string[]> = {
  google: ['openid', 'email', 'profile'],
  youtube: [
    'openid',
    'email',
    'profile',
    'https://www.googleapis.com/auth/youtube.readonly',
    'https://www.googleapis.com/auth/youtube.upload',
  ],
  tiktok: ['user.info.basic', 'video.list', 'video.upload', 'video.publish'],
  instagram: [
    'instagram_business_basic',
    'instagram_business_content_publish',
    'instagram_business_manage_insights',
  ],
};

function getConfiguredServerClientId(
  platform: OAuthProviderKey
): string | null {
  if (platform === 'google' || platform === 'youtube') {
    const id = process.env.GOOGLE_CLIENT_ID?.trim();
    return id || null;
  }
  if (platform === 'tiktok') {
    const id = process.env.TIKTOK_CLIENT_KEY?.trim();
    return id || null;
  }
  if (platform === 'instagram') {
    const id = process.env.INSTAGRAM_CLIENT_ID?.trim();
    return id || null;
  }
  return null;
}

function buildOAuthAuthorizeUrl(
  platform: OAuthProviderKey,
  clientId: string,
  redirectUri: string,
  state: string
): string {
  if (platform === 'tiktok') {
    const params = new URLSearchParams({
      client_key: clientId,
      scope: PROVIDER_SCOPES.tiktok.join(','),
      response_type: 'code',
      redirect_uri: redirectUri,
      state,
    });
    return `https://www.tiktok.com/v2/auth/authorize/?${params.toString()}`;
  }

  if (platform === 'youtube' || platform === 'google') {
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: PROVIDER_SCOPES[platform].join(' '),
      access_type: 'offline',
      prompt: 'consent select_account',
      state,
    });
    return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
  }

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: PROVIDER_SCOPES.instagram.join(','),
    state,
  });
  return `https://www.instagram.com/oauth/authorize?${params.toString()}`;
}

function safeJsonForScript(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}

function renderPopupCallbackHtml(payload: Record<string, unknown>): string {
  const serialized = safeJsonForScript(payload);
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>AudienceOS Authorization</title>
    <style>
      body { font-family: system-ui, sans-serif; background: #070d1f; color: #e2e8f0; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 24px; text-align: center; }
      .box { max-width: 380px; padding: 24px; border-radius: 16px; border: 1px solid rgba(148,163,184,0.2); background: rgba(15,23,42,0.85); }
      h1 { font-size: 18px; margin: 0 0 8px; color: #fff; }
      p { font-size: 13px; color: #94a3b8; margin: 0; line-height: 1.5; }
    </style>
  </head>
  <body>
    <div class="box">
      <h1>Authorization Complete</h1>
      <p>Returning to AudienceOS. You can close this window if it does not close automatically.</p>
    </div>
    <script>
      (function () {
        var data = ${serialized};
        if (window.opener) {
          window.opener.postMessage(data, '*');
          window.close();
        } else {
          window.location.href = '/';
        }
      })();
    </script>
  </body>
</html>`;
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getUpstreamErrorPayload(error: unknown): {
  status: number;
  message: string;
} {
  const raw = error instanceof Error ? error.message : String(error);
  if (/403|PERMISSION_DENIED/i.test(raw)) {
    return {
      status: 403,
      message:
        'Gemini API access was denied. Please check your GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (/429|RESOURCE_EXHAUSTED/i.test(raw)) {
    return {
      status: 429,
      message:
        'Rate limit reached on the Gemini API key. Please wait a moment and try again.',
    };
  }
  if (/400|API_KEY_INVALID/i.test(raw)) {
    return {
      status: 400,
      message:
        'Invalid Gemini API key. Please verify GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  return {
    status: 500,
    message: 'Could not complete the AI request right now. Please try again.',
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/oauth/config', (_req: Request, res: Response) => {
    const baseUrl = getAppBaseUrl();
    const googleClientId = getConfiguredServerClientId('google');
    const tiktokClientId = getConfiguredServerClientId('tiktok');
    const instagramClientId = getConfiguredServerClientId('instagram');
    const aiConfigured = getGeminiClient() !== null;

    res.json({
      appUrl: baseUrl,
      aiConfigured,
      redirectUris: {
        google: `${baseUrl}/auth/callback/google`,
        youtube: `${baseUrl}/auth/callback/youtube`,
        tiktok: `${baseUrl}/auth/callback/tiktok`,
        instagram: `${baseUrl}/auth/callback/instagram`,
      },
      providers: {
        google: {
          configured: Boolean(googleClientId),
          hasServerSecret: Boolean(process.env.GOOGLE_CLIENT_SECRET?.trim()),
          clientId: googleClientId ?? '',
        },
        youtube: {
          configured: Boolean(googleClientId),
          hasServerSecret: Boolean(process.env.GOOGLE_CLIENT_SECRET?.trim()),
          clientId: googleClientId ?? '',
        },
        tiktok: {
          configured: Boolean(tiktokClientId),
          hasServerSecret: Boolean(process.env.TIKTOK_CLIENT_SECRET?.trim()),
          clientId: tiktokClientId ?? '',
        },
        instagram: {
          configured: Boolean(instagramClientId),
          hasServerSecret: Boolean(process.env.INSTAGRAM_CLIENT_SECRET?.trim()),
          clientId: instagramClientId ?? '',
        },
      },
    });
  });

  app.get('/api/oauth/:platform/url', (req: Request, res: Response) => {
    const rawPlatform = String(req.params.platform || '').toLowerCase();
    if (
      rawPlatform !== 'google' &&
      rawPlatform !== 'youtube' &&
      rawPlatform !== 'tiktok' &&
      rawPlatform !== 'instagram'
    ) {
      res.status(400).json({ error: 'Unsupported OAuth provider.' });
      return;
    }

    const platform = rawPlatform as OAuthProviderKey;
    const baseUrl = getAppBaseUrl();
    const redirectUri = `${baseUrl}/auth/callback/${platform}`;
    const serverClientId = getConfiguredServerClientId(platform);
    const customClientId = isValidPublicClientId(req.query.clientId)
      ? req.query.clientId.trim()
      : null;

    const effectiveClientId = serverClientId ?? customClientId;
    if (!effectiveClientId) {
      res.json({
        configured: false,
        mode: 'preview',
        platform,
        redirectUri,
        scopes: PROVIDER_SCOPES[platform],
      });
      return;
    }

    prunePendingStates();
    const state = crypto.randomBytes(16).toString('hex');
    pendingOAuthStates.set(state, { platform, createdAt: Date.now() });

    const url = buildOAuthAuthorizeUrl(
      platform,
      effectiveClientId,
      redirectUri,
      state
    );

    res.json({
      configured: true,
      mode: 'live',
      platform,
      redirectUri,
      scopes: PROVIDER_SCOPES[platform],
      url,
    });
  });

  const handleOAuthCallback = async (req: Request, res: Response) => {
    const rawPlatform = String(
      req.params.platform || req.query.platform || ''
    ).toLowerCase();
    const state = typeof req.query.state === 'string' ? req.query.state : '';
    const code = typeof req.query.code === 'string' ? req.query.code : '';
    const oauthError =
      typeof req.query.error === 'string' ? req.query.error : '';

    if (oauthError) {
      res
        .status(400)
        .send(
          renderPopupCallbackHtml({
            type: 'OAUTH_AUTH_ERROR',
            error: 'Authorization was cancelled or declined at the provider.',
          })
        );
      return;
    }

    if (!state || !pendingOAuthStates.has(state)) {
      res
        .status(400)
        .send(
          renderPopupCallbackHtml({
            type: 'OAUTH_AUTH_ERROR',
            error: 'Invalid or expired authorization session. Please try again.',
          })
        );
      return;
    }

    const pending = pendingOAuthStates.get(state)!;
    pendingOAuthStates.delete(state);

    const platform =
      rawPlatform === 'google' ||
      rawPlatform === 'youtube' ||
      rawPlatform === 'tiktok' ||
      rawPlatform === 'instagram'
        ? (rawPlatform as OAuthProviderKey)
        : pending.platform;

    if (platform !== pending.platform) {
      res
        .status(400)
        .send(
          renderPopupCallbackHtml({
            type: 'OAUTH_AUTH_ERROR',
            error: 'OAuth provider mismatch.',
          })
        );
      return;
    }

    const baseUrl = getAppBaseUrl();
    const redirectUri = `${baseUrl}/auth/callback/${platform}`;
    let accountName =
      platform === 'tiktok'
        ? 'TikTok Creator'
        : platform === 'youtube'
          ? 'YouTube Channel'
          : platform === 'instagram'
            ? 'Instagram Creator'
            : 'Google Account';
    let handle =
      platform === 'tiktok'
        ? '@tiktok_creator'
        : platform === 'youtube'
          ? '@youtube_channel'
          : platform === 'instagram'
            ? '@instagram_creator'
            : '@google_creator';
    let connectedEmail = '';

    try {
      if (
        code &&
        (platform === 'google' || platform === 'youtube') &&
        process.env.GOOGLE_CLIENT_ID?.trim() &&
        process.env.GOOGLE_CLIENT_SECRET?.trim()
      ) {
        const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            code,
            client_id: process.env.GOOGLE_CLIENT_ID.trim(),
            client_secret: process.env.GOOGLE_CLIENT_SECRET.trim(),
            redirect_uri: redirectUri,
            grant_type: 'authorization_code',
          }),
        });
        if (tokenRes.ok) {
          const tokenData = (await tokenRes.json()) as {
            access_token?: string;
          };
          if (tokenData.access_token) {
            const profileRes = await fetch(
              'https://www.googleapis.com/oauth2/v2/userinfo',
              {
                headers: {
                  Authorization: `Bearer ${tokenData.access_token}`,
                },
              }
            );
            if (profileRes.ok) {
              const profile = (await profileRes.json()) as {
                name?: string;
                email?: string;
              };
              if (profile.name) accountName = profile.name.slice(0, 80);
              if (profile.email) {
                connectedEmail = profile.email.slice(0, 120);
                handle = `@${profile.email.split('@')[0].replace(/[^a-zA-Z0-9._]/g, '').slice(0, 40) || 'creator'}`;
              }
            }
          }
        }
      } else if (
        code &&
        platform === 'tiktok' &&
        process.env.TIKTOK_CLIENT_KEY?.trim() &&
        process.env.TIKTOK_CLIENT_SECRET?.trim()
      ) {
        const tokenRes = await fetch(
          'https://open.tiktokapis.com/v2/oauth/token/',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({
              client_key: process.env.TIKTOK_CLIENT_KEY.trim(),
              client_secret: process.env.TIKTOK_CLIENT_SECRET.trim(),
              code,
              grant_type: 'authorization_code',
              redirect_uri: redirectUri,
            }),
          }
        );
        if (tokenRes.ok) {
          const tokenData = (await tokenRes.json()) as {
            access_token?: string;
          };
          if (tokenData.access_token) {
            const userRes = await fetch(
              'https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name,username',
              {
                headers: {
                  Authorization: `Bearer ${tokenData.access_token}`,
                },
              }
            );
            if (userRes.ok) {
              const userJson = (await userRes.json()) as {
                data?: { user?: { display_name?: string; username?: string } };
              };
              const u = userJson.data?.user;
              if (u?.display_name) accountName = u.display_name.slice(0, 80);
              if (u?.username) {
                handle = u.username.startsWith('@')
                  ? u.username.slice(0, 60)
                  : `@${u.username.slice(0, 59)}`;
              }
            }
          }
        }
      } else if (
        code &&
        platform === 'instagram' &&
        process.env.INSTAGRAM_CLIENT_ID?.trim() &&
        process.env.INSTAGRAM_CLIENT_SECRET?.trim()
      ) {
        const tokenRes = await fetch(
          'https://api.instagram.com/oauth/access_token',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({
              client_id: process.env.INSTAGRAM_CLIENT_ID.trim(),
              client_secret: process.env.INSTAGRAM_CLIENT_SECRET.trim(),
              grant_type: 'authorization_code',
              redirect_uri: redirectUri,
              code,
            }),
          }
        );
        if (tokenRes.ok) {
          const tokenData = (await tokenRes.json()) as {
            access_token?: string;
          };
          if (tokenData.access_token) {
            const meRes = await fetch(
              `https://graph.instagram.com/me?fields=id,username,name&access_token=${encodeURIComponent(tokenData.access_token)}`
            );
            if (meRes.ok) {
              const me = (await meRes.json()) as {
                username?: string;
                name?: string;
              };
              if (me.name || me.username) {
                accountName = (me.name || me.username || accountName).slice(
                  0,
                  80
                );
              }
              if (me.username) {
                handle = me.username.startsWith('@')
                  ? me.username.slice(0, 60)
                  : `@${me.username.slice(0, 59)}`;
              }
            }
          }
        }
      }
    } catch {
      // Fall back cleanly to default display label while completing OAuth callback
    }

    const platformLabel =
      platform === 'tiktok'
        ? 'TikTok'
        : platform === 'youtube'
          ? 'YouTube'
          : platform === 'instagram'
            ? 'Instagram'
            : 'Google';

    res.send(
      renderPopupCallbackHtml({
        type: 'OAUTH_AUTH_SUCCESS',
        provider: platform,
        platform: platformLabel,
        accountName,
        handle,
        connectedEmail,
        scopes: PROVIDER_SCOPES[platform],
        authMode: 'oauth_live',
      })
    );
  };

  app.get(
    [
      '/auth/callback/:platform',
      '/auth/callback/:platform/',
      '/auth/callback',
      '/auth/callback/',
    ],
    handleOAuthCallback
  );

  app.post('/api/ai/assist', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured yet. Add your Gemini API key in Settings > Secrets to use the live AI Helper.',
      });
      return;
    }

    const body = req.body as {
      question?: unknown;
      language?: unknown;
      context?: unknown;
    };

    if (
      typeof body?.question !== 'string' ||
      body.question.trim().length === 0 ||
      body.question.length > 1000
    ) {
      res
        .status(400)
        .json({ error: 'Please enter a short question (1 to 1000 characters).' });
      return;
    }

    const language =
      typeof body.language === 'string' && body.language.trim().length <= 40
        ? body.language.trim()
        : 'English';

    let contextSummary = 'No specific channel metrics provided.';
    if (body.context && typeof body.context === 'object') {
      const ctx = body.context as Record<string, unknown>;
      const safeHandle =
        typeof ctx.handle === 'string' ? ctx.handle.slice(0, 60) : '@channel';
      const safePlatform =
        typeof ctx.platform === 'string' ? ctx.platform.slice(0, 40) : 'TikTok';
      const safeReach =
        typeof ctx.reach === 'number' ? ctx.reach.toLocaleString('en-US') : 'N/A';
      const safeViews =
        typeof ctx.views === 'number' ? ctx.views.toLocaleString('en-US') : 'N/A';
      const safeCountry =
        typeof ctx.topCountry === 'string' ? ctx.topCountry.slice(0, 60) : 'N/A';
      const safeLanguage =
        typeof ctx.topLanguage === 'string' ? ctx.topLanguage.slice(0, 40) : 'N/A';
      contextSummary = `Channel: ${safeHandle} (${safePlatform}), Reach: ${safeReach}, Total Views: ${safeViews}, Top Country: ${safeCountry}, Top Language: ${safeLanguage}.`;
    }

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Creator stats context: ${contextSummary}\n\nUser question: ${body.question.trim()}`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction: `You are AudienceOS Helper, a friendly creator coach. Explain social media and video analytics in simple, everyday words with zero confusing jargon. Respond entirely in ${language}. Keep answers clear, warm, and practical (around 3 to 5 short sentences or simple bullet points) with concrete tips the creator can apply today.`,
        },
      });

      const reply = (response.text ?? '').trim();
      if (!reply) {
        res.status(502).json({ error: 'The AI returned an empty answer.' });
        return;
      }
      res.json({ reply });
    } catch (error) {
      const mapped = getUpstreamErrorPayload(error);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/ai/translate', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured yet. Add your Gemini API key in Settings > Secrets to use live AI translation.',
      });
      return;
    }

    const body = req.body as {
      targetLanguage?: unknown;
      items?: unknown;
    };

    if (
      typeof body?.targetLanguage !== 'string' ||
      body.targetLanguage.trim().length === 0 ||
      body.targetLanguage.length > 40
    ) {
      res.status(400).json({ error: 'Please select a valid target language.' });
      return;
    }

    if (
      !Array.isArray(body.items) ||
      body.items.length === 0 ||
      body.items.length > 15 ||
      !body.items.every((x) => typeof x === 'string' && x.length <= 400)
    ) {
      res.status(400).json({
        error: 'Translation items must be 1 to 15 short text lines.',
      });
      return;
    }

    const targetLanguage = body.targetLanguage.trim();
    const items = body.items as string[];

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Translate each string in this JSON array into natural, easy-to-understand ${targetLanguage}. Keep numbers, @handles, and percentages intact. Return the exact same number of strings in the same order:\n${JSON.stringify(items)}`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              translatedItems: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: ['translatedItems'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        translatedItems?: string[];
      };
      if (
        !Array.isArray(parsed.translatedItems) ||
        parsed.translatedItems.length === 0
      ) {
        res.status(502).json({ error: 'Translation response was incomplete.' });
        return;
      }

      res.json({ translatedItems: parsed.translatedItems });
    } catch (error) {
      const mapped = getUpstreamErrorPayload(error);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AudienceOS server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
