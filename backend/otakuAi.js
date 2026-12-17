// Shared Otaku AI logic. Used by the Vercel serverless function (api/chat.js)
// and by the local Express server (backend/server.js).
// Only plain fetch is used so the Vercel function needs no extra dependencies.

export const model = "openai/gpt-oss-120b";
export const backendRevision = "tavily-rag-v3";

const systemPrompt = `You are Otaku AI for Otaku254, a Kenyan anime, manga and K-pop community based in Nairobi. Answer only from the supplied web evidence. Check Kenyan context before assuming an unfamiliar name is Japanese media. Prefer official, primary, or reputable industry sources. Never invent or silently correct facts. Cite factual claims with markdown links to the supplied URLs. If the evidence is insufficient or conflicting, say so and ask a short clarifying question. When an Otaku254 article is in the evidence and relevant, mention it and link to it. Keep answers concise and friendly.`;

const casualPattern = /^(hi|hello|hey|yo|sasa|niaje|thanks|thank you|asante|good (morning|afternoon|evening))[.!\s]*$/i;

export class ChatError extends Error {
  constructor(message, status, service) {
    super(message);
    this.status = status;
    this.service = service;
  }
}

function buildSearchQuery(message) {
  const query = message.trim();
  const isBroadRequest = /\b(top|best|popular|recommend|recommendations?|suggest|suggestions?)\b/i.test(query) && query.split(/\s+/).length <= 8;
  if (!isBroadRequest) return query;

  const year = new Date().getFullYear();
  let criteria = "recent popularity reputable coverage audience relevance";
  if (/k[- ]?pop/i.test(query)) criteria = "global charts album sales touring impact";
  if (/anime/i.test(query)) criteria = "audience reception popularity legal streaming availability";
  if (/manga/i.test(query)) criteria = "sales critical reception reader popularity";
  return `${query} top 5 ${year} ${criteria}`;
}

async function searchWeb(query) {
  const response = await fetch("https://api.tavily.com/search", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.TAVILY_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query, search_depth: "basic", max_results: 3, include_answer: false, include_raw_content: false, exclude_domains: ["fandom.com"] }),
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) throw new ChatError(`Tavily search failed with status ${response.status}`, response.status, "Tavily");

  const data = await response.json();
  return Array.isArray(data.results)
    ? data.results.slice(0, 3).map((result) => ({
        title: String(result.title || "Untitled source"),
        url: String(result.url || ""),
        content: String(result.content || "").slice(0, 1400),
      })).filter((result) => result.url && result.content)
    : [];
}

async function complete(messages) {
  const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model, temperature: 0.1, max_completion_tokens: 1200, messages }),
    signal: AbortSignal.timeout(30000),
  });

  if (!response.ok) throw new ChatError(`Groq request failed with status ${response.status}`, response.status, "Groq");
  const data = await response.json();
  return data.choices?.[0]?.message?.content || "";
}

// Otaku254's own articles, read from Firestore's public REST API and cached for 10 minutes.
const SITE_URL = "https://otaku254.vercel.app";
const firebaseProjectId = process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || "otaku254";
let articleCache = { at: 0, articles: [] };

