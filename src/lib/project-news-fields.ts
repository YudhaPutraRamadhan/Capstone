export const NEWS_LIMITS = { title: 200, summary: 1200, source: 100, url: 2048, coverAlt: 180 } as const;
export const NEWS_COVER_MAX_BYTES = 4 * 1024 * 1024;
export const NEWS_COVER_ACCEPT = "image/jpeg,image/png,image/webp";

export interface ProjectNewsFields {
  title: string;
  summary: string;
  source: string;
  url: string;
  published: boolean;
}

export interface ProjectNews extends ProjectNewsFields {
  id: number;
  version: number;
  coverUrl: string | null;
  coverAlt: string;
}

export function isProjectNewsUrl(value: string): boolean {
  if (!/^https?:\/\//i.test(value) || /[\s\\]/u.test(value) ||
      [...value].some((char) => char.charCodeAt(0) < 32)) return false;
  try {
    const url = new URL(value);
    return Boolean(url.hostname && !url.username && !url.password);
  } catch {
    return false;
  }
}
