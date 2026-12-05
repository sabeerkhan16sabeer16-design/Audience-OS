import { useState, type ChangeEvent, type FormEvent } from 'react';
import { CalendarClock, Edit3, Shield, Trash2, Upload } from 'lucide-react';
import type {
  ConnectedChannel,
  ScheduledVideoItem,
  VideoStatus,
} from '../data/reachData';

interface VideoSchedulerSectionProps {
  channels: ConnectedChannel[];
  videos: ScheduledVideoItem[];
  isGoogleSignedIn: boolean;
  onAddVideo: (payload: {
    accountId: string;
    accountHandle: string;
    title: string;
    caption: string;
    videoFileName: string;
    scheduledAt: string;
    status: VideoStatus;
  }) => Promise<void>;
  onUpdateVideo: (
    videoId: string,
    patch: {
      title: string;
      caption: string;
      videoFileName: string;
      scheduledAt: string;
      status: VideoStatus;
    }
  ) => Promise<void>;
  onDeleteVideo: (videoId: string) => Promise<void>;
  onGoToConnect: () => void;
}

function defaultScheduleDateTime(): string {
  const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T18:00`;
}

export function VideoSchedulerSection({
  channels,
  videos,
  isGoogleSignedIn,
  onAddVideo,
  onUpdateVideo,
  onDeleteVideo,
  onGoToConnect,
}: VideoSchedulerSectionProps) {
  const connectedTikToks = channels.filter(
    (c) => c.platform === 'TikTok' && c.connected
  );

  const [selectedAccountId, setSelectedAccountId] = useState<string>(
    connectedTikToks[0]?.id ?? ''
  );
  const [filterAccountId, setFilterAccountId] = useState<string>('all');
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [videoFileName, setVideoFileName] = useState('');
  const [scheduledAt, setScheduledAt] = useState(defaultScheduleDateTime);
  const [status, setStatus] = useState<VideoStatus>('Scheduled');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Edit mode state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCaption, setEditCaption] = useState('');
  const [editFileName, setEditFileName] = useState('');
  const [editScheduledAt, setEditScheduledAt] = useState('');
  const [editStatus, setEditStatus] = useState<VideoStatus>('Scheduled');

  const resolvedAccountId =
    connectedTikToks.find((c) => c.id === selectedAccountId)?.id ??
    connectedTikToks[0]?.id ??
    '';

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setVideoFileName(file.name.slice(0, 140));
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const targetAcc = connectedTikToks.find((c) => c.id === resolvedAccountId);
    if (!targetAcc) {
      setError('Connect at least one TikTok account first.');
      return;
    }
    if (!title.trim()) {
      setError('Enter a video title.');
      return;
    }
    const resolvedFile = videoFileName.trim() || 'tiktok_upload_clip.mp4';

    setSubmitting(true);
    try {
      await onAddVideo({
        accountId: targetAcc.id,
        accountHandle: targetAcc.handle,
        title: title.trim().slice(0, 120),
        caption: caption.trim().slice(0, 500),
        videoFileName: resolvedFile.slice(0, 140),
        scheduledAt: scheduledAt || defaultScheduleDateTime(),
        status,
      });
      setTitle('');
      setCaption('');
      setVideoFileName('');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not save scheduled video.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const startEdit = (item: ScheduledVideoItem) => {
    setEditingId(item.id);
    setEditTitle(item.title);
    setEditCaption(item.caption);
    setEditFileName(item.videoFileName);
    setEditScheduledAt(item.scheduledAt);
    setEditStatus(item.status);
  };

  const saveEdit = async (videoId: string) => {
    setError(null);
    if (!editTitle.trim()) {
      setError('Title cannot be empty.');
      return;
    }
    setSubmitting(true);
    try {
      await onUpdateVideo(videoId, {
        title: editTitle.trim().slice(0, 120),
        caption: editCaption.trim().slice(0, 500),
        videoFileName: (editFileName.trim() || 'video.mp4').slice(0, 140),
        scheduledAt: editScheduledAt || defaultScheduleDateTime(),
        status: editStatus,
      });
      setEditingId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update video.');
    } finally {
      setSubmitting(false);
    }
  };

  const visibleVideos =
    filterAccountId === 'all'
      ? videos
      : videos.filter((v) => v.accountId === filterAccountId);

  return (
    <section className="w-full max-w-5xl mx-auto pt-4 md:pt-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold text-white tracking-tight">
            TikTok Multi-Account Video Scheduler
          </h2>
          <p className="text-sm text-slate-300 mt-1">
            Queue video drafts, set publish times, and edit video titles or
            captions across all your connected TikTok accounts.
          </p>
        </div>
        <div className="text-xs text-slate-300">
          {isGoogleSignedIn
            ? 'Videos backed up to your Google account'
            : 'Saved in current browser session'}
        </div>
      </div>

      {/* Strict Scope / Permission Boundary Notice */}
      <div className="p-4 rounded-2xl bg-sky-500/10 border border-sky-400/25 flex items-start gap-3 text-xs text-sky-100 leading-relaxed">
        <Shield
          className="w-4 h-4 text-sky-300 shrink-0 mt-0.5"
          aria-hidden="true"
        />
        <div>
          <span className="font-semibold text-white">
            Limited Tool Scope (Video Upload, Schedule &amp; Edit Only):
          </span>{' '}
          This scheduler ONLY manages video upload drafts, publish schedules,
          titles, and captions. It cannot view or change account passwords,
          security settings, monetization, or private profile settings.
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-500/15 border border-red-400/30 text-xs text-red-200">
          {error}
        </div>
      )}

      {connectedTikToks.length === 0 ? (
        <div className="calm-card-elevated rounded-2xl p-8 text-center space-y-4">
          <CalendarClock
            className="w-10 h-10 text-sky-300 mx-auto"
            aria-hidden="true"
          />
          <h3 className="text-lg font-semibold text-white">
            No TikTok Accounts Connected Yet
          </h3>
          <p className="text-xs text-slate-300 max-w-md mx-auto leading-relaxed">
            Connect one or more TikTok accounts first so you can upload video
            drafts and schedule posts across them.
          </p>
          <button
            type="button"
            onClick={onGoToConnect}
            className="px-5 py-2.5 rounded-xl bg-sky-400 text-slate-950 font-semibold text-xs hover:bg-sky-300 transition-colors"
          >
            Go to Connect Accounts
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Upload & Schedule Video Form */}
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-5 calm-card-elevated rounded-2xl p-6 space-y-4"
          >
            <div>
              <h3 className="text-lg font-semibold text-white">
                Upload &amp; Schedule Video
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Pick a connected TikTok account and queue a video post.
              </p>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="scheduler-account"
                className="text-xs font-medium text-slate-300 block"
              >
                TikTok Account
              </label>
              <select
                id="scheduler-account"
                value={resolvedAccountId}
                onChange={(e) => setSelectedAccountId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/45 border border-white/15 text-sm text-white focus:outline-none focus:border-sky-400"
              >
                {connectedTikToks.map((acc) => (
                  <option key={acc.id} value={acc.id} className="bg-slate-950">
                    {acc.accountName} ({acc.handle})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="scheduler-video-file"
                className="text-xs font-medium text-slate-300 block"
              >
                Select Video File
              </label>
              <label
                htmlFor="scheduler-video-file"
                className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-black/35 border border-dashed border-white/20 text-xs text-slate-300 hover:border-sky-400 cursor-pointer transition-colors"
              >
                <span className="truncate">
                  {videoFileName || 'Choose .mp4 / .mov video file...'}
                </span>
                <Upload className="w-4 h-4 text-sky-300 shrink-0" aria-hidden="true" />
              </label>
              <input
                id="scheduler-video-file"
                type="file"
                accept="video/*"
                onChange={handleFileChange}
                className="sr-only"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="scheduler-title"
                className="text-xs font-medium text-slate-300 block"
              >
                Video Title
              </label>
              <input
                id="scheduler-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="3 lighting tricks for clean reels"
                maxLength={120}
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/35 border border-white/15 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-sky-400"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="scheduler-caption"
                className="text-xs font-medium text-slate-300 block"
              >
                Caption &amp; Hashtags
              </label>
              <textarea
                id="scheduler-caption"
                rows={3}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Save this for your next shoot #creator #filmmaking"
                maxLength={500}
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/35 border border-white/15 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-sky-400"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="scheduler-time"
                  className="text-xs font-medium text-slate-300 block"
                >
                  Schedule Date &amp; Time
                </label>
                <input
                  id="scheduler-time"
                  type="datetime-local"
                  value={scheduledAt}
                  onChange={(e) => setScheduledAt(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-black/35 border border-white/15 text-xs text-white focus:outline-none focus:border-sky-400"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="scheduler-status"
                  className="text-xs font-medium text-slate-300 block"
                >
                  Status
                </label>
                <select
                  id="scheduler-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as VideoStatus)}
                  className="w-full px-3 py-2 rounded-xl bg-black/45 border border-white/15 text-xs text-white focus:outline-none focus:border-sky-400"
                >
                  <option value="Draft" className="bg-slate-950">
                    Draft
                  </option>
                  <option value="Scheduled" className="bg-slate-950">
                    Scheduled
                  </option>
                  <option value="Published" className="bg-slate-950">
                    Published
                  </option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-4 rounded-xl bg-sky-400 text-slate-950 font-semibold text-xs hover:bg-sky-300 transition-colors disabled:opacity-50"
            >
              {submitting ? 'Saving Video...' : 'Queue / Schedule Video'}
            </button>
          </form>

          {/* Multi-Account Scheduled Queue */}
          <div className="lg:col-span-7 calm-card rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-semibold text-white">
                  Scheduled &amp; Draft Videos ({visibleVideos.length})
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Check and edit video posts across all connected TikTok
                  accounts.
                </p>
              </div>

              <select
                aria-label="Filter scheduled videos by TikTok account"
                value={filterAccountId}
                onChange={(e) => setFilterAccountId(e.target.value)}
                className="px-3 py-1.5 rounded-xl bg-black/45 border border-white/15 text-xs text-white focus:outline-none focus:border-sky-400"
              >
                <option value="all" className="bg-slate-950">
                  All TikTok Accounts ({connectedTikToks.length})
                </option>
                {connectedTikToks.map((acc) => (
                  <option key={acc.id} value={acc.id} className="bg-slate-950">
                    {acc.accountName} ({acc.handle})
                  </option>
                ))}
              </select>
            </div>

            {visibleVideos.length === 0 ? (
              <div className="p-6 rounded-xl bg-black/25 border border-white/10 text-xs text-slate-300">
                No videos queued yet. Use the form on the left to add a video
                draft or schedule a TikTok upload.
              </div>
            ) : (
              <div className="space-y-3">
                {visibleVideos.map((item) => {
                  const isEditing = editingId === item.id;
                  return (
                    <div
                      key={item.id}
                      className="p-4 rounded-xl bg-black/25 border border-white/10 space-y-3"
                    >
                      {isEditing ? (
                        <div className="space-y-3">
                          <div className="text-xs text-sky-300 font-medium">
                            Editing video for {item.accountHandle} (account cannot
                            be changed)
                          </div>
                          <input
                            type="text"
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            maxLength={120}
                            className="w-full px-3 py-2 rounded-lg bg-black/45 border border-white/15 text-xs text-white"
                          />
                          <textarea
                            rows={2}
                            value={editCaption}
                            onChange={(e) => setEditCaption(e.target.value)}
                            maxLength={500}
                            className="w-full px-3 py-2 rounded-lg bg-black/45 border border-white/15 text-xs text-white"
                          />
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <input
                              type="text"
                              value={editFileName}
                              onChange={(e) => setEditFileName(e.target.value)}
                              maxLength={140}
                              className="px-3 py-1.5 rounded-lg bg-black/45 border border-white/15 text-xs text-white"
                            />
                            <input
                              type="datetime-local"
                              value={editScheduledAt}
                              onChange={(e) =>
                                setEditScheduledAt(e.target.value)
                              }
                              className="px-3 py-1.5 rounded-lg bg-black/45 border border-white/15 text-xs text-white"
                            />
                            <select
                              value={editStatus}
                              onChange={(e) =>
                                setEditStatus(e.target.value as VideoStatus)
                              }
                              className="px-3 py-1.5 rounded-lg bg-black/45 border border-white/15 text-xs text-white"
                            >
                              <option value="Draft" className="bg-slate-950">
                                Draft
                              </option>
                              <option value="Scheduled" className="bg-slate-950">
                                Scheduled
                              </option>
                              <option value="Published" className="bg-slate-950">
                                Published
                              </option>
                            </select>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={submitting}
                              onClick={() => saveEdit(item.id)}
                              className="px-3.5 py-1.5 rounded-lg bg-sky-400 text-slate-950 text-xs font-semibold hover:bg-sky-300 transition-colors"
                            >
                              Save Changes
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="px-3.5 py-1.5 rounded-lg border border-white/15 text-xs text-slate-300 hover:text-white"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-semibold text-white">
                                {item.title}
                              </span>
                              <span
                                className={`text-[11px] font-medium ${
                                  item.status === 'Published'
                                    ? 'text-emerald-400'
                                    : item.status === 'Scheduled'
                                      ? 'text-sky-300'
                                      : 'text-amber-300'
                                }`}
                              >
                                · {item.status}
                              </span>
                            </div>
                            {item.caption && (
                              <p className="text-xs text-slate-300 break-words">
                                {item.caption}
                              </p>
                            )}
                            <div className="text-[11px] text-slate-400 font-mono flex flex-wrap items-center gap-2">
                              <span className="text-sky-300">
                                {item.accountHandle}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{item.videoFileName}</span>
                              <span aria-hidden="true">·</span>
                              <span>
                                {item.scheduledAt.replace('T', ' ')}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => startEdit(item)}
                              aria-label={`Edit ${item.title}`}
                              className="px-2.5 py-1.5 rounded-lg border border-white/15 text-xs text-slate-200 hover:bg-white/10 transition-colors inline-flex items-center gap-1"
                            >
                              <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteVideo(item.id)}
                              aria-label={`Delete ${item.title}`}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-red-300 hover:bg-red-500/10 transition-colors"
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
