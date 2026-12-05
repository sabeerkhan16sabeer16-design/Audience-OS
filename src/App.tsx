import { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { LogOut } from 'lucide-react';
import { AILanguagesSection } from './components/AILanguagesSection';
import { ConnectAccountsSection } from './components/ConnectAccountsSection';
import { HeroOrb } from './components/HeroOrb';
import { HomeSection } from './components/HomeSection';
import { MyReachSection } from './components/MyReachSection';
import { VideoSchedulerSection } from './components/VideoSchedulerSection';
import type {
  AuthMode,
  ConnectedChannel,
  ScheduledVideoItem,
  SimplePlatform,
  VideoStatus,
} from './data/reachData';
import {
  OperationType,
  auth,
  db,
  disconnectGoogleAccount,
  handleFirestoreError,
  signInWithGoogleAccount,
  testFirestoreConnection,
} from './firebase';

type SectionTab = 'home' | 'connect' | 'reach' | 'scheduler' | 'ai';

const LOCAL_CHANNELS_KEY = 'audienceos_channels_v2';
const LOCAL_VIDEOS_KEY = 'audienceos_videos_v1';

function safeDocId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function loadLocal<T>(key: string): T[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function isSupportedPlatform(value: unknown): value is SimplePlatform {
  return (
    value === 'Google' ||
    value === 'YouTube' ||
    value === 'TikTok' ||
    value === 'Instagram' ||
    value === 'Facebook Reels'
  );
}

export default function App() {
  const [activeTab, setActiveTab] = useState<SectionTab>('home');
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);

  const [channels, setChannels] = useState<ConnectedChannel[]>(() =>
    loadLocal<ConnectedChannel>(LOCAL_CHANNELS_KEY)
  );
  const [scheduledVideos, setScheduledVideos] = useState<ScheduledVideoItem[]>(
    () => loadLocal<ScheduledVideoItem>(LOCAL_VIDEOS_KEY)
  );

  const [reachPlatform, setReachPlatform] = useState<SimplePlatform>('TikTok');
  const [reachHandle, setReachHandle] = useState<string>('@main_tiktok_studio');

  useEffect(() => {
    void testFirestoreConnection();
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!user && typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(
          LOCAL_CHANNELS_KEY,
          JSON.stringify(channels)
        );
        window.localStorage.setItem(
          LOCAL_VIDEOS_KEY,
          JSON.stringify(scheduledVideos)
        );
      } catch {
        // Ignore storage write errors
      }
    }
  }, [channels, scheduledVideos, user]);

  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      const local = loadLocal<ConnectedChannel>(LOCAL_CHANNELS_KEY);
      setChannels(local);
      const first = local.find((c) => c.connected);
      if (first) {
        setReachPlatform(first.platform);
        setReachHandle(first.handle);
      }
      setScheduledVideos(loadLocal<ScheduledVideoItem>(LOCAL_VIDEOS_KEY));
      return;
    }

    const uid = user.uid;
    let cancelled = false;

    async function fetchUserData() {
      const channelsPath = `users/${uid}/creatorAccounts`;
      try {
        const snap = await getDocs(
          query(
            collection(db, channelsPath),
            where('ownerId', '==', uid),
            limit(50)
          )
        );
        if (cancelled) return;
        const loadedChannels: ConnectedChannel[] = snap.docs
          .map((d) => {
            const data = d.data();
            if (!isSupportedPlatform(data.platform)) {
              return null;
            }
            const rawScopes = Array.isArray(data.scopes)
              ? data.scopes.filter((s): s is string => typeof s === 'string')
              : undefined;
            const channel: ConnectedChannel = {
              id: d.id,
              accountName: String(data.accountName || data.platform),
              platform: data.platform,
              handle: String(data.handle || ''),
              connected: Boolean(data.connected),
              authMode:
                data.authMode === 'oauth_live' ||
                data.authMode === 'oauth_preview' ||
                data.authMode === 'firebase_google'
                  ? data.authMode
                  : undefined,
              scopes: rawScopes,
              connectedEmail:
                typeof data.connectedEmail === 'string'
                  ? data.connectedEmail
                  : undefined,
            };
            return channel;
          })
          .filter((item): item is ConnectedChannel => item !== null);

        setChannels(loadedChannels);
        const firstConnected = loadedChannels.find((c) => c.connected);
        if (firstConnected) {
          setReachPlatform(firstConnected.platform);
          setReachHandle(firstConnected.handle);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, channelsPath);
      }

      const videosPath = `users/${uid}/scheduledVideos`;
      try {
        const videoSnap = await getDocs(
          query(
            collection(db, videosPath),
            where('ownerId', '==', uid),
            limit(50)
          )
        );
        if (cancelled) return;
        const loadedVideos: ScheduledVideoItem[] = videoSnap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            accountId: String(data.accountId || ''),
            accountHandle: String(data.accountHandle || ''),
            title: String(data.title || ''),
            caption: String(data.caption || ''),
            videoFileName: String(data.videoFileName || 'video.mp4'),
            scheduledAt: String(data.scheduledAt || ''),
            status: (data.status as VideoStatus) || 'Scheduled',
          };
        });
        setScheduledVideos(loadedVideos);
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, videosPath);
      }
    }

    void fetchUserData();
    return () => {
      cancelled = true;
    };
  }, [authReady, user]);

  const handleSignIn = async () => {
    setAuthLoading(true);
    try {
      const signedInUser = await signInWithGoogleAccount();
      const signedEmail = signedInUser.email ?? '';
      const emailPrefix = signedEmail
        ? signedEmail.split('@')[0].replace(/[^a-zA-Z0-9._]/g, '')
        : 'google_user';
      const googleHandle = `@${emailPrefix || 'google_user'}`;

      const channelsPath = `users/${signedInUser.uid}/creatorAccounts`;
      const existingSnap = await getDocs(
        query(
          collection(db, channelsPath),
          where('ownerId', '==', signedInUser.uid),
          limit(50)
        )
      );
      const alreadyLinked = existingSnap.docs.some(
        (d) =>
          (d.data().platform === 'Google' || d.data().platform === 'YouTube') &&
          d.data().connectedEmail === signedEmail
      );

      if (!alreadyLinked) {
        const id = safeDocId('acc');
        const docPath = `${channelsPath}/${id}`;
        const scopes = ['openid', 'email', 'profile'];
        const accountName = (signedInUser.displayName || 'Google Account').slice(
          0,
          80
        );
        const cleanHandle = googleHandle.slice(0, 60);
        await setDoc(doc(db, docPath), {
          ownerId: signedInUser.uid,
          accountName,
          handle: cleanHandle,
          platform: 'Google',
          connected: true,
          authMode: 'firebase_google',
          scopes,
          ...(signedEmail ? { connectedEmail: signedEmail.slice(0, 120) } : {}),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        const linkedChannel: ConnectedChannel = {
          id,
          accountName,
          handle: cleanHandle,
          platform: 'Google',
          connected: true,
          authMode: 'firebase_google',
          scopes,
          connectedEmail: signedEmail ? signedEmail.slice(0, 120) : undefined,
        };
        setChannels((prev) =>
          prev.some((c) => c.id === id) ? prev : [linkedChannel, ...prev]
        );
      }
    } catch {
      // Sign-in popup closed or cancelled
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    setAuthLoading(true);
    try {
      await disconnectGoogleAccount();
    } finally {
      setAuthLoading(false);
    }
  };

  const handleAddOAuthChannel = async (payload: {
    accountName: string;
    platform: SimplePlatform;
    handle: string;
    authMode: AuthMode;
    scopes: string[];
    connectedEmail?: string;
  }) => {
    const id = safeDocId('acc');
    const newChannel: ConnectedChannel = {
      id,
      accountName: payload.accountName,
      platform: payload.platform,
      handle: payload.handle,
      connected: true,
      authMode: payload.authMode,
      scopes: payload.scopes,
      connectedEmail: payload.connectedEmail,
    };

    if (user) {
      const docPath = `users/${user.uid}/creatorAccounts/${id}`;
      try {
        await setDoc(doc(db, docPath), {
          ownerId: user.uid,
          accountName: newChannel.accountName,
          handle: newChannel.handle,
          platform: newChannel.platform,
          connected: true,
          authMode: payload.authMode,
          scopes: payload.scopes.slice(0, 12),
          ...(payload.connectedEmail
            ? { connectedEmail: payload.connectedEmail.slice(0, 120) }
            : {}),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, docPath);
      }
    }

    setChannels((prev) => [newChannel, ...prev]);
    setReachPlatform(newChannel.platform);
    setReachHandle(newChannel.handle);
  };

  const handleToggleConnect = async (accountId: string) => {
    const existing = channels.find((c) => c.id === accountId);
    if (!existing) return;
    const nextConnected = !existing.connected;

    if (user) {
      const docPath = `users/${user.uid}/creatorAccounts/${accountId}`;
      try {
        await updateDoc(doc(db, docPath), {
          connected: nextConnected,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, docPath);
      }
    }

    setChannels((prev) =>
      prev.map((c) =>
        c.id === accountId ? { ...c, connected: nextConnected } : c
      )
    );
  };

  const handleAddVideo = async (payload: {
    accountId: string;
    accountHandle: string;
    title: string;
    caption: string;
    videoFileName: string;
    scheduledAt: string;
    status: VideoStatus;
  }) => {
    const id = safeDocId('vid');
    const newItem: ScheduledVideoItem = {
      id,
      ...payload,
    };

    if (user) {
      const docPath = `users/${user.uid}/scheduledVideos/${id}`;
      try {
        await setDoc(doc(db, docPath), {
          ownerId: user.uid,
          accountId: newItem.accountId,
          accountHandle: newItem.accountHandle,
          title: newItem.title,
          caption: newItem.caption,
          videoFileName: newItem.videoFileName,
          scheduledAt: newItem.scheduledAt,
          status: newItem.status,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, docPath);
      }
    }

    setScheduledVideos((prev) => [newItem, ...prev]);
  };

  const handleUpdateVideo = async (
    videoId: string,
    patch: {
      title: string;
      caption: string;
      videoFileName: string;
      scheduledAt: string;
      status: VideoStatus;
    }
  ) => {
    if (user) {
      const docPath = `users/${user.uid}/scheduledVideos/${videoId}`;
      try {
        await updateDoc(doc(db, docPath), {
          title: patch.title,
          caption: patch.caption,
          videoFileName: patch.videoFileName,
          scheduledAt: patch.scheduledAt,
          status: patch.status,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, docPath);
      }
    }

    setScheduledVideos((prev) =>
      prev.map((v) => (v.id === videoId ? { ...v, ...patch } : v))
    );
  };

  const handleDeleteVideo = async (videoId: string) => {
    if (user) {
      const docPath = `users/${user.uid}/scheduledVideos/${videoId}`;
      try {
        await deleteDoc(doc(db, docPath));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, docPath);
      }
    }

    setScheduledVideos((prev) => prev.filter((v) => v.id !== videoId));
  };

  const NAV_ITEMS: Array<{ id: SectionTab; label: string }> = [
    { id: 'home', label: 'Home' },
    { id: 'connect', label: 'Connect Accounts' },
    { id: 'reach', label: 'My Reach & TikTok' },
    { id: 'scheduler', label: 'Video Scheduler' },
    { id: 'ai', label: 'AI & Languages' },
  ];

  return (
    <div className="min-h-screen flex flex-col relative overflow-x-hidden text-slate-100">
      <HeroOrb />

      {/* Top Navigation */}
      <header className="relative z-10 w-full border-b border-slate-400/15 bg-[#070d1f]/88">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-6">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('home');
            }}
            className="font-display text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            Audience<span className="text-sky-400">OS</span>
          </a>

          <nav
            className="hidden lg:flex items-center gap-6 text-sm font-medium"
            aria-label="Primary navigation"
          >
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`whitespace-nowrap shrink-0 transition-colors ${
                  activeTab === item.id
                    ? 'text-sky-300'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            {user ? (
              <div className="flex items-center gap-2.5">
                <span className="hidden sm:inline text-xs text-slate-300 max-w-44 truncate">
                  {user.email}
                </span>
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={() => void handleSignOut()}
                  className="px-3 py-1.5 rounded-lg border border-white/15 text-xs font-medium text-slate-200 hover:bg-white/10 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Sign Out</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={authLoading}
                onClick={() => void handleSignIn()}
                className="px-4 py-2 rounded-lg bg-sky-400 text-slate-950 text-xs font-semibold hover:bg-sky-300 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                {authLoading ? 'Signing In...' : 'Sign in with Google'}
              </button>
            )}
          </div>
        </div>

        {/* Tablet/Mobile Navigation Row */}
        <div className="lg:hidden px-6 pb-3 flex items-center gap-5 overflow-x-auto text-xs font-medium border-t border-white/5 pt-2.5">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`whitespace-nowrap shrink-0 ${
                activeTab === item.id ? 'text-sky-300' : 'text-slate-300'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      <main
        id="top"
        className="relative z-10 flex-1 flex flex-col items-center px-6 pt-8 pb-16"
      >
        {activeTab === 'home' && (
          <HomeSection
            userEmail={user?.email ?? null}
            authLoading={authLoading}
            channels={channels}
            scheduledVideos={scheduledVideos}
            onGoogleSignIn={() => void handleSignIn()}
            onGoToConnectAccounts={() => setActiveTab('connect')}
            onGoToMyReach={() => setActiveTab('reach')}
            onGoToScheduler={() => setActiveTab('scheduler')}
            onGoToAI={() => setActiveTab('ai')}
          />
        )}

        {activeTab === 'connect' && (
          <ConnectAccountsSection
            channels={channels}
            isGoogleSignedIn={Boolean(user)}
            googleEmail={user?.email ?? null}
            googleName={user?.displayName ?? null}
            onAddOAuthChannel={handleAddOAuthChannel}
            onToggleConnect={handleToggleConnect}
            onViewReach={(channel) => {
              setReachPlatform(channel.platform);
              setReachHandle(channel.handle);
              setActiveTab('reach');
            }}
            onOpenScheduler={() => setActiveTab('scheduler')}
          />
        )}

        {activeTab === 'reach' && (
          <MyReachSection
            channels={channels}
            selectedPlatform={reachPlatform}
            selectedHandle={reachHandle}
            onSelectTarget={(platform, handle) => {
              setReachPlatform(platform);
              setReachHandle(handle);
            }}
            onGoToConnect={() => setActiveTab('connect')}
            onGoToScheduler={() => setActiveTab('scheduler')}
          />
        )}

        {activeTab === 'scheduler' && (
          <VideoSchedulerSection
            channels={channels}
            videos={scheduledVideos}
            isGoogleSignedIn={Boolean(user)}
            onAddVideo={handleAddVideo}
            onUpdateVideo={handleUpdateVideo}
            onDeleteVideo={handleDeleteVideo}
            onGoToConnect={() => setActiveTab('connect')}
          />
        )}

        {activeTab === 'ai' && (
          <AILanguagesSection
            activeHandle={reachHandle}
            activePlatform={reachPlatform}
          />
        )}
      </main>
    </div>
  );
}
