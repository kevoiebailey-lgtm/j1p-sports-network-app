import React from 'react';

export interface LightSheetProps extends React.HTMLAttributes<HTMLDivElement> {
  children?: React.ReactNode;
  /** Slightly tighter padding for dense data boards */
  compact?: boolean;
}

/**
 * Light content sheet on the dark athletic stage (NFL / scout-profile mixed theme).
 */
export const LightSheet: React.FC<LightSheetProps> = ({
  children,
  className = '',
  compact = false,
  ...props
}) => {
  return (
    <div
      className={`j1p-light-sheet ${compact ? 'p-3 sm:p-4' : 'p-4 sm:p-6'} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
};

export default LightSheet;
