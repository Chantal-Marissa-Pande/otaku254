/* Recognise creators' and organisers' social links, for video and image credits. */

const SOCIAL_SITES: [RegExp, string][] = [
  [/(^|\.)instagram\.com$/, "Instagram"], [/(^|\.)tiktok\.com$/, "TikTok"], [/(^|\.)(youtube\.com|youtu\.be)$/, "YouTube"],
  [/(^|\.)(x\.com|twitter\.com)$/, "X"], [/(^|\.)facebook\.com$/, "Facebook"], [/(^|\.)threads\.(net|com)$/, "Threads"],
  [/(^|\.)twitch\.tv$/, "Twitch"], [/(^|\.)weverse\.io$/, "Weverse"],
];

/** "Instagram · @otamatsuri_ke" from a profile or post link; null if it isn't a usable https link. */
export function describeSocial(url: string) {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") return null;
    const host = parsed.hostname.replace(/^www\.|^m\./, "");
    const site = SOCIAL_SITES.find(([pattern]) => pattern.test(host))?.[1] || host;
    const first = parsed.pathname.split("/").filter(Boolean)[0] || "";
    const generic = /^(watch|p|reel|reels|video|shorts|channel|c|user|status|posts|share|embed)$/i.test(first);
    const handle = first && !generic ? (first.startsWith("@") ? first : `@${first}`) : "";
    return { site, handle };
  } catch { return null; }
}

export function isValidCreditLink(url: string) { return Boolean(describeSocial(url.trim())); }
