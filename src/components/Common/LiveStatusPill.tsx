import React from 'react';

export type LiveStatusVariant = 'live' | 'final' | 'upcoming' | 'open' | 'info';

export interface LiveStatusPillProps {
  label?: string;
  variant?: LiveStatusVariant;
  pulse?: boolean;
  className?: string;
}

const DEFAULT_LABELS: Record<LiveStatusVariant, string> = {
  live: 'LIVE',
  final: 'FINAL',
  upcoming: 'UPCOMING',
  open: 'CHECK-IN OPEN',
  info: 'STATUS',
};

/**
 * Shared broadcast status pill — LIVE / FINAL / upcoming across home, feed, scores.
 */
export const LiveStatusPill: React.FC<LiveStatusPillProps> = ({
  label,
  variant = 'live',
  pulse = variant === 'live',
  className = '',
}) => {
  const text = label || DEFAULT_LABELS[variant];

  return (
    <span className={`j1p-live-pill j1p-live-pill--${variant} ${className}`}>
      {pulse && (
        <span className="relative flex h-1.5 w-1.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-current opacity-75" />
          <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-current" />
        </span>
      )}
      {text}
    </span>
  );
};

export default LiveStatusPill;
