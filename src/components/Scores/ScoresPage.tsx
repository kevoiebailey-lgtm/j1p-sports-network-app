import React from 'react';
import { Link } from 'react-router-dom';
import { Just1PlayScoreboard } from './Just1PlayScoreboard';
import { LiveScoresTicker } from '../LiveScoresTicker';
import { PartnerSlot } from '../Ads/PartnerSlot';

export const ScoresPage: React.FC = () => {
  return (
    <div className="space-y-4">
      <Just1PlayScoreboard />
      <PartnerSlot position="scores-mosaic" className="max-w-sm" />
      <LiveScoresTicker />
      <p className="text-xs text-[#9AA6BD] px-1">
        The pro board is today’s NBA, NFL, MLB, and WNBA slate when the public feed answers. Just1Play games stay in the sections above.
        {' '}<Link to="/rankings" className="text-[#568BDD]">Athlete index</Link>
      </p>
    </div>
  );
};

export default ScoresPage;
