export interface NetworkLink {
  label: string;
  url: string;
}

export const DEFAULT_NETWORK_LINKS: NetworkLink[] = [
  { label: 'Varsity TV', url: 'https://tv.varsity.com' },
  { label: 'Varsity Universe', url: 'https://www.varsity.com' },
  { label: 'USA Cheer', url: 'https://usacheer.org' },
  { label: 'NFHS', url: 'https://www.nfhs.org' }
];

export function cleanNetworkLinks(value: unknown): NetworkLink[] {
  if (!Array.isArray(value)) return [];
  const links: NetworkLink[] = [];
  for (const item of value) {
    if (!item || typeof item !== 'object') continue;
    const label = String((item as { label?: string }).label || '').trim();
    const raw = String((item as { url?: string }).url || '').trim();
    if (!label || label.length > 40) continue;
    try {
      const url = new URL(raw);
      if (url.protocol !== 'https:') continue;
      links.push({ label, url: url.toString() });
    } catch {
      continue;
    }
    if (links.length >= 8) break;
  }
  return links;
}
