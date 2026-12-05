import { useEffect, useState } from 'react';
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Plus,
} from 'lucide-react';
import {
  OAUTH_PROVIDERS,
  pickNextReadyProfile,
  type AuthMode,
  type ConnectedChannel,
  type OAuthProviderId,
  type ReadyProfilePreset,
  type SimplePlatform,
} from '../data/reachData';
import { OAuthConsentModal } from './OAuthConsentModal';

interface ConnectAccountsSectionProps {
  channels: ConnectedChannel[];
  isGoogleSignedIn: boolean;
  googleEmail: string | null;
  googleName: string | null;
  onAddOAuthChannel: (payload: {
    accountName: string;
    platform: SimplePlatform;
    handle: string;
    authMode: AuthMode;
    scopes: string[];
    connectedEmail?: string;
  }) => Promise<void>;
  onToggleConnect: (accountId: string) => Promise<void>;
  onViewReach: (channel: ConnectedChannel) => void;
  onOpenScheduler: () => void;
}

export function ConnectAccountsSection({
  channels,
  isGoogleSignedIn,
  googleEmail,
  googleName,
  onAddOAuthChannel,
  onToggleConnect,
  onViewReach,
  onOpenScheduler,
}: ConnectAccountsSectionProps) {
  const [modalState, setModalState] = useState<{
    providerId: OAuthProviderId;
    readyProfile: ReadyProfilePreset;
  } | null>(null);
  const [busyProvider, setBusyProvider] = useState<OAuthProviderId | null>(
    null
  );
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Listen for live OAuth popup completions when provider secrets are configured on the server
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const origin = event.origin || '';
      if (
        origin &&
        !origin.endsWith('.run.app') &&
        !origin.includes('localhost') &&
        !origin.includes('127.0.0.1')
      ) {
        return;
      }

      const data = event.data as
        | {
            type?: string;
            platform?: SimplePlatform;
            accountName?: string;
            handle?: string;
            connectedEmail?: string;
            scopes?: string[];
            error?: string;
          }
        | undefined;

      if (!data || typeof data.type !== 'string') return;

      if (data.type === 'OAUTH_AUTH_ERROR') {
        setBusyProvider(null);
        setErrorMessage(
          data.error || 'Authorization did not complete. Please try again.'
        );
        return;
      }

      if (data.type === 'OAUTH_AUTH_SUCCESS' && data.platform && data.handle) {
        setBusyProvider(null);
        setErrorMessage(null);
        const scopes = Array.isArray(data.scopes) ? data.scopes : [];
        void onAddOAuthChannel({
          accountName: data.accountName || `${data.platform} Account`,
          platform: data.platform,
          handle: data.handle,
          authMode: 'oauth_live',
          scopes,
          connectedEmail: data.connectedEmail || undefined,
        }).then(() => {
          setStatusMessage(
            `Connected ${data.accountName || data.handle} (${data.platform}).`
          );
        });
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [onAddOAuthChannel]);

  const handleOneClickConnect = async (providerId: OAuthProviderId) => {
    setErrorMessage(null);
    setStatusMessage(null);
    setBusyProvider(providerId);

    try {
      const res = await fetch(`/api/oauth/${providerId}/url`);
      if (res.ok) {
        const data = (await res.json()) as {
          configured?: boolean;
          url?: string;
        };
        if (data.configured && data.url) {
          const popup = window.open(
            data.url,
            'oauth_popup',
            'width=600,height=720'
          );
          if (popup) {
            setTimeout(() => setBusyProvider(null), 1500);
            return;
          }
        }
      }
    } catch {
      // Proceed smoothly to 1-step authorization modal
    }

    setBusyProvider(null);
    const readyProfile = pickNextReadyProfile(
      providerId,
      channels,
      googleName,
      googleEmail
    );
    setModalState({ providerId, readyProfile });
  };

  const activeChannels = channels.filter((c) => c.connected);
  const tiktokConnected = activeChannels.filter((c) => c.platform === 'TikTok');

  return (
    <section className="w-full max-w-5xl mx-auto pt-4 md:pt-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold text-white tracking-tight">
            Connect Accounts
          </h2>
          <p className="text-sm text-slate-300 mt-1">
            True 1-click connection for TikTok, Google / YouTube, and Instagram.
            No typing required.
          </p>
        </div>

        <div className="text-xs text-slate-300">
          {isGoogleSignedIn
            ? 'Synced to your Google account'
            : 'Saved in your browser session'}
        </div>
      </div>

      {statusMessage && (
        <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-xs text-emerald-100">
          {statusMessage}
        </div>
      )}

      {errorMessage && (
        <div className="p-3.5 rounded-xl bg-red-500/15 border border-red-400/30 text-xs text-red-200">
          {errorMessage}
        </div>
      )}

      {/* Big Clean 1-Click Platform Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {OAUTH_PROVIDERS.map((provider) => {
          const countForPlatform = activeChannels.filter(
            (c) =>
              c.platform === provider.platform ||
              (provider.id === 'youtube' && c.platform === 'Google')
          ).length;
          const isBusy = busyProvider === provider.id;

          return (
            <div
              key={provider.id}
              className="calm-card-elevated rounded-2xl p-6 flex flex-col justify-between gap-5"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-lg font-bold text-white">
                    {provider.cardTitle}
                  </h3>
                  {countForPlatform > 0 && (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400">
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{countForPlatform} Connected</span>
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {provider.subtitle}
                </p>
              </div>

              <button
                type="button"
                disabled={isBusy}
                onClick={() => void handleOneClickConnect(provider.id)}
                className={`w-full py-3 px-4 rounded-xl text-xs font-semibold transition-colors flex items-center justify-center gap-2 disabled:opacity-50 ${
                  provider.id === 'youtube'
                    ? 'bg-white text-slate-900 hover:bg-slate-100'
                    : 'bg-sky-400 text-slate-950 hover:bg-sky-300'
                }`}
              >
                {provider.id === 'youtube' && (
                  <svg
                    className="w-3.5 h-3.5 shrink-0"
                    viewBox="0 0 48 48"
                    aria-hidden="true"
                  >
                    <path
                      fill="#EA4335"
                      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                    />
                    <path
                      fill="#4285F4"
                      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                    />
                    <path
                      fill="#34A853"
                      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                    />
                  </svg>
                )}
                <span>
                  {isBusy
                    ? 'Connecting...'
                    : countForPlatform > 0 && provider.addAnotherLabel
                      ? provider.addAnotherLabel
                      : provider.buttonLabel}
                </span>
              </button>
            </div>
          );
        })}
      </div>

      {/* Active Connected Accounts List */}
      <div className="calm-card rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold text-white">
              Connected Accounts ({activeChannels.length})
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              {tiktokConnected.length} TikTok account(s) ready for insights &amp;
              video scheduling.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleOneClickConnect('tiktok')}
              className="px-3.5 py-2 rounded-xl border border-sky-400/40 bg-sky-400/15 text-xs font-semibold text-sky-200 hover:bg-sky-400/25 transition-colors inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Connect Another TikTok Account</span>
            </button>

            {tiktokConnected.length > 0 && (
              <button
                type="button"
                onClick={onOpenScheduler}
                className="px-3.5 py-2 rounded-xl bg-sky-400 text-slate-950 text-xs font-semibold hover:bg-sky-300 transition-colors inline-flex items-center gap-1.5"
              >
                <CalendarClock className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Open Video Scheduler</span>
              </button>
            )}
          </div>
        </div>

        {channels.length === 0 ? (
          <div className="p-6 rounded-xl bg-black/25 border border-white/10 text-xs text-slate-300 leading-relaxed">
            No accounts connected yet. Click{' '}
            <span className="text-sky-300 font-semibold">
              Connect TikTok Account
            </span>
            ,{' '}
            <span className="text-white font-semibold">
              Continue with Google / YouTube
            </span>
            , or{' '}
            <span className="text-sky-300 font-semibold">
              Connect Instagram
            </span>{' '}
            above to link an account in one click.
          </div>
        ) : (
          <div className="space-y-3">
            {channels.map((acc) => {
              const initials = acc.accountName
                .split(/\s+/)
                .slice(0, 2)
                .map((w) => w[0]?.toUpperCase() ?? '')
                .join('');

              return (
                <div
                  key={acc.id}
                  className="p-4 rounded-xl bg-black/25 border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-sky-400/15 border border-sky-400/30 text-sky-200 text-xs font-bold flex items-center justify-center shrink-0">
                      {initials || acc.platform.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-white">
                        <span className="truncate">{acc.accountName}</span>
                        {acc.connected ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 shrink-0">
                            <CheckCircle2
                              className="w-3.5 h-3.5"
                              aria-hidden="true"
                            />
                            <span>Connected</span>
                          </span>
                        ) : (
                          <span className="text-xs font-normal text-amber-300 shrink-0">
                            Disconnected
                          </span>
                        )}
                      </div>

                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                        <span className="text-sky-300 font-medium">
                          {acc.platform}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-slate-300">
                          {acc.handle}
                        </span>
                        {acc.connectedEmail && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{acc.connectedEmail}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {acc.connected && (
                      <button
                        type="button"
                        onClick={() => onViewReach(acc)}
                        className="px-3 py-1.5 rounded-lg bg-sky-400 text-slate-950 font-semibold text-xs hover:bg-sky-300 transition-colors inline-flex items-center gap-1"
                      >
                        <span>View Reach</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void onToggleConnect(acc.id)}
                      className="px-3 py-1.5 rounded-lg border border-white/15 text-xs text-slate-200 hover:bg-white/10 transition-colors"
                    >
                      {acc.connected ? 'Disconnect' : 'Reconnect'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {modalState && (
        <OAuthConsentModal
          providerId={modalState.providerId}
          readyProfile={modalState.readyProfile}
          onCancel={() => setModalState(null)}
          onAllowAndConnect={async (payload) => {
            const spec =
              OAUTH_PROVIDERS.find((p) => p.id === modalState.providerId) ??
              OAUTH_PROVIDERS[0];
            await onAddOAuthChannel({
              accountName: payload.accountName,
              platform: spec.platform,
              handle: payload.handle,
              authMode: 'oauth_preview',
              scopes: payload.scopes,
              connectedEmail: payload.connectedEmail,
            });
            setStatusMessage(
              `${payload.accountName} (${payload.handle}) is now connected!`
            );
            setModalState(null);
          }}
        />
      )}
    </section>
  );
}
