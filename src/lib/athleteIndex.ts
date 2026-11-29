export type IndexLevel = 'High school' | 'College' | 'Club';

export interface IndexAthlete {
  id: string;
  name: string;
  sport: string;
  gradYear: string;
  level: IndexLevel;
  school: string;
  combine: number;
  views: number;
  saves: number;
  results: number;
  wins: number;
  losses: number;
  publishedRank?: number;
  publishedWeek?: string;
}

export interface RankedAthlete extends IndexAthlete {
  index: number;
  rank: number;
  /** Positive means the athlete moved up since the stored week. */
  move: number | null;
  parts: { combine: number; film: number; scouts: number; results: number };
}

const VIEW_CAP = 500;

export function inferLevel(value: unknown): IndexLevel {
  const text = String(value || '').toLowerCase();
  if (/college|ncaa|university|d1|d2|d3|division/.test(text)) return 'College';
  if (/club|aau|eybl|travel|select|elite/.test(text)) return 'Club';
  return 'High school';
}

function scale(value: number, all: number[]): number {
  const min = Math.min(...all);
  const max = Math.max(...all);
  if (max === min) return value > 0 ? 100 : 0;
  return ((value - min) / (max - min)) * 100;
}

function poolKey(athlete: IndexAthlete): string {
  return `${athlete.sport}|${athlete.gradYear}|${athlete.level}`;
}

/**
 * Rank each athlete inside one sport, graduation year, and level.
 * 40% combine, 25% capped film views, 20% scout saves, 15% event results.
 */
export function rankAthletes(
  list: IndexAthlete[],
  previousRanks?: Record<string, number>
): RankedAthlete[] {
  const pools = new Map<string, IndexAthlete[]>();
  for (const athlete of list) {
    const hasSignal = athlete.combine > 0 || athlete.views > 0 || athlete.saves > 0 || athlete.wins + athlete.losses > 0;
    if (!hasSignal) continue;
    const key = poolKey(athlete);
    const group = pools.get(key) || [];
    group.push(athlete);
    pools.set(key, group);
  }

  const ranked: RankedAthlete[] = [];
  for (const group of pools.values()) {
    const combines = group.map((athlete) => athlete.combine);
    const views = group.map((athlete) => Math.min(athlete.views, VIEW_CAP));
    const saves = group.map((athlete) => athlete.saves);
    const results = group.map((athlete) => athlete.results);
    const scored = group.map((athlete) => {
      const combine = scale(athlete.combine, combines);
      const film = scale(Math.min(athlete.views, VIEW_CAP), views);
      const scouts = scale(athlete.saves, saves);
      const eventResults = scale(athlete.results, results);
      const index = combine * 0.4 + film * 0.25 + scouts * 0.2 + eventResults * 0.15;
      return { athlete, index, parts: { combine, film, scouts, results: eventResults } };
    }).sort((a, b) => b.index - a.index);

    scored.forEach((row, index) => {
      const rank = index + 1;
      const previous = previousRanks?.[row.athlete.id];
      ranked.push({
        ...row.athlete,
        index: Math.round(row.index * 10) / 10,
        rank,
        move: typeof previous === 'number' ? previous - rank : null,
        parts: {
          combine: Math.round(row.parts.combine),
          film: Math.round(row.parts.film),
          scouts: Math.round(row.parts.scouts),
          results: Math.round(row.parts.results)
        }
      });
    });
  }

  return ranked.sort((a, b) => a.sport.localeCompare(b.sport) || a.rank - b.rank);
}

export function weekKey(date = new Date()): string {
  const utc = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const day = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const week = Math.ceil((((utc.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${utc.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

export function readPreviousRanks(storage: Storage | null, currentWeek: string): Record<string, number> {
  if (!storage) return {};
  const raw = storage.getItem('j1p-index-weeks');
  if (!raw) return {};
  try {
    const weeks = JSON.parse(raw) as Record<string, Record<string, number>>;
    const keys = Object.keys(weeks).filter((key) => key < currentWeek).sort();
    const latest = keys[keys.length - 1];
    return latest ? weeks[latest] || {} : {};
  } catch {
    return {};
  }
}

export function rememberRanks(storage: Storage | null, currentWeek: string, ranks: Record<string, number>) {
  if (!storage) return;
  let weeks: Record<string, Record<string, number>> = {};
  try {
    weeks = JSON.parse(storage.getItem('j1p-index-weeks') || '{}');
  } catch {
    weeks = {};
  }
  if (!weeks[currentWeek]) {
    weeks[currentWeek] = ranks;
    const keys = Object.keys(weeks).sort();
    for (const key of keys.slice(0, Math.max(0, keys.length - 8))) {
      delete weeks[key];
    }
    storage.setItem('j1p-index-weeks', JSON.stringify(weeks));
  }
}
