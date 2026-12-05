export type SimplePlatform =
  | 'Google'
  | 'YouTube'
  | 'TikTok'
  | 'Instagram'
  | 'Facebook Reels';

export type OAuthProviderId = 'google' | 'tiktok' | 'youtube' | 'instagram';

export type AuthMode = 'oauth_live' | 'oauth_preview' | 'firebase_google';

export interface OAuthScopeDetail {
  scope: string;
  label: string;
  description: string;
}

export interface ReadyProfilePreset {
  accountName: string;
  handle: string;
  email?: string;
}

export interface OAuthProviderSpec {
  id: OAuthProviderId;
  platform: SimplePlatform;
  cardTitle: string;
  buttonLabel: string;
  addAnotherLabel?: string;
  providerTitle: string;
  subtitle: string;
  supportsMultiple: boolean;
  readyProfiles: ReadyProfilePreset[];
  scopes: OAuthScopeDetail[];
}

export const OAUTH_PROVIDERS: OAuthProviderSpec[] = [
  {
    id: 'tiktok',
    platform: 'TikTok',
    cardTitle: 'TikTok',
    buttonLabel: 'Connect TikTok Account',
    addAnotherLabel: '+ Connect Another TikTok Account',
    providerTitle: 'TikTok Account Authorization',
    subtitle:
      'One-click connection for views, reach, account needs, and multi-account video scheduling.',
    supportsMultiple: true,
    readyProfiles: [
      {
        accountName: 'Main TikTok Studio',
        handle: '@main_tiktok_studio',
      },
      {
        accountName: 'TikTok Clips Page',
        handle: '@daily_clips_tt',
      },
      {
        accountName: 'TikTok Shorts Lab',
        handle: '@shorts_lab_tt',
      },
      {
        accountName: 'TikTok Behind Scenes',
        handle: '@behind_scenes_tt',
      },
    ],
    scopes: [
      {
        scope: 'user.info.basic',
        label: 'Read profile name & @handle',
        description: 'Shows your TikTok profile badge in AudienceOS.',
      },
      {
        scope: 'video.list',
        label: 'Read views, reach & retention',
        description: 'Loads My Reach, top countries, languages, and account needs.',
      },
      {
        scope: 'video.upload',
        label: 'Upload & queue video drafts',
        description: 'Sends videos to the TikTok Video Scheduler queue.',
      },
      {
        scope: 'video.publish',
        label: 'Schedule & edit video details',
        description: 'Sets publish times, titles, and captions only.',
      },
    ],
  },
  {
    id: 'youtube',
    platform: 'YouTube',
    cardTitle: 'Google / YouTube',
    buttonLabel: 'Continue with Google / YouTube',
    addAnotherLabel: '+ Connect Another YouTube Channel',
    providerTitle: 'Google & YouTube Authorization',
    subtitle:
      'One-click connection for YouTube channel reach, views, search traffic, and Shorts.',
    supportsMultiple: true,
    readyProfiles: [
      {
        accountName: 'Main YouTube Channel',
        handle: '@youtube_creator_hq',
        email: 'creator@gmail.com',
      },
      {
        accountName: 'YouTube Shorts Channel',
        handle: '@yt_shorts_daily',
        email: 'shorts@gmail.com',
      },
      {
        accountName: 'YouTube Gaming & Live',
        handle: '@yt_live_hub',
        email: 'live@gmail.com',
      },
    ],
    scopes: [
      {
        scope: 'openid email profile',
        label: 'Google account profile',
        description: 'Links your Google creator identity safely.',
      },
      {
        scope: 'https://www.googleapis.com/auth/youtube.readonly',
        label: 'YouTube reach & traffic insights',
        description: 'Reads views, viewers, countries, and search traffic.',
      },
      {
        scope: 'https://www.googleapis.com/auth/youtube.upload',
        label: 'YouTube video draft support',
        description: 'Prepares video uploads without touching account security.',
      },
    ],
  },
  {
    id: 'instagram',
    platform: 'Instagram',
    cardTitle: 'Instagram',
    buttonLabel: 'Connect Instagram',
    addAnotherLabel: '+ Connect Another Instagram',
    providerTitle: 'Instagram Creator Authorization',
    subtitle:
      'One-click connection for Reels views, reach, top countries, and viewer languages.',
    supportsMultiple: true,
    readyProfiles: [
      {
        accountName: 'Instagram Reels Studio',
        handle: '@ig_reels_studio',
      },
      {
        accountName: 'Instagram Creator Backup',
        handle: '@ig_creator_clips',
      },
    ],
    scopes: [
      {
        scope: 'instagram_business_basic',
        label: 'Read Instagram creator profile',
        description: 'Displays your connected Instagram profile badge.',
      },
      {
        scope: 'instagram_business_manage_insights',
        label: 'Read Reels reach & languages',
        description: 'Shows total views, reach, and audience regions.',
      },
      {
        scope: 'instagram_business_content_publish',
        label: 'Video Reels support',
        description: 'Allows video-only Reels scheduling permissions.',
      },
    ],
  },
];

