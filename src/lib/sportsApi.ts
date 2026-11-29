/**
 * Public Sports Scores API Service (100% Free - No API Keys Required)
 * Integrates ESPN public scoreboard endpoints for NBA, NFL, MLB, and WNBA
 */

export type League = 'NBA' | 'NFL' | 'MLB' | 'WNBA';
export type LeagueFilter = 'ALL' | League;

export interface TeamScore {
  name: string;
  displayName: string;
  abbreviation: string;
  logo?: string;
  score: string | number;
  winner?: boolean;
  record?: string;
}

export interface LiveGame {
  id: string;
  league: League;
  statusText: string; // e.g. "Q3 4:12", "Final", "Top 8th", "7:30 PM ET"
  isLive: boolean;
  isCompleted: boolean;
  period?: number;
  clock?: string;
  homeTeam: TeamScore;
  awayTeam: TeamScore;
  venue?: string;
  broadcast?: string;
  headline?: string;
  startTime: string;
}

const ENDPOINTS: Record<League, string> = {
  NBA: 'https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard',
  NFL: 'https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard',
  MLB: 'https://site.api.espn.com/apis/site/v2/sports/baseball/mlb/scoreboard',
  WNBA: 'https://site.api.espn.com/apis/site/v2/sports/basketball/wnba/scoreboard'
};

/**
 * Fetch live scoreboard for a specific league from public ESPN API
 */
export async function fetchLeagueScores(league: League): Promise<LiveGame[]> {
  const url = ENDPOINTS[league];
  if (!url) return [];

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 4500); // 4.5s network timeout

    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'Accept': 'application/json'
      }
    });
    clearTimeout(timeoutId);

    if (!res.ok) {
      throw new Error(`ESPN API returned HTTP ${res.status}`);
    }

    const data = await res.json();
    const events = data?.events || [];

    if (!Array.isArray(events) || events.length === 0) {
      return [];
    }

    const games: LiveGame[] = events.map((event: any) => {
      const competition = event.competitions?.[0];
      const competitors = competition?.competitors || [];
      
      const homeComp = competitors.find((c: any) => c.homeAway === 'home') || competitors[0];
      const awayComp = competitors.find((c: any) => c.homeAway === 'away') || competitors[1];

      const statusType = event.status?.type || {};
      const state = statusType.state; // 'pre', 'in', 'post'
      const isLive = state === 'in';
      const isCompleted = state === 'post';

      const shortDetail = statusType.shortDetail || statusType.description || (isCompleted ? 'Final' : isLive ? 'Live' : 'Scheduled');
      const broadcasts = competition?.broadcasts?.[0]?.names?.join(', ') || competition?.geoBroadcasts?.[0]?.media?.shortName || '';
      const venue = competition?.venue?.fullName ? `${competition.venue.fullName}, ${competition.venue.address?.city || ''}` : '';

      return {
        id: event.id || `espn-${league}-${Math.random()}`,
        league,
        statusText: shortDetail,
        isLive,
        isCompleted,
        period: event.status?.period,
        clock: event.status?.displayClock,
        homeTeam: {
          name: homeComp?.team?.name || homeComp?.team?.displayName || 'Home',
          displayName: homeComp?.team?.displayName || 'Home Team',
          abbreviation: homeComp?.team?.abbreviation || 'HOM',
          logo: homeComp?.team?.logo || `https://a.espncdn.com/i/teamlogos/${league.toLowerCase()}/500/${(homeComp?.team?.abbreviation || 'generic').toLowerCase()}.png`,
          score: homeComp?.score !== undefined ? homeComp.score : '-',
          winner: homeComp?.winner || false,
          record: homeComp?.records?.[0]?.summary || ''
        },
        awayTeam: {
          name: awayComp?.team?.name || awayComp?.team?.displayName || 'Away',
          displayName: awayComp?.team?.displayName || 'Away Team',
          abbreviation: awayComp?.team?.abbreviation || 'AWY',
          logo: awayComp?.team?.logo || `https://a.espncdn.com/i/teamlogos/${league.toLowerCase()}/500/${(awayComp?.team?.abbreviation || 'generic').toLowerCase()}.png`,
          score: awayComp?.score !== undefined ? awayComp.score : '-',
          winner: awayComp?.winner || false,
          record: awayComp?.records?.[0]?.summary || ''
        },
        venue,
        broadcast: broadcasts,
        headline: event.competitions?.[0]?.headlines?.[0]?.description || competition?.notes?.[0]?.headline || '',
        startTime: event.date || new Date().toISOString()
      };
    });

    return games;
  } catch (error) {
    console.warn(`Sports API score fetch notice for ${league}:`, error);
    return [];
  }
}

/**
 * Fetch all sports scores concurrently across NBA, NFL, MLB, and WNBA
 */
export async function fetchAllLiveScores(): Promise<LiveGame[]> {
  try {
    const [nba, nfl, mlb, wnba] = await Promise.all([
      fetchLeagueScores('NBA'),
      fetchLeagueScores('NFL'),
      fetchLeagueScores('MLB'),
      fetchLeagueScores('WNBA')
    ]);

    const combined = [...nba, ...wnba, ...nfl, ...mlb];
    
    // Sort live games first, then by status
    return combined.sort((a, b) => {
      if (a.isLive && !b.isLive) return -1;
      if (!a.isLive && b.isLive) return 1;
      return 0;
    });
  } catch (err) {
    console.warn('fetchAllLiveScores fallback triggered:', err);
    return [];
  }
}
