import React, { useEffect, useMemo, useState } from 'react';
import { collection, doc, onSnapshot, updateDoc } from 'firebase/firestore';
import { Pin, Star } from 'lucide-react';
import { db } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { LiveGame } from '../../types';
import { inferLevel, IndexLevel } from '../../lib/athleteIndex';
import { isQuotaError, markFirestoreQuotaExceeded } from '../../lib/firestoreQuotaGuard';
import { LightSheet } from '../Common/LightSheet';
import { LiveStatusPill } from '../Common/LiveStatusPill';

interface BoardRow {
  id: string;
  title: string;
  sport: string;
  level: IndexLevel | 'Showcase';
  status: string;
  home: string;
  away: string;
  homeScore: number | null;
  awayScore: number | null;
  detail: string;
  featured: boolean;
  /** True when both sides are named teams, so the row is a matchup rather than an event. */
  matchup: boolean;
}

const LEVELS: Array<BoardRow['level']> = ['High school', 'College', 'Club', 'Showcase'];
const STORAGE_KEY = 'j1p-followed-teams';

function asNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() && !Number.isNaN(Number(value))) return Number(value);
  return null;
}

const PLACEHOLDER_TEAM = /^(home|away|home team|away team|tbd|team alpha|team omega)$/i;

function teamName(value: unknown): string {
  const raw = typeof value === 'string'
    ? value
    : value && typeof value === 'object' && 'name' in value && typeof (value as { name?: string }).name === 'string'
      ? (value as { name: string }).name
      : value && typeof value === 'object' && 'teamName' in value && typeof (value as { teamName?: string }).teamName === 'string'
        ? (value as { teamName: string }).teamName
        : '';
  const name = raw.trim();
  if (!name || PLACEHOLDER_TEAM.test(name) || /^tbd\b/i.test(name) || /^winner\b/i.test(name)) return '';
  return name;
}

function matchList(data: Record<string, unknown>): Array<Record<string, unknown>> {
  for (const key of ['matches', 'bracketMatches', 'bracket', 'games', 'schedule']) {
    const value = data[key];
    if (Array.isArray(value)) {
      return value.filter((item) => item && typeof item === 'object') as Array<Record<string, unknown>>;
    }
  }
  return [];
}

function fromLiveGame(game: LiveGame): BoardRow {
  const status = String(game.status || 'Upcoming');
  const home = teamName(game.homeTeam);
  const away = teamName(game.awayTeam);
  const levelSource = `${game.sport || ''} ${game.location || ''} ${game.title || ''}`;
  const title = game.title || (away && home ? `${away} at ${home}` : 'Just1Play game');
  return {
    id: `live-${game.id}`,
    title,
    sport: game.sport || 'Multi-sport',
    level: /showcase|camp/i.test(levelSource) ? 'Showcase' : inferLevel(levelSource),
    status,
    home,
    away,
    homeScore: asNumber(game.homeTeam?.score),
    awayScore: asNumber(game.awayTeam?.score),
    detail: [game.period, game.gameClock, game.location].filter(Boolean).join(' · '),
    featured: /live|halftime/i.test(status) || game.isLiveStreamActive === true,
    matchup: Boolean(home && away)
  };
}

function eventRow(id: string, data: Record<string, unknown>, home: string, away: string): BoardRow | null {
  const title = String(data.title || data.name || data.eventName || '').trim();
  const headline = title || (away && home ? `${away} at ${home}` : '');
  if (!headline) return null;
  const sport = String(data.sport || data.sportType || 'Multi-sport');
  const levelSource = `${sport} ${data.level || ''} ${data.division || ''} ${data.competitionLevel || ''} ${headline}`;
  const status = String(data.status || data.eventStatus || 'Scheduled');
  return {
    id,
    title: headline,
    sport,
    level: /showcase|camp/i.test(levelSource) ? 'Showcase' : inferLevel(levelSource),
    status,
    home,
    away,
    homeScore: asNumber(data.homeScore),
    awayScore: asNumber(data.awayScore),
    detail: String(data.location || data.venue || data.venueName || data.startDate || data.date || data.scheduledTime || ''),
    featured: data.isFeatured === true || /live/i.test(status),
    matchup: Boolean(home && away)
  };
}

