const ALLOWED_HOSTS = [
  'youtube.com',
  'youtu.be',
  'hudl.com',
  'tiktok.com',
  'vimeo.com',
  'instagram.com',
  'instagr.am'
];

function hostAllowed(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/\.$/, '');
  return ALLOWED_HOSTS.some((allowed) => host === allowed || host.endsWith(`.${allowed}`));
}

/**
 * Members go live with an external link only.
 * Hudl, YouTube, TikTok, Vimeo, and Instagram are accepted. Direct video files are not.
 */
export function memberStreamUrl(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:') return null;
  if (!hostAllowed(url.hostname)) return null;
  if (/\.(mp4|mov|webm|m3u8|m4v)(\?|$)/i.test(url.pathname)) return null;
  return url.toString();
}
