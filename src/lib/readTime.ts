/** Estimated reading time from the article text (about 200 words a minute). */
export function readTimeFor(content?: string, fallback?: string) {
  const words = content?.trim().split(/\s+/).filter(Boolean).length ?? 0;
  if (!words) return fallback;
  return `${Math.max(1, Math.round(words / 200))} min read`;
}
