import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { collection, onSnapshot } from 'firebase/firestore';
import { AnimatePresence, motion } from 'motion/react';
import { Radio, X, Zap } from 'lucide-react';
import { db } from '../../lib/firebase';
import { LiveGame } from '../../types';
import { isQuotaError, markFirestoreQuotaExceeded } from '../../lib/firestoreQuotaGuard';
import { triggerHaptic } from '../../lib/haptics';

function isOnAir(game: LiveGame): boolean {
  const status = String(game?.status || '').toLowerCase();
  return status === 'live' || status === 'halftime' || game?.isLiveStreamActive === true;
}

export const LiveGamesBolt: React.FC = () => {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [games, setGames] = useState<LiveGame[]>([]);

  useEffect(() => {
    if (!db) return;
    const unsubscribe = onSnapshot(
      collection(db, 'liveGames'),
      (snapshot) => {
        const next: LiveGame[] = [];
        snapshot.forEach((docSnap) => {
          next.push({ id: docSnap.id, ...docSnap.data() } as LiveGame);
        });
        setGames(next);
      },
      (error) => {
        if (isQuotaError(error)) markFirestoreQuotaExceeded('Live games sheet');
        setGames([]);
      }
    );
    return () => unsubscribe();
  }, []);

  const liveGames = useMemo(() => games.filter(isOnAir), [games]);

  const openGame = (game: LiveGame) => {
    triggerHaptic('light');
    setOpen(false);
    if (game.streamUrl) {
      navigate('/live-hub');
      return;
    }
    navigate('/tournaments');
  };

  return (
    <>
      <button
        type="button"
        id="live-games-bolt"
        onClick={() => {
          triggerHaptic('light');
          setOpen(true);
        }}
        className="relative inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#121820] border border-[#568BDD]/35 text-[#7DFFB3] hover:border-[#568BDD]/70 hover:bg-[#182033] transition-colors cursor-pointer shrink-0"
        aria-label={liveGames.length > 0 ? `${liveGames.length} live games` : 'Live games'}
        title="Live games"
      >
        <Zap className="w-4 h-4" />
        {liveGames.length > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#FF6A00] text-white text-[9px] font-bold flex items-center justify-center">
            {liveGames.length}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <div className="fixed inset-0 z-[80] flex items-start justify-center px-3 pt-16 sm:pt-20">
            <motion.button
              type="button"
              aria-label="Close live games"
              className="absolute inset-0 bg-black/55 cursor-pointer"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setOpen(false)}
            />
            <motion.section
              role="dialog"
              aria-label="Live games"
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="j1p-surface relative w-full max-w-md rounded-2xl overflow-hidden"
            >
              <header className="flex items-center justify-between px-4 py-3 border-b border-[#568BDD]/20">
                <div className="flex items-center gap-2">
                  <Radio className="w-4 h-4 text-[#7DFFB3]" />
                  <h2 className="text-sm font-semibold text-white">Live now</h2>
                  <span className="text-[11px] text-[#9AA6BD]">{liveGames.length}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="w-8 h-8 rounded-lg text-[#9AA6BD] hover:text-white hover:bg-white/5 cursor-pointer"
                  aria-label="Close"
                >
                  <X className="w-4 h-4 mx-auto" />
                </button>
              </header>

              <div className="max-h-[70vh] overflow-y-auto p-3 space-y-2">
                {liveGames.length === 0 ? (
                  <p className="px-2 py-8 text-center text-sm text-[#9AA6BD]">
                    No games are live right now.
                  </p>
                ) : (
                  liveGames.map((game) => (
                    <button
                      key={game.id}
                      type="button"
                      onClick={() => openGame(game)}
                      className="w-full text-left rounded-xl bg-[#101722] border border-white/10 hover:border-[#568BDD]/45 px-3 py-3 cursor-pointer transition-colors"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-[10px] uppercase tracking-wide text-[#568BDD] font-semibold">
                            {game.sport || 'Game'} · {game.period || game.status}
                          </div>
                          <div className="mt-1 text-sm text-white font-medium truncate">
                            {game.awayTeam?.name || 'Away'} <span className="text-[#9AA6BD]">at</span> {game.homeTeam?.name || 'Home'}
                          </div>
                          {game.location && (
                            <div className="text-[11px] text-[#9AA6BD] truncate mt-0.5">{game.location}</div>
                          )}
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-base font-semibold text-white tabular-nums">
                            {game.awayTeam?.score ?? 0}
                            <span className="text-[#9AA6BD] mx-1">–</span>
                            {game.homeTeam?.score ?? 0}
                          </div>
                          <div className="text-[10px] text-[#7DFFB3] font-semibold uppercase">{game.gameClock || 'Live'}</div>
                        </div>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </motion.section>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};

export default LiveGamesBolt;
