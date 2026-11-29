import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { collection, doc, onSnapshot, query, updateDoc, where } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { isQuotaError, markFirestoreQuotaExceeded } from '../../lib/firestoreQuotaGuard';
import {
  IndexAthlete,
  IndexLevel,
  RankedAthlete,
  inferLevel,
  rankAthletes,
  readPreviousRanks,
  rememberRanks,
  weekKey
} from '../../lib/athleteIndex';

function numberField(data: Record<string, unknown>, keys: string[]): number {
  for (const key of keys) {
    const value = data[key];
    if (typeof value === 'number' && Number.isFinite(value)) return value;
  }
  const metrics = data.metrics;
  if (metrics && typeof metrics === 'object') {
    const bag = metrics as Record<string, unknown>;
    for (const key of keys) {
      const value = bag[key];
      if (typeof value === 'number' && Number.isFinite(value)) return value;
    }
  }
  return 0;
}

function toAthlete(id: string, data: Record<string, unknown>): IndexAthlete {
  const wins = numberField(data, ['wins', 'eventWins']);
  const losses = numberField(data, ['losses', 'eventLosses']);
  const played = wins + losses;
  return {
    id,
    name: String(data.displayName || data.name || 'Athlete'),
    sport: String(data.sport || data.primarySport || 'Multi-sport'),
    gradYear: String(data.gradYear || data.graduationYear || data.classYear || '—'),
    level: inferLevel(data.level || data.competitionLevel || data.division || data.school),
    school: String(data.school || data.highSchool || data.organization || ''),
    combine: numberField(data, ['compositeScore', 'athleticIndex', 'rating']),
    views: numberField(data, ['viewsCount', 'viewCount', 'filmViews']),
    saves: numberField(data, ['scoutSaves', 'watchlistCount', 'saveCount']),
    results: played > 0 ? (wins / played) * 100 : 0,
    wins,
    losses,
    publishedRank: numberField(data, ['indexRank']) || undefined,
    publishedWeek: typeof data.indexWeek === 'string' ? data.indexWeek : undefined
  };
}

