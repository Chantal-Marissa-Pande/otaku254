// Vercel serverless function: link previews for articles.
// WhatsApp, Facebook, X, Telegram and search crawlers don't run the site's JavaScript,
// so on their own they'd only see the general Otaku254 title and description.
// vercel.json sends those crawlers' requests for /post/:id here; we return the normal
// page with that article's title, description and thumbnail filled in.
// People's browsers never come here: they get the regular app.

const SITE = "https://otaku254.vercel.app";
const PROJECT = process.env.VITE_FIREBASE_PROJECT_ID || "otaku254";

const escapeHtml = (value = "") => String(value)
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

let cachedShell = null;

async function pageShell() {
  if (cachedShell) return cachedShell;
  // Always the public site (never the request's Host header, which callers control).
  const response = await fetch(`${SITE}/index.html`, { signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw new Error(`index.html returned ${response.status}`);
  cachedShell = await response.text();
  return cachedShell;
}

async function loadPost(id) {
  const url = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents/posts/${encodeURIComponent(id)}`;
  const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
  if (!response.ok) return null;
  const fields = (await response.json()).fields || {};
  const text = (name) => fields[name]?.stringValue || "";
  if (text("status") === "draft") return null;
  const publishAt = Number(fields.publishAt?.integerValue ?? fields.publishAt?.doubleValue ?? 0);
  if (publishAt > Date.now()) return null;
  return { title: text("title"), description: text("description"), image: text("image"), category: text("category") };
}

function setTag(html, pattern, replacement) {
  return pattern.test(html) ? html.replace(pattern, replacement) : html.replace("</head>", `    ${replacement}\n  </head>`);
}

export default async function handler(req, res) {
  const id = String(req.query.id || "");
  let html;
  try {
    html = await pageShell();
  } catch {
    // Couldn't read the built page: a bare page is still enough for a link preview.
    html = `<!doctype html><html lang="en"><head><meta charset="UTF-8" /><title>Otaku254</title></head><body></body></html>`;
  }

  const post = /^[\w-]{1,100}$/.test(id) ? await loadPost(id).catch(() => null) : null;
  if (post?.title) {
    const title = escapeHtml(`${post.title} | Otaku254`);
    const description = escapeHtml(post.description || `${post.category} on Otaku254, Kenya's home for anime, manga and K-pop.`);
    const url = `${SITE}/post/${encodeURIComponent(id)}`;
    const image = post.image && /^https:\/\//.test(post.image) ? escapeHtml(post.image) : "";
    html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${title}</title>`);
    html = setTag(html, /<meta name="description"[^>]*>/, `<meta name="description" content="${description}" />`);
    html = setTag(html, /<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${url}" />`);
    html = setTag(html, /<meta property="og:type"[^>]*>/, `<meta property="og:type" content="article" />`);
    html = setTag(html, /<meta property="og:title"[^>]*>/, `<meta property="og:title" content="${title}" />`);
    html = setTag(html, /<meta property="og:description"[^>]*>/, `<meta property="og:description" content="${description}" />`);
    html = setTag(html, /<meta property="og:url"[^>]*>/, `<meta property="og:url" content="${url}" />`);
    html = setTag(html, /<meta name="twitter:title"[^>]*>/, `<meta name="twitter:title" content="${title}" />`);
    html = setTag(html, /<meta name="twitter:description"[^>]*>/, `<meta name="twitter:description" content="${description}" />`);
    if (image) {
      html = setTag(html, /<meta property="og:image"[^>]*>/, `<meta property="og:image" content="${image}" />`);
      html = setTag(html, /<meta name="twitter:card"[^>]*>/, `<meta name="twitter:card" content="summary_large_image" />`);
      html = setTag(html, /<meta name="twitter:image"[^>]*>/, `<meta name="twitter:image" content="${image}" />`);
    }
  }

  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "public, s-maxage=600, stale-while-revalidate=86400");
  res.status(200).send(html);
}
