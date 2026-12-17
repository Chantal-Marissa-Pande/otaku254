// Shared Otaku AI logic. Used by the Vercel serverless function (api/chat.js)
// and by the local Express server (backend/server.js).
// Only plain fetch is used so the Vercel function needs no extra dependencies.

export const model = "openai/gpt-oss-120b";
export const backendRevision = "tavily-rag-v2";

const systemPrompt = `You are Otaku AI for Otaku254, a Kenyan anime, manga and K-pop community based in Nairobi. Answer only from the supplied web evidence. Check Kenyan context before assuming an unfamiliar name is Japanese media. Prefer official, primary, or reputable industry sources. Never invent or silently correct facts. Cite factual claims with markdown links to the supplied URLs. If the evidence is insufficient or conflicting, say so and ask a short clarifying question. Keep answers concise and friendly.`;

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
      sources = await searchWeb(buildSearchQuery(query));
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
        sources: sources.map(({ title, url }) => ({ title, url })),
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
