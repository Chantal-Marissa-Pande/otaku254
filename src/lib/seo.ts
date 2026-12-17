import { useEffect } from "react";

const SITE = "https://otaku254.vercel.app";
const DEFAULT_TITLE = "Otaku254 | Anime, Manga & K-pop from Kenya";
const DEFAULT_DESCRIPTION = "Otaku254 is Kenya's home for anime, manga and K-pop: watch guides, recommendations, fandom culture, community and Otaku AI, made in Nairobi.";

function setMeta(selector: string, attribute: "name" | "property", key: string, value: string) {
  let tag = document.head.querySelector<HTMLMetaElement>(selector);
  if (!tag) {
    tag = document.createElement("meta");
    tag.setAttribute(attribute, key);
    document.head.appendChild(tag);
  }
  tag.content = value;
}

interface PageMeta {
  title?: string;
  description?: string;
  path?: string;
  image?: string;
  type?: "website" | "article";
}

/** Sets the page title, description, canonical URL and social tags for the current page. */
export function usePageMeta({ title, description, path, image, type = "website" }: PageMeta) {
  useEffect(() => {
    const fullTitle = title ? `${title} | Otaku254` : DEFAULT_TITLE;
    const text = (description || DEFAULT_DESCRIPTION).slice(0, 160);
    const url = `${SITE}${path ?? window.location.pathname}`;

    document.title = fullTitle;
    setMeta('meta[name="description"]', "name", "description", text);
    setMeta('meta[property="og:title"]', "property", "og:title", fullTitle);
    setMeta('meta[property="og:description"]', "property", "og:description", text);
    setMeta('meta[property="og:url"]', "property", "og:url", url);
    setMeta('meta[property="og:type"]', "property", "og:type", type);
    setMeta('meta[name="twitter:title"]', "name", "twitter:title", fullTitle);
    setMeta('meta[name="twitter:description"]', "name", "twitter:description", text);
    if (image) {
      setMeta('meta[property="og:image"]', "property", "og:image", image);
      setMeta('meta[name="twitter:card"]', "name", "twitter:card", "summary_large_image");
    }

    const canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (canonical) canonical.href = url;
  }, [title, description, path, image, type]);
}
