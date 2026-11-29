import { doc, getDoc, increment, runTransaction } from 'firebase/firestore';
import { db, auth } from './firebase';
import { isFirestoreQuotaExceeded, markFirestoreQuotaExceeded, isQuotaError } from './firestoreQuotaGuard';

export interface RecordViewOptions {
  videoId: string;
  videoTitle?: string;
  userId?: string | null;
  userRole?: string | null;
  videoSource?: 'admin' | 'imported' | 'member' | 'standalone';
}

export const VIEW_COUNT_EVENT = 'j1p:view-count';

const QUALIFIED_MS = 3000;
const countCache = new Map<string, number>();

function digest(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16);
}

function utcDay(): string {
  return new Date().toISOString().slice(0, 10);
}

function viewerKey(userId?: string | null): string {
  if (userId) return userId;
  if (auth.currentUser?.uid) return auth.currentUser.uid;
  if (typeof localStorage === 'undefined') return 'guest';
  const storageKey = 'j1p-viewer-key';
  const existing = localStorage.getItem(storageKey);
  if (existing) return existing;
  const created = typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `guest-${Date.now()}`;
  localStorage.setItem(storageKey, created);
  return created;
}

function countDocId(videoId: string): string {
  return `count_${digest(videoId)}`;
}

function seenDocId(videoId: string, viewer: string, day: string): string {
  return `seen_${digest(videoId)}_${digest(viewer)}_${day}`;
}

function remember(videoId: string, count: number) {
  countCache.set(videoId, count);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(VIEW_COUNT_EVENT, { detail: { videoId, count } }));
  }
}

/**
 * Reads the public aggregate stored in VideoViewLogs.
 * Returns null when this video has not been counted yet.
 */
export async function fetchViewCount(videoId: string): Promise<number | null> {
  if (!videoId || !db || isFirestoreQuotaExceeded()) {
    return countCache.has(videoId) ? countCache.get(videoId)! : null;
  }
  if (countCache.has(videoId)) return countCache.get(videoId)!;

  try {
    const snap = await getDoc(doc(db, 'VideoViewLogs', countDocId(videoId)));
    if (!snap.exists()) return null;
    const count = Number(snap.data()?.viewCount);
    if (!Number.isFinite(count)) return null;
    countCache.set(videoId, count);
    return count;
  } catch (error) {
    if (isQuotaError(error)) {
      markFirestoreQuotaExceeded('Video view count read quota');
    }
    return null;
  }
}

/**
 * Counts one qualified view per person per video per UTC day.
 * Writes only to VideoViewLogs, which already allows public creates.
 */
export async function recordVideoView(options: RecordViewOptions): Promise<number | null> {
  const { videoId, videoTitle, userId, userRole, videoSource } = options;
  if (!videoId || !db || isFirestoreQuotaExceeded()) return null;

  const day = utcDay();
  const viewer = viewerKey(userId);
  const localKey = `j1p-viewed:${digest(videoId)}:${digest(viewer)}:${day}`;
  if (typeof localStorage !== 'undefined' && localStorage.getItem(localKey) === '1') {
    return countCache.get(videoId) ?? null;
  }

  try {
    const seenRef = doc(db, 'VideoViewLogs', seenDocId(videoId, viewer, day));
    const countRef = doc(db, 'VideoViewLogs', countDocId(videoId));

    const next = await runTransaction(db, async (tx) => {
      const seenSnap = await tx.get(seenRef);
      const countSnap = await tx.get(countRef);
      const current = countSnap.exists() ? Number(countSnap.data()?.viewCount) || 0 : 0;
      if (seenSnap.exists()) return current;

      tx.set(seenRef, {
        type: 'qualified-view',
        videoId,
        videoTitle: videoTitle || 'Video',
        viewerKey: viewer,
        viewerRole: userRole || 'guest',
        videoSource: videoSource || 'video_library',
        day,
        countedAt: new Date().toISOString()
      });
      tx.set(countRef, {
        type: 'aggregate',
        videoId,
        videoTitle: videoTitle || 'Video',
        viewCount: increment(1),
        lastViewedAt: new Date().toISOString()
      }, { merge: true });
      return current + 1;
    });

    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(localKey, '1');
    }
    remember(videoId, next);
    return next;
  } catch (error) {
    if (isQuotaError(error)) {
      markFirestoreQuotaExceeded('Video view count write quota');
    } else {
      console.warn('Qualified view was not recorded:', error);
    }
    return null;
  }
}

/**
 * Counts a view only after the player has stayed open for 3 seconds.
 * Call the returned function to cancel when the viewer leaves early.
 */
export function scheduleQualifiedView(options: RecordViewOptions, delayMs = QUALIFIED_MS): () => void {
  if (typeof window === 'undefined' || !options.videoId) return () => undefined;
  let cancelled = false;
  const timer = window.setTimeout(() => {
    if (!cancelled) void recordVideoView(options);
  }, delayMs);
  return () => {
    cancelled = true;
    window.clearTimeout(timer);
  };
}
