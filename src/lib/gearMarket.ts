export const GEAR_BOOTH_PRICE = 25;
export const GEAR_LISTING_PRICE = 5;
export const GEAR_TERM_DAYS = 30;
export const STREAM_PLATFORM_FEE_PERCENT = 15;

export const GEAR_CATEGORIES = ['Uniform', 'Equipment', 'Sneakers', 'Custom'] as const;
export type GearCategory = (typeof GEAR_CATEGORIES)[number];

export interface GearListing {
  id: string;
  title: string;
  category: GearCategory;
  price: number;
  imageUrl: string;
  videoUrl: string;
  feePlan: 'booth' | 'listing';
  paidUntil: string;
}

export function ticketSplit(amount: number, percent = STREAM_PLATFORM_FEE_PERCENT) {
  const platformFee = Math.round(amount * (percent / 100) * 100) / 100;
  const creatorPayout = Math.max(0, Math.round((amount - platformFee) * 100) / 100);
  return { platformFee, creatorPayout, percent };
}

export function termEnd(from = new Date(), days = GEAR_TERM_DAYS): string {
  return new Date(from.getTime() + days * 86400000).toISOString();
}

export function isCurrent(iso: string | undefined, now = new Date()): boolean {
  return Boolean(iso) && (iso as string) > now.toISOString();
}

/** A booth covers every listing. A per-listing fee covers that row only. */
export function listingIsLive(boothUntil: string | undefined, listing: GearListing, now = new Date()): boolean {
  if (isCurrent(boothUntil, now)) return true;
  return listing.feePlan === 'listing' && isCurrent(listing.paidUntil, now);
}
