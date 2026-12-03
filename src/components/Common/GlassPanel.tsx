import React from 'react';

interface GlassPanelProps {
  children?: React.ReactNode;
  className?: string;
  neon?: string;
}

/**
 * Layered surface used by scores and the director desk.
 * Lions blue edge by default. Orange and neon stay accents.
 */
export const GlassPanel: React.FC<GlassPanelProps> = ({ children, className = '', neon }) => {
  const edge = neon === 'orange'
    ? 'border-[#FF6A00]/40'
    : neon === 'green'
      ? 'border-[#7DFFB3]/35'
      : 'border-[#0076FF]/35';

  return (
    <div className={`desk-panel j1p-surface ${edge} ${className}`}>
      {children}
    </div>
  );
};

export default GlassPanel;
