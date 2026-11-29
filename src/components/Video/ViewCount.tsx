import React, { useEffect, useState } from 'react';
import { Eye } from 'lucide-react';
import { VIEW_COUNT_EVENT, fetchViewCount } from '../../lib/videoViewService';

interface ViewCountProps {
  videoId?: string;
  /** Number already stored on the video document. Never invent one. */
  stored?: number | null;
  className?: string;
}

export const ViewCount: React.FC<ViewCountProps> = ({ videoId, stored, className = '' }) => {
  const [aggregate, setAggregate] = useState<number | null>(null);

  useEffect(() => {
    if (!videoId) return;
    let cancelled = false;

    fetchViewCount(videoId).then((count) => {
      if (!cancelled) setAggregate(count);
    });

    const onUpdate = (event: Event) => {
      const detail = (event as CustomEvent<{ videoId: string; count: number }>).detail;
      if (detail?.videoId === videoId && Number.isFinite(detail.count)) {
        setAggregate(detail.count);
      }
    };

    window.addEventListener(VIEW_COUNT_EVENT, onUpdate);
    return () => {
      cancelled = true;
      window.removeEventListener(VIEW_COUNT_EVENT, onUpdate);
    };
  }, [videoId]);

  const storedCount = typeof stored === 'number' && Number.isFinite(stored) ? stored : 0;
  const shown = aggregate === null ? storedCount : aggregate;

  return (
    <span className={`inline-flex items-center gap-1 ${className}`}>
      <Eye className="w-3.5 h-3.5" />
      <span>{shown.toLocaleString()} {shown === 1 ? 'view' : 'views'}</span>
    </span>
  );
};

export default ViewCount;
