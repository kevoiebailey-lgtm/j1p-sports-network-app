export type ShareResult = 'shared' | 'copied' | 'dismissed' | 'failed';

export interface ShareLinkOptions {
  title: string;
  url: string;
  text?: string;
}

/**
 * Opens the device share sheet when the browser supports it.
 * Copies the link when the sheet is unavailable.
 */
export async function shareLink(options: ShareLinkOptions): Promise<ShareResult> {
  const { title, url, text } = options;
  if (!url) return 'failed';

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ title, text: text || title, url });
      return 'shared';
    } catch (error) {
      const name = error instanceof DOMException ? error.name : '';
      if (name === 'AbortError') return 'dismissed';
    }
  }

  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url);
      return 'copied';
    }
  } catch {
    return 'failed';
  }

  return 'failed';
}

export function watchPageUrl(videoId: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://app.just1play.com';
  return `${origin}/watch?video=${encodeURIComponent(videoId)}`;
}
