import { AlertCircle, CheckCircle2, Link2 } from 'lucide-react';
import {
  formatNumber,
  formatShortNumber,
  getReachStats,
  type ConnectedChannel,
  type SimplePlatform,
} from '../data/reachData';

interface MyReachSectionProps {
  channels: ConnectedChannel[];
  selectedPlatform: SimplePlatform;
  selectedHandle: string;
  onSelectTarget: (platform: SimplePlatform, handle: string) => void;
  onGoToConnect: () => void;
  onGoToScheduler: () => void;
}

export function MyReachSection({
  channels,
  selectedPlatform,
  selectedHandle,
  onSelectTarget,
  onGoToConnect,
  onGoToScheduler,
}: MyReachSectionProps) {
  const connectedChannels = channels.filter((c) => c.connected);

  // Always auto-resolve to an active connected account when available
  const activeChannel =
    connectedChannels.find(
      (c) => c.platform === selectedPlatform && c.handle === selectedHandle
    ) ?? connectedChannels[0];

  const effectivePlatform: SimplePlatform =
    activeChannel?.platform ?? selectedPlatform ?? 'TikTok';
  const effectiveHandle: string =
    activeChannel?.handle ?? selectedHandle ?? '@main_tiktok_studio';

  const stats = getReachStats(effectiveHandle, effectivePlatform);

  return (
    <section className="w-full max-w-5xl mx-auto pt-4 md:pt-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold text-white tracking-tight">
            My Reach &amp; TikTok Insights
          </h2>
          <p className="text-sm text-slate-300 mt-1">
            Automatically loaded from your connected accounts—reach, views,
            countries, languages, traffic sources, and what your account needs.
          </p>
        </div>

        <button
          type="button"
          onClick={onGoToConnect}
          className="px-4 py-2 rounded-xl border border-white/15 bg-white/5 text-xs font-semibold text-white hover:bg-white/10 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <Link2 className="w-3.5 h-3.5 text-sky-300" aria-hidden="true" />
          <span>Connect More Accounts</span>
        </button>
      </div>

      {/* Auto-Loaded Connected Account Switcher (No Typing) */}
      {connectedChannels.length > 0 ? (
        <div className="calm-card rounded-2xl p-4 space-y-2.5">
          <div className="text-xs font-medium text-slate-400">
            Select a Connected Account:
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {connectedChannels.map((acc) => {
              const isSelected =
                acc.platform === effectivePlatform &&
                acc.handle === effectiveHandle;
              return (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => onSelectTarget(acc.platform, acc.handle)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-colors whitespace-nowrap inline-flex items-center gap-2 ${
                    isSelected
                      ? 'bg-sky-400 text-slate-950 font-semibold'
                      : 'bg-black/25 text-slate-200 hover:text-white border border-white/10'
                  }`}
                >
                  <span>{acc.accountName}</span>
                  <span
                    className={`text-[11px] ${
                      isSelected ? 'text-slate-800' : 'text-sky-300'
                    }`}
                  >
                    {acc.platform} · {acc.handle}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="calm-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="text-xs text-slate-300 leading-relaxed">
            No account connected yet—showing a sample creator overview for{' '}
            <span className="font-mono text-white">{stats.handle}</span>.
            Connect your TikTok, YouTube, or Instagram in 1 click to load your
            account.
          </div>
          <button
            type="button"
            onClick={onGoToConnect}
            className="px-4 py-2 rounded-xl bg-sky-400 text-slate-950 font-semibold text-xs hover:bg-sky-300 transition-colors whitespace-nowrap shrink-0"
          >
            Connect Account in 1 Click
          </button>
        </div>
      )}

      <div className="text-xs text-slate-300">
        Showing stats for{' '}
        <span className="font-semibold text-white">
          {activeChannel?.accountName || stats.handle}
        </span>{' '}
        (<span className="font-mono text-sky-300">{stats.handle}</span> ·{' '}
        {stats.platform})
      </div>

      {/* Reach & Views Headline Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="calm-card-elevated rounded-2xl p-6 space-y-2">
          <div className="text-sm font-semibold text-white">Reach</div>
          <div className="text-4xl font-bold text-sky-300 font-mono tabular-nums">
            {formatNumber(stats.reach)}
          </div>
          <p className="text-xs text-slate-300">
            How many individual people saw your content (
            {formatShortNumber(stats.reach)} people)
          </p>
        </div>

        <div className="calm-card-elevated rounded-2xl p-6 space-y-2">
          <div className="text-sm font-semibold text-white">Views</div>
          <div className="text-4xl font-bold text-white font-mono tabular-nums">
            {formatNumber(stats.views)}
          </div>
          <p className="text-xs text-slate-300">
            Total times your videos were watched (
            {formatShortNumber(stats.views)} total views)
          </p>
        </div>
      </div>

      {/* Top Countries & Top Languages */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="calm-card rounded-2xl p-6 space-y-4">
          <div>
            <h3 className="text-lg font-semibold text-white">Top Countries</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Where viewers are watching from, with viewer counts and shares
            </p>
          </div>

          <div className="space-y-3.5">
            {stats.countries.map((item) => (
              <div key={item.country} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-white font-medium">{item.country}</span>
                  <span className="font-mono tabular-nums text-slate-300">
                    {formatShortNumber(item.viewers)} viewers ·{' '}
                    {formatShortNumber(item.views)} views ({item.percent}%)
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-sky-400"
                    style={{ width: `${item.percent}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="calm-card rounded-2xl p-6 space-y-4">
          <div>
            <h3 className="text-lg font-semibold text-white">Top Languages</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              What languages viewers watch your videos in
            </p>
          </div>

          <div className="space-y-3.5">
            {stats.languages.map((lang) => (
              <div key={lang.language} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-white font-medium">{lang.language}</span>
                  <span className="font-mono tabular-nums text-slate-300">
                    {formatShortNumber(lang.viewers)} viewers ({lang.percent}%)
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-indigo-400"
                    style={{ width: `${lang.percent}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Traffic Sources in Plain Words */}
      <div className="calm-card rounded-2xl p-6 space-y-4">
        <div>
          <h3 className="text-lg font-semibold text-white">Traffic Sources</h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Where viewers found your videos in plain words
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {stats.trafficSources.map((source) => (
            <div
              key={source.name}
              className="p-4 rounded-xl bg-black/25 border border-white/10 space-y-2"
            >
              <div className="text-sm font-semibold text-white">
                {source.name}
              </div>
              <div className="text-2xl font-bold text-sky-300 font-mono tabular-nums">
                {source.percent}%
              </div>
              <div className="text-xs font-mono text-slate-200 tabular-nums">
                {formatShortNumber(source.views)} views
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                {source.description}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Dedicated TikTok Deep Insights & What Your Account Needs */}
      <div className="calm-card-elevated rounded-2xl p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <h3 className="text-xl font-bold text-white">
              TikTok Deep Insights &amp; What Your Account Needs
            </h3>
            <p className="text-xs text-slate-300 mt-1">
              Clear retention check and step-by-step account needs for{' '}
              {stats.handle}.
            </p>
          </div>
          <button
            type="button"
            onClick={onGoToScheduler}
            className="px-4 py-2 rounded-xl bg-sky-400 text-slate-950 font-semibold text-xs hover:bg-sky-300 transition-colors whitespace-nowrap shrink-0"
          >
            Schedule TikTok Videos
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 rounded-xl bg-black/25 border border-white/10">
            <div className="text-xs text-slate-400">3-Second Hook Rate</div>
            <div className="text-2xl font-bold text-sky-300 font-mono tabular-nums mt-1">
              {stats.tiktokInsights.hookRatePct}%
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              Viewers staying past the first 3 seconds
            </p>
          </div>

          <div className="p-4 rounded-xl bg-black/25 border border-white/10">
            <div className="text-xs text-slate-400">Average Watch Time</div>
            <div className="text-2xl font-bold text-white font-mono tabular-nums mt-1">
              {stats.tiktokInsights.avgWatchSeconds}s
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              Average seconds watched per play
            </p>
          </div>

          <div className="p-4 rounded-xl bg-black/25 border border-white/10">
            <div className="text-xs text-slate-400">Finished Video Rate</div>
            <div className="text-2xl font-bold text-white font-mono tabular-nums mt-1">
              {stats.tiktokInsights.completionRatePct}%
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              Viewers who watched to the end
            </p>
          </div>

          <div className="p-4 rounded-xl bg-black/25 border border-white/10">
            <div className="text-xs text-slate-400">Weekly Posting Pace</div>
            <div className="text-2xl font-bold text-emerald-400 font-mono tabular-nums mt-1">
              {stats.tiktokInsights.weeklyPosts} / wk
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              Recommended: {stats.tiktokInsights.recommendedWeeklyPosts} / wk
            </p>
          </div>
        </div>

        <div className="space-y-3">
          <h4 className="text-sm font-semibold text-white">
            What Your Account Needs Right Now
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {stats.tiktokInsights.needs.map((need) => (
              <div
                key={need.area}
                className="p-4 rounded-xl bg-black/25 border border-white/10 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-white">
                    {need.area}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-medium ${
                      need.status === 'Good'
                        ? 'text-emerald-400'
                        : 'text-amber-300'
                    }`}
                  >
                    {need.status === 'Good' ? (
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>{need.status}</span>
                  </span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {need.advice}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