export const AthleteIndexPage: React.FC = () => {
  const { user, profile, role } = useAuth();
  const isAdmin = role === 'admin' || profile?.role === 'admin' || user?.email === 'kevoiebailey@gmail.com';
  const [athletes, setAthletes] = useState<IndexAthlete[]>([]);
  const [sport, setSport] = useState('All');
  const [level, setLevel] = useState<'All' | IndexLevel>('All');
  const [loading, setLoading] = useState(true);
  const [publishing, setPublishing] = useState(false);
  const [publishNote, setPublishNote] = useState('');

  useEffect(() => {
    if (!db) {
      setLoading(false);
      return;
    }
    const unsub = onSnapshot(
      query(collection(db, 'users'), where('role', '==', 'athlete')),
      (snap) => {
        setAthletes(snap.docs.map((docSnap) => toAthlete(docSnap.id, docSnap.data() as Record<string, unknown>)));
        setLoading(false);
      },
      (error) => {
        if (isQuotaError(error)) markFirestoreQuotaExceeded('Athlete index');
        setLoading(false);
      }
    );
    return () => unsub();
  }, []);

  const currentWeek = weekKey();
  const ranked = useMemo(() => {
    const previous = readPreviousRanks(typeof localStorage === 'undefined' ? null : localStorage, currentWeek);
    athletes.forEach((athlete) => {
      if (athlete.publishedWeek && athlete.publishedWeek < currentWeek && athlete.publishedRank) {
        previous[athlete.id] = athlete.publishedRank;
      }
    });
    return rankAthletes(athletes, previous);
  }, [athletes, currentWeek]);

  const publishWeek = async () => {
    if (!db || ranked.length === 0) {
      setPublishNote('No athletes have a score to publish.');
      return;
    }
    setPublishing(true);
    setPublishNote('');
    let saved = 0;
    try {
      for (const athlete of ranked) {
        await updateDoc(doc(db, 'users', athlete.id), {
          indexRank: athlete.rank,
          indexMove: athlete.move,
          indexWeek: currentWeek,
          indexScore: athlete.index
        });
        saved += 1;
      }
      setPublishNote(`Published ${saved} athletes for ${currentWeek}.`);
    } catch (error) {
      console.warn('Index publish failed:', error);
      setPublishNote(saved > 0 ? `Published ${saved} athletes, then the write stopped.` : 'The index could not be published.');
    } finally {
      setPublishing(false);
    }
  };

  useEffect(() => {
    if (ranked.length === 0) return;
    const snapshot: Record<string, number> = {};
    ranked.forEach((athlete) => {
      snapshot[athlete.id] = athlete.rank;
    });
    rememberRanks(typeof localStorage === 'undefined' ? null : localStorage, currentWeek, snapshot);
  }, [ranked, currentWeek]);

  const sports = ['All', ...Array.from(new Set(ranked.map((athlete) => athlete.sport)))];
  const shown = ranked.filter((athlete) => (sport === 'All' || athlete.sport === sport) && (level === 'All' || athlete.level === level));

  return (
    <section className="j1p-surface rounded-2xl p-4 sm:p-5 space-y-4">
      <header className="space-y-1">
        <p className="text-[11px] uppercase tracking-[0.16em] text-[#568BDD] font-semibold">Just1Play Index</p>
        <h1 className="text-xl font-semibold text-white">Athlete rankings</h1>
        <p className="text-sm text-[#9AA6BD] max-w-2xl">
          Ranked inside one sport, one graduation year, and one level. 40% verified combine, 25% film views capped at 500, 20% scout saves, 15% event results. The move is against the last published index. Until a week is published, it uses the rank stored on this device.
        </p>
        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2 pt-2">
            <button type="button" onClick={publishWeek} disabled={publishing} className="px-3 py-2 rounded-xl bg-[#568BDD] text-[#07101C] text-xs font-semibold cursor-pointer disabled:opacity-60">
              {publishing ? 'Publishing…' : 'Publish this week'}
            </button>
            {publishNote && <span className="text-xs text-[#9AA6BD]">{publishNote}</span>}
          </div>
        )}
      </header>

      <div className="flex flex-wrap gap-1.5">
        {sports.map((item) => (
          <button key={item} type="button" onClick={() => setSport(item)} className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${sport === item ? 'bg-[#568BDD] text-[#07101C]' : 'bg-[#101722] text-[#9AA6BD] border border-white/10'}`}>{item}</button>
        ))}
        {(['All', 'High school', 'College', 'Club'] as const).map((item) => (
          <button key={item} type="button" onClick={() => setLevel(item)} className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${level === item ? 'bg-[#121820] text-white border border-[#FF6A00]' : 'bg-[#101722] text-[#9AA6BD] border border-white/10'}`}>{item}</button>
        ))}
      </div>

      {loading ? (
        <p className="text-sm text-[#9AA6BD]">Loading athletes…</p>
      ) : shown.length === 0 ? (
        <p className="text-sm text-[#9AA6BD]">No athletes in this pool have combine numbers, film views, scout saves, or event results yet.</p>
      ) : (
        <ol className="space-y-2">
          {shown.map((athlete) => (
            <li key={`${athlete.id}-${athlete.sport}-${athlete.gradYear}`}>
              <RankRow athlete={athlete} />
            </li>
          ))}
        </ol>
      )}

      <p className="text-xs text-[#9AA6BD]">This is a Just1Play Index, not an official national ranking. <Link to="/scores" className="text-[#568BDD]">Back to scores</Link></p>
    </section>
  );
};

function RankRow({ athlete }: { athlete: RankedAthlete }) {
  const move = athlete.move === null ? '—' : athlete.move > 0 ? `+${athlete.move}` : String(athlete.move);
  return (
    <Link to={`/athletes/${athlete.id}`} className="flex items-center gap-3 rounded-xl bg-[#101722] border border-white/10 px-3 py-3">
      <div className="w-8 text-center text-sm font-semibold text-white">{athlete.rank}</div>
      <div className="min-w-0 flex-1">
        <div className="text-sm text-white font-medium truncate">{athlete.name}</div>
        <div className="text-[11px] text-[#9AA6BD] truncate">{athlete.sport} · {athlete.gradYear} · {athlete.level}{athlete.school ? ` · ${athlete.school}` : ''}</div>
        <div className="text-[10px] text-[#7D8BA3] mt-1">Combine {athlete.parts.combine} · Film {athlete.parts.film} · Scouts {athlete.parts.scouts} · Results {athlete.parts.results}</div>
      </div>
      <div className="text-right shrink-0">
        <div className="text-sm font-semibold text-white">{athlete.index}</div>
        <div className={`text-[11px] ${athlete.move && athlete.move > 0 ? 'text-[#7DFFB3]' : 'text-[#9AA6BD]'}`}>{move}</div>
      </div>
    </Link>
  );
}

export default AthleteIndexPage;
