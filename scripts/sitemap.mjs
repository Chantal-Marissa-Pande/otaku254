// Writes dist/sitemap.xml after the build: the main pages plus every published article.
// Articles are read from Firestore's public REST API; if that fails, only the main pages are listed.
import { existsSync, writeFileSync } from "node:fs";

if (existsSync(".env")) process.loadEnvFile(".env");

const site = "https://otaku254.vercel.app";
const projectId = process.env.VITE_FIREBASE_PROJECT_ID;
const pages = ["/", "/anime", "/manga", "/kpop", "/merch", "/events", "/community", "/about"];
const urls = pages.map((path) => ({ loc: `${site}${path}` }));

if (projectId) {
  try {
    let pageToken = "";
    do {
      const query = new URLSearchParams({ pageSize: "300" });
      query.append("mask.fieldPaths", "createdAt");
      query.append("mask.fieldPaths", "status");
      query.append("mask.fieldPaths", "publishAt");
      if (pageToken) query.set("pageToken", pageToken);
      const response = await fetch(`https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/posts?${query}`, { signal: AbortSignal.timeout(15000) });
      if (!response.ok) throw new Error(`Firestore returned ${response.status}`);
      const data = await response.json();
      for (const doc of data.documents ?? []) {
        if (doc.fields?.status?.stringValue === "draft") continue;
        const publishAt = Number(doc.fields?.publishAt?.integerValue ?? doc.fields?.publishAt?.doubleValue ?? 0);
        if (publishAt > Date.now()) continue;
        const id = doc.name.split("/").pop();
        const created = Number(doc.fields?.createdAt?.integerValue ?? doc.fields?.createdAt?.doubleValue);
        urls.push({ loc: `${site}/post/${id}`, lastmod: created ? new Date(created).toISOString().slice(0, 10) : undefined });
      }
      pageToken = data.nextPageToken ?? "";
    } while (pageToken);
  } catch (error) {
    console.warn(`sitemap: could not list articles (${error.message}); writing main pages only.`);
  }
}

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(({ loc, lastmod }) => `  <url><loc>${loc}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ""}</url>`).join("\n")}
</urlset>
`;
writeFileSync("dist/sitemap.xml", xml);
console.log(`sitemap: wrote ${urls.length} URLs to dist/sitemap.xml`);