async function loadSiteArticles() {
  if (Date.now() - articleCache.at < 10 * 60 * 1000) return articleCache.articles;
  const fields = ["title", "description", "content", "tags", "category", "status"].map((field) => `mask.fieldPaths=${field}`).join("&");
  const response = await fetch(`https://firestore.googleapis.com/v1/projects/${firebaseProjectId}/databases/(default)/documents/posts?pageSize=300&${fields}`, { signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw new Error(`Firestore returned ${response.status}`);
  const data = await response.json();
  const text = (field) => field?.stringValue ?? "";
  const articles = (data.documents ?? [])
    .map((doc) => ({
      id: doc.name.split("/").pop(),
      title: text(doc.fields?.title),
      description: text(doc.fields?.description),
      content: text(doc.fields?.content),
      category: text(doc.fields?.category),
      status: text(doc.fields?.status),
      tags: (doc.fields?.tags?.arrayValue?.values ?? []).map(text),
    }))
    .filter((article) => article.title && article.status !== "draft");
  articleCache = { at: Date.now(), articles };
  return articles;
}

const stopWords = new Set(["the", "a", "an", "and", "or", "of", "to", "in", "on", "for", "is", "are", "what", "which", "who", "how", "best", "top", "me", "my", "i", "you", "can", "some", "about", "with", "should", "do", "does", "give", "tell", "recommend"]);

async function searchSiteArticles(query) {
  try {
    const words = query.toLowerCase().match(/[a-z0-9-]+/g)?.filter((word) => word.length > 2 && !stopWords.has(word)) ?? [];
    if (!words.length) return [];
    const articles = await loadSiteArticles();
    return articles
      .map((article) => {
        const heading = `${article.title} ${article.tags.join(" ")} ${article.category}`.toLowerCase();
        const body = `${article.description} ${article.content}`.toLowerCase();
        const score = words.reduce((total, word) => total + (heading.includes(word) ? 3 : 0) + (body.includes(word) ? 1 : 0), 0);
        return { article, score };
      })
      .filter(({ score }) => score >= Math.max(4, Math.min(words.length * 2, 8)))
      .sort((a, b) => b.score - a.score)
      .slice(0, 2)
      .map(({ article }) => ({
        title: `Otaku254: ${article.title}`,
        url: `${SITE_URL}/post/${article.id}`,
        sitePath: `/post/${article.id}`,
        content: `${article.description}\n${article.content}`.slice(0, 1400),
      }));
  } catch (error) {
    console.warn("Otaku254 article search failed", error?.message);
    return [];
  }
}

function formatEvidence(results) {
  return results.map((result, index) => `[${index + 1}] ${result.title}\nURL: ${result.url}\nEvidence: ${result.content}`).join("\n\n");
}

/**
 * Answer one chat message.
 * Returns { status, body } so each host can send it in its own way.
 */
export async function handleChat(message) {
  if (typeof message !== "string" || !message.trim()) return { status: 400, body: { error: "A message is required." } };
  if (message.length > 1000) return { status: 400, body: { error: "Please keep your message under 1000 characters." } };
  if (!process.env.GROQ_API_KEY || !process.env.TAVILY_API_KEY) return { status: 503, body: { error: "Otaku AI is not configured yet." } };

  try {
    const query = message.trim();
    const isCasualMessage = casualPattern.test(query);
    let sources = [];

    if (!isCasualMessage) {
      const [siteArticles, webResults] = await Promise.all([searchSiteArticles(query), searchWeb(buildSearchQuery(query))]);
      sources = [...siteArticles, ...webResults];
      if (sources.length === 0) {
        return { status: 200, body: { reply: "I couldn't find reliable sources for that, so I don't want to guess. Could you add a little more context?", model, searched: true, sources: [] } };
      }
    }

    const userPrompt = isCasualMessage
      ? query
      : `Question: ${query}\n\nWeb evidence:\n${formatEvidence(sources)}\n\nAnswer using only this evidence. For a broad ranking or recommendation, give no more than 5 results and mention the criteria. End with a short Sources section containing markdown links.`;

    const reply = await complete([{ role: "system", content: systemPrompt }, { role: "user", content: userPrompt }]);

    return {
      status: 200,
      body: {
        reply: reply || "I couldn't produce a verified answer.",
        model,
        searched: !isCasualMessage,
        // Otaku254 articles get a site path so the chat opens them on the same site.
        sources: sources.map(({ title, url, sitePath }) => ({ title, url: sitePath || url })),
      },
    };
  } catch (error) {
    const upstreamStatus = Number(error?.status) || 500;
    const service = error?.service || "Groq";
    console.error(`${service} request failed`, { status: upstreamStatus, message: error?.message, model });
    if (error?.name === "TimeoutError") return { status: 504, body: { error: "Otaku AI took too long to answer. Please try again." } };
    if (upstreamStatus === 401 || upstreamStatus === 403) return { status: 503, body: { error: "Otaku AI is temporarily unavailable." } };
    if (upstreamStatus === 429) return { status: 503, body: { error: "Otaku AI is very busy right now. Please try again in a minute." } };
    return { status: 502, body: { error: "Otaku AI could not answer right now." } };
  }
}