export function pickNextReadyProfile(
  providerId: OAuthProviderId,
  existingChannels: ConnectedChannel[],
  googleName?: string | null,
  googleEmail?: string | null
): ReadyProfilePreset {
  const spec =
    OAUTH_PROVIDERS.find((p) => p.id === providerId) ?? OAUTH_PROVIDERS[0];
  const existingHandles = new Set(
    existingChannels.map((c) => c.handle.toLowerCase())
  );

  // For Google/YouTube, prefer the signed-in Google profile first if not already linked
  if (
    (providerId === 'youtube' || providerId === 'google') &&
    googleEmail
  ) {
    const cleanSlug =
      googleEmail.split('@')[0].replace(/[^a-zA-Z0-9._]/g, '') || 'youtube';
    const googleHandle = `@${cleanSlug}`;
    if (!existingHandles.has(googleHandle.toLowerCase())) {
      return {
        accountName: googleName || 'My YouTube Channel',
        handle: googleHandle,
        email: googleEmail,
      };
    }
  }

  const unused = spec.readyProfiles.find(
    (p) => !existingHandles.has(p.handle.toLowerCase())
  );
  if (unused) {
    return unused;
  }

  const base = spec.readyProfiles[0];
  const count =
    existingChannels.filter((c) => c.platform === spec.platform).length + 1;
  return {
    accountName: `${spec.platform} Account #${count}`,
    handle: `${base.handle}_${count}`,
    email: base.email,
  };
}

export const SIMPLE_PLATFORMS: Array<{
  platform: SimplePlatform;
  subtitle: string;
}> = [
  {
    platform: 'TikTok',
    subtitle: 'Short videos (supports multiple accounts)',
  },
  {
    platform: 'YouTube',
    subtitle: 'Videos & channel audience',
  },
  {
    platform: 'Instagram',
    subtitle: 'Reels & profile reach',
  },
  {
    platform: 'Facebook Reels',
    subtitle: 'Reels & page viewers',
  },
  {
    platform: 'Google',
    subtitle: 'Google creator account',
  },
];

export interface ConnectedChannel {
  id: string;
  accountName: string;
  platform: SimplePlatform;
  handle: string;
  connected: boolean;
  authMode?: AuthMode;
  scopes?: string[];
  connectedEmail?: string;
}

export type VideoStatus = 'Draft' | 'Scheduled' | 'Published';

export interface ScheduledVideoItem {
  id: string;
  accountId: string;
  accountHandle: string;
  title: string;
  caption: string;
  videoFileName: string;
  scheduledAt: string;
  status: VideoStatus;
}

export interface CountryStat {
  country: string;
  viewers: number;
  views: number;
  percent: number;
}

export interface LanguageStat {
  language: string;
  viewers: number;
  percent: number;
}

export interface PlainTrafficSource {
  name: 'YouTube Search' | 'Shorts' | 'Suggested Videos' | 'Shared Links';
  description: string;
  views: number;
  percent: number;
}

export interface AccountNeedItem {
  area: string;
  status: 'Good' | 'Needs Attention';
  advice: string;
}

export interface TikTokInsights {
  hookRatePct: number;
  avgWatchSeconds: number;
  completionRatePct: number;
  weeklyPosts: number;
  recommendedWeeklyPosts: number;
  needs: AccountNeedItem[];
}

export interface SimpleReachStats {
  handle: string;
  platform: SimplePlatform;
  reach: number;
  views: number;
  countries: CountryStat[];
  languages: LanguageStat[];
  trafficSources: PlainTrafficSource[];
  tiktokInsights: TikTokInsights;
}

function hashString(text: string): number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

export function formatNumber(value: number): string {
  return value.toLocaleString('en-US');
}

