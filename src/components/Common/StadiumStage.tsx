import React from 'react';

export interface StadiumStageProps {
  className?: string;
  /** Soft Lions-blue / orange / lime ambient orbs */
  showOrbs?: boolean;
}

/**
 * Fixed atmospheric stage mesh + brand glow. Pointer-events none; sits under content.
 */
export const StadiumStage: React.FC<StadiumStageProps> = ({
  className = '',
  showOrbs = true,
}) => {
  return (
    <div className={`fixed inset-0 pointer-events-none z-0 overflow-hidden j1p-stage-noise ${className}`} aria-hidden>
      <div className="absolute inset-0 j1p-stage-mesh opacity-80" />
      {showOrbs && (
        <>
          <div className="absolute -top-36 left-1/2 -translate-x-1/2 w-[680px] h-[480px] bg-[#0076FF]/18 rounded-full blur-[150px]" />
          <div className="absolute -top-24 -left-28 w-[420px] h-[420px] bg-[#00B8D4]/12 rounded-full blur-[130px]" />
          <div className="absolute top-1/3 -right-28 w-[480px] h-[480px] bg-[#0076FF]/10 rounded-full blur-[140px]" />
          <div className="absolute bottom-1/4 -left-24 w-[400px] h-[400px] bg-[#7DFFB3]/08 rounded-full blur-[140px]" />
          <div className="absolute -bottom-32 right-1/4 w-[520px] h-[420px] bg-[#FF6A00]/10 rounded-full blur-[150px]" />
        </>
      )}
    </div>
  );
};

export default StadiumStage;