function fromEvent(id: string, data: Record<string, unknown>): BoardRow[] {
  const matches = matchList(data);
  const rows = matches
    .map((match, index) => eventRow(
      `event-${id}-m${index}`,
      { ...data, ...match, title: '' },
      teamName(match.homeTeam ?? match.home),
      teamName(match.awayTeam ?? match.away)
    ))
    .filter((row): row is BoardRow => row !== null && row.matchup);
  if (rows.length > 0) return rows;
  const single = eventRow(
    `event-${id}`,
    data,
    teamName(data.homeTeam),
    teamName(data.awayTeam)
  );
  return single ? [single] : [];
}

export const Just1PlayScoreboard: React.FC = () => {
  const { user } = useAuth();
  const [rows, setRows] = useState<BoardRow[]>([]);
  const [sport, setSport] = useState('All');
  const [followed, setFollowed] = useState<string[]>([]);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      if (Array.isArray(saved)) setFollowed(saved.filter((item) => typeof item === 'string'));
    } catch {
      setFollowed([]);
    }
  }, []);

  useEffect(() => {
    if (!user || !db) return;
    return onSnapshot(doc(db, 'users', user.uid), (snap) => {
      const names = snap.data()?.followedTeams;
      if (Array.isArray(names)) {
        const clean = names.filter((item) => typeof item === 'string');
        setFollowed(clean);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
      }
    });
  }, [user]);

  useEffect(() => {
    if (!db) return;
    const next = new Map<string, BoardRow>();
    const publish = () => setRows(Array.from(next.values()));
    const unsubGames = onSnapshot(collection(db, 'liveGames'), (snap) => {
      for (const key of Array.from(next.keys())) {
        if (key.startsWith('live-')) next.delete(key);
      }
      snap.forEach((docSnap) => {
        const row = fromLiveGame({ id: docSnap.id, ...docSnap.data() } as LiveGame);
        next.set(row.id, row);
      });
      publish();
    }, (error) => {
      if (isQuotaError(error)) markFirestoreQuotaExceeded('Scores live games');
    });
    const unsubEvents = onSnapshot(collection(db, 'events'), (snap) => {
      for (const key of Array.from(next.keys())) {
        if (key.startsWith('event-')) next.delete(key);
      }
      snap.forEach((docSnap) => {
        for (const row of fromEvent(docSnap.id, docSnap.data() as Record<string, unknown>)) {
          next.set(row.id, row);
        }
      });
      publish();
    }, (error) => {
      if (isQuotaError(error)) markFirestoreQuotaExceeded('Scores events');
    });
    return () => {
      unsubGames();
      unsubEvents();
    };
  }, []);

  const sports = useMemo(() => ['All', ...Array.from(new Set(rows.map((row) => row.sport)))], [rows]);
  const visible = rows.filter((row) => sport === 'All' || row.sport === sport);
  const followedRows = visible.filter((row) => followed.some((name) => row.home === name || row.away === name || row.title.includes(name)));
  const top = visible.filter((row) => row.featured).slice(0, 6);

  const toggleFollow = async (name: string) => {
    if (!name || PLACEHOLDER_TEAM.test(name)) return;
    const next = followed.includes(name) ? followed.filter((item) => item !== name) : [...followed, name];
    setFollowed(next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    if (user && db) {
      try {
        await updateDoc(doc(db, 'users', user.uid), { followedTeams: next });
      } catch (error) {
        if (isQuotaError(error)) markFirestoreQuotaExceeded('Followed teams');
      }
    }
  };

  const statusVariant = (status: string) => {
    if (/live|halftime/i.test(status)) return 'live' as const;
    if (/final|complete/i.test(status)) return 'final' as const;
    return 'upcoming' as const;
  };

  const renderRow = (row: BoardRow, onLight = false) => {
    const hasScore = row.homeScore !== null || row.awayScore !== null;
    const pins = row.matchup ? [row.away, row.home] : [row.title];
    return (
      <article
        key={row.id}
        className={`rounded-xl px-3 py-3 border ${
          onLight
            ? 'bg-white border-[#0076FF]/12 shadow-sm'
            : 'bg-[#101722] border-white/10'
        }`}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className={`flex flex-wrap items-center gap-2 text-[10px] uppercase tracking-wide font-semibold ${onLight ? 'text-[#0076FF]' : 'text-[#7EB6FF]'}`}>
              <span>{row.sport} · {row.level}</span>
              <LiveStatusPill variant={statusVariant(row.status)} label={row.status} pulse={/live/i.test(row.status)} />
            </div>
            <div className={`mt-1 text-sm font-medium truncate ${onLight ? 'text-[#0B1220]' : 'text-white'}`}>
              {row.matchup ? <>{row.away} <span className={onLight ? 'text-[#5B6B7F]' : 'text-[#9AA6BD]'}>at</span> {row.home}</> : row.title}
            </div>
            {row.detail && (
              <div className={`text-[11px] truncate mt-0.5 ${onLight ? 'text-[#5B6B7F]' : 'text-[#9AA6BD]'}`}>{row.detail}</div>
            )}
          </div>
          <div className="text-right shrink-0">
            {hasScore && (
              <div className={`text-base font-semibold tabular-nums ${onLight ? 'text-[#0B1220]' : 'text-white'}`}>
                {row.awayScore ?? '–'}<span className={`mx-1 ${onLight ? 'text-[#5B6B7F]' : 'text-[#9AA6BD]'}`}>–</span>{row.homeScore ?? '–'}
              </div>
            )}
            <div className="mt-1 flex justify-end gap-1">
              {pins.map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => toggleFollow(name)}
                  className={`inline-flex items-center gap-1 text-[10px] cursor-pointer ${onLight ? 'text-[#5B6B7F] hover:text-[#0B1220]' : 'text-[#9AA6BD] hover:text-white'}`}
                  aria-label={followed.includes(name) ? `Unpin ${name}` : `Follow ${name}`}
                >
                  <Pin className={`w-3 h-3 ${followed.includes(name) ? 'text-[#FF6A00]' : ''}`} />
                </button>
              ))}
            </div>
          </div>
        </div>
      </article>
    );
  };

  return (
    <section className="desk-panel j1p-surface rounded-2xl border border-[#0076FF]/30 p-4 sm:p-5 space-y-5 j1p-glow-lions">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] uppercase tracking-[0.16em] text-[#7EB6FF] font-semibold">Just1Play</p>
          <h1 className="text-xl font-semibold text-white">Scores</h1>
        </div>
        <div className="flex gap-1.5 overflow-x-auto">
          {sports.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setSport(item)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap ${sport === item ? 'bg-[#0076FF] text-white shadow-glow-lions' : 'bg-[#101722] text-[#9AA6BD] border border-white/10'}`}
            >
              {item}
            </button>
          ))}
        </div>
      </header>

      <LightSheet compact className="space-y-3">
        <h2 className="text-sm font-semibold sheet-title mb-2">Following</h2>
        {followed.length === 0 ? (
          <p className="text-sm sheet-muted">Pin a team or event to keep it here. High school, college, and club teams all use the same pin.</p>
        ) : followedRows.length === 0 ? (
          <p className="text-sm sheet-muted">None of your followed teams are on the board for this sport.</p>
        ) : (
          <div className="space-y-2">{followedRows.map((row) => renderRow(row, true))}</div>
        )}
      </LightSheet>

      <LightSheet compact className="space-y-3">
        <h2 className="text-sm font-semibold sheet-title mb-2 flex items-center gap-1.5">
          <Star className="w-3.5 h-3.5 text-[#FF6A00]" /> Top events
        </h2>
        {top.length === 0 ? (
          <p className="text-sm sheet-muted">No featured or live Just1Play events right now.</p>
        ) : (
          <div className="space-y-2">{top.map((row) => renderRow(row, true))}</div>
        )}
      </LightSheet>

      {LEVELS.map((level) => {
        const group = visible.filter((row) => row.level === level);
        if (group.length === 0) return null;
        return (
          <LightSheet key={level} compact className="space-y-3">
            <h2 className="text-sm font-semibold sheet-title mb-2">{level}</h2>
            <div className="space-y-2">{group.map((row) => renderRow(row, true))}</div>
          </LightSheet>
        );
      })}

      {rows.length === 0 && (
        <p className="text-sm text-[#9AA6BD]">No Just1Play games are on the board yet. They show up when a live game or event is added.</p>
      )}
    </section>
  );
};

export default Just1PlayScoreboard;
