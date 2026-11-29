import React, { useEffect, useState } from 'react';
import { AdCampaign, AdPlacementPosition } from '../../types/ad';
import { adService } from '../../services/adService';

interface PartnerSlotProps {
  position: Extract<AdPlacementPosition, 'scores-mosaic' | 'blog-desk' | 'profile-sponsor'>;
  className?: string;
}

function imageSource(url?: string): string {
  if (!url) return '';
  if (url.startsWith('data:image/')) return url;
  if (url.startsWith('data:') || /\.(mp4|mov|webm|m3u8)(\?|$)/i.test(url)) return '';
  return url;
}

export const PartnerSlot: React.FC<PartnerSlotProps> = ({ position, className = '' }) => {
  const [ad, setAd] = useState<AdCampaign | null>(null);

  useEffect(() => {
    let mounted = true;
    adService.getPartnerCreative(position).then((creative) => {
      if (mounted) setAd(creative);
    });
    return () => {
      mounted = false;
    };
  }, [position]);

  useEffect(() => {
    if (!ad) return;
    adService.trackImpression(ad.id);
  }, [ad]);

  if (!ad) return null;

  const image = imageSource(ad.imageUrl);
  const external = ad.websiteUrl?.startsWith('http');

  return (
    <a
      href={ad.websiteUrl || '/advertise'}
      target={external ? '_blank' : undefined}
      rel={external ? 'noreferrer' : undefined}
      onClick={() => adService.trackClick(ad.id)}
      className={`block rounded-2xl border border-[#568BDD]/30 bg-[#101722] overflow-hidden hover:border-[#568BDD]/60 ${className}`}
    >
      {image && (
        <img src={image} alt="" className="w-full h-36 object-cover" />
      )}
      <div className="p-3 space-y-1">
        <div className="text-[10px] uppercase tracking-[0.16em] text-[#FF6A00] font-semibold">Partner</div>
        <div className="text-sm font-medium text-white line-clamp-2">{ad.headline || ad.brandName}</div>
        <div className="text-[11px] text-[#9AA6BD] line-clamp-2">{ad.brandName}{ad.subheadline ? ` · ${ad.subheadline}` : ''}</div>
        {ad.ctaText && <div className="text-[11px] font-semibold text-[#568BDD] pt-1">{ad.ctaText}</div>}
      </div>
    </a>
  );
};

export default PartnerSlot;