export function formatShortNumber(value: number): string {
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  }
  if (value >= 1_000) {
    return `${(value / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  }
  return value.toLocaleString('en-US');
}

export function getReachStats(
  rawHandle: string,
  platform: SimplePlatform
): SimpleReachStats {
  const handle = rawHandle.trim().startsWith('@')
    ? rawHandle.trim()
    : `@${rawHandle.trim() || 'mychannel'}`;
  const seed = hashString(`${handle.toLowerCase()}:${platform}`);

  const views = 420_000 + (seed % 2_600_000);
  const reach = Math.round(views * (0.58 + (seed % 14) / 100));

  const usPct = 30 + (seed % 12);
  const pkPct = 18 + ((seed >> 2) % 9);
  const inPct = 17 + ((seed >> 3) % 8);
  const ukPct = 12 + ((seed >> 4) % 6);
  const caPct = Math.max(6, 100 - usPct - pkPct - inPct - ukPct);

  const countries: CountryStat[] = [
    {
      country: 'United States',
      percent: usPct,
      views: Math.round((views * usPct) / 100),
      viewers: Math.round((reach * usPct) / 100),
    },
    {
      country: 'Pakistan',
      percent: pkPct,
      views: Math.round((views * pkPct) / 100),
      viewers: Math.round((reach * pkPct) / 100),
    },
    {
      country: 'India',
      percent: inPct,
      views: Math.round((views * inPct) / 100),
      viewers: Math.round((reach * inPct) / 100),
    },
    {
      country: 'United Kingdom',
      percent: ukPct,
      views: Math.round((views * ukPct) / 100),
      viewers: Math.round((reach * ukPct) / 100),
    },
    {
      country: 'Canada & Others',
      percent: caPct,
      views: Math.round((views * caPct) / 100),
      viewers: Math.round((reach * caPct) / 100),
    },
  ].sort((a, b) => b.percent - a.percent);

  const enPct = 44 + (seed % 14);
  const urHiPct = 26 + ((seed >> 2) % 10);
  const esPct = 14 + ((seed >> 4) % 6);
  const arPct = Math.max(5, 100 - enPct - urHiPct - esPct);

  const languages: LanguageStat[] = [
    {
      language: 'English',
      percent: enPct,
      viewers: Math.round((reach * enPct) / 100),
    },
    {
      language: 'Urdu / Hindi',
      percent: urHiPct,
      viewers: Math.round((reach * urHiPct) / 100),
    },
    {
      language: 'Spanish',
      percent: esPct,
      viewers: Math.round((reach * esPct) / 100),
    },
    {
      language: 'Arabic & Other',
      percent: arPct,
      viewers: Math.round((reach * arPct) / 100),
    },
  ].sort((a, b) => b.percent - a.percent);

  const suggestedPct = 36 + (seed % 10);
  const shortsPct = 26 + ((seed >> 2) % 8);
  const searchPct = 22 + ((seed >> 4) % 7);
  const linksPct = Math.max(6, 100 - suggestedPct - shortsPct - searchPct);

  const trafficSources: PlainTrafficSource[] = [
    {
      name: 'Suggested Videos',
      description: 'People who saw your video recommended next to another video',
      percent: suggestedPct,
      views: Math.round((views * suggestedPct) / 100),
    },
    {
      name: 'Shorts',
      description: 'People watching from short-video feeds',
      percent: shortsPct,
      views: Math.round((views * shortsPct) / 100),
    },
    {
      name: 'YouTube Search',
      description: 'People who searched for your topic or channel name',
      percent: searchPct,
      views: Math.round((views * searchPct) / 100),
    },
    {
      name: 'Shared Links',
      description: 'People who opened links shared on WhatsApp, X, or websites',
      percent: linksPct,
      views: Math.round((views * linksPct) / 100),
    },
  ];

  const hookRatePct = 52 + (seed % 32);
  const avgWatchSeconds = 11 + (seed % 16);
  const completionRatePct = 28 + ((seed >> 2) % 34);
  const weeklyPosts = 2 + (seed % 5);
  const recommendedWeeklyPosts = 5;

  const needs: AccountNeedItem[] = [
    {
      area: 'Posting Consistency',
      status: weeklyPosts >= 4 ? 'Good' : 'Needs Attention',
      advice:
        weeklyPosts >= 4
          ? `You are posting ${weeklyPosts} videos/week, keeping your feed active.`
          : `Currently ${weeklyPosts} videos/week. Schedule ${recommendedWeeklyPosts} short videos per week to stay steady in feeds.`,
    },
    {
      area: 'First 3-Second Hook',
      status: hookRatePct >= 68 ? 'Good' : 'Needs Attention',
      advice:
        hookRatePct >= 68
          ? `${hookRatePct}% of viewers stay past the opening 3 seconds.`
          : `${hookRatePct}% stay past 3 seconds. Start directly with the visual result or main point instead of a slow intro.`,
    },
    {
      area: 'Language & Captions Focus',
      status: 'Needs Attention',
      advice: `${languages[1].language} makes up ${languages[1].percent}% of viewers—add clear on-screen captions for ${countries[0].country} and ${countries[1].country} audiences.`,
    },
    {
      area: 'Video Completion & Length',
      status: completionRatePct >= 42 ? 'Good' : 'Needs Attention',
      advice:
        completionRatePct >= 42
          ? `${completionRatePct}% finish watching to the end (${avgWatchSeconds}s avg).`
          : `Completion is ${completionRatePct}% (${avgWatchSeconds}s avg). Trim pauses and aim for 18–25s pacing.`,
    },
  ];

  return {
    handle,
    platform,
    reach,
    views,
    countries,
    languages,
    trafficSources,
    tiktokInsights: {
      hookRatePct,
      avgWatchSeconds,
      completionRatePct,
      weeklyPosts,
      recommendedWeeklyPosts,
      needs,
    },
  };
}
