import {
  ArrowRight,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  Languages,
  Link2,
} from 'lucide-react';
import type { ConnectedChannel, ScheduledVideoItem } from '../data/reachData';

interface HomeSectionProps {
  userEmail: string | null;
  authLoading: boolean;
  channels: ConnectedChannel[];
  scheduledVideos: ScheduledVideoItem[];
  onGoogleSignIn: () => void;
  onGoToConnectAccounts: () => void;
  onGoToMyReach: () => void;
  onGoToScheduler: () => void;
  onGoToAI: () => void;
}

export function HomeSection({
  userEmail,
  authLoading,
  channels,
  scheduledVideos,
  onGoogleSignIn,
  onGoToConnectAccounts,
  onGoToMyReach,
  onGoToScheduler,
  onGoToAI,
}: HomeSectionProps) {
  const connectedCount = channels.filter((c) => c.connected).length;
  const tiktokCount = channels.filter(
    (c) => c.platform === 'TikTok' && c.connected
  ).length;
  const queuedCount = scheduledVideos.filter(
    (v) => v.status !== 'Published'
  ).length;

  return (
    <section className="w-full max-w-5xl mx-auto pt-4 md:pt-8 space-y-8">
      <div className="calm-card-elevated rounded-3xl p-8 md:p-12 text-center flex flex-col items-center">
        <h1 className="font-display text-4xl sm:text-5xl font-bold text-white tracking-tight text-balance max-w-2xl">
          Simple audience insights, 1-click connect, and TikTok scheduling
        </h1>
        <p className="mt-4 text-slate-300 text-base sm:text-lg max-w-2xl leading-relaxed">
          Connect TikTok, YouTube, and Instagram in one click, view reach,
          views, countries, and languages in plain words, schedule videos, and
          hear AI tips in your language.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onGoToConnectAccounts}
            className="px-5 py-3 rounded-xl bg-sky-400 text-slate-950 font-semibold text-sm hover:bg-sky-300 transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <Link2 className="w-4 h-4" aria-hidden="true" />
            <span>Connect Accounts</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onGoToMyReach}
            className="px-5 py-3 rounded-xl border border-white/20 bg-white/5 text-white font-semibold text-sm hover:bg-white/10 transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <BarChart3 className="w-4 h-4 text-sky-300" aria-hidden="true" />
            <span>My Reach &amp; TikTok</span>
          </button>

          {!userEmail && (
            <button
              type="button"
              disabled={authLoading}
              onClick={onGoogleSignIn}
              className="px-5 py-3 rounded-xl bg-white text-slate-900 font-semibold text-sm hover:bg-slate-100 transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <span>
                {authLoading ? 'Signing in...' : 'Continue with Google'}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Clear Feature Summary Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        <button
          type="button"
          onClick={onGoToConnectAccounts}
          className="calm-card rounded-2xl p-6 text-left space-y-2 hover:border-sky-400/50 transition-colors"
        >
          <div className="text-xs font-medium text-slate-400">
            1. 1-Click Connect
          </div>
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <span className="tabular-nums">{connectedCount} Connected</span>
            {connectedCount > 0 && (
              <CheckCircle2
                className="w-4 h-4 text-emerald-400"
                aria-hidden="true"
              />
            )}
          </h2>
          <p className="text-xs text-slate-300 leading-relaxed">
            Link multiple TikTok accounts ({tiktokCount} active), YouTube, and
            Instagram with one click.
          </p>
        </button>

        <button
          type="button"
          onClick={onGoToMyReach}
          className="calm-card rounded-2xl p-6 text-left space-y-2 hover:border-sky-400/50 transition-colors"
        >
          <div className="text-xs font-medium text-slate-400">
            2. My Reach &amp; TikTok
          </div>
          <h2 className="text-base font-semibold text-white">
            Views, Countries &amp; Needs
          </h2>
          <p className="text-xs text-slate-300 leading-relaxed">
            Auto-loaded stats for reach, views, top countries, languages,
            traffic sources, and account needs.
          </p>
        </button>

        <button
          type="button"
          onClick={onGoToScheduler}
          className="calm-card rounded-2xl p-6 text-left space-y-2 hover:border-sky-400/50 transition-colors"
        >
          <div className="text-xs font-medium text-slate-400 flex items-center gap-1.5">
            <CalendarClock className="w-3.5 h-3.5 text-sky-300" aria-hidden="true" />
            <span>3. Video Scheduler</span>
          </div>
          <h2 className="text-base font-semibold text-white tabular-nums">
            {queuedCount} Video(s) Queued
          </h2>
          <p className="text-xs text-slate-300 leading-relaxed">
            Pick any connected TikTok account, queue videos, and edit titles,
            captions, and times.
          </p>
        </button>

        <button
          type="button"
          onClick={onGoToAI}
          className="calm-card rounded-2xl p-6 text-left space-y-2 hover:border-sky-400/50 transition-colors"
        >
          <div className="text-xs font-medium text-slate-400 flex items-center gap-1.5">
            <Languages className="w-3.5 h-3.5 text-indigo-300" aria-hidden="true" />
            <span>4. AI &amp; Languages</span>
          </div>
          <h2 className="text-base font-semibold text-white">
            AI Helper &amp; Voice
          </h2>
          <p className="text-xs text-slate-300 leading-relaxed">
            Ask the AI helper in plain words, translate insights, and listen
            aloud in multiple languages.
          </p>
        </button>
      </div>
    </section>
  );
}
