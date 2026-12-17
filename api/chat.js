// Vercel serverless function: POST /api/chat
// Needs GROQ_API_KEY and TAVILY_API_KEY in the Vercel project's environment variables.
import { handleChat } from "../backend/otakuAi.js";

export const config = { maxDuration: 60 };

// The website calls this from the same origin. The Android app (Capacitor)
// runs on https://localhost, so it is allowed too.
const allowedOrigins = new Set([
  "https://otaku254.vercel.app",
  "https://localhost",
  "capacitor://localhost",
  "http://localhost:5173",
]);

export default async function handler(req, res) {
  const origin = req.headers.origin;
  if (origin && allowedOrigins.has(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  }

  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Use POST." });

  const body = typeof req.body === "string" ? safeParse(req.body) : req.body;
  const { status, body: payload } = await handleChat(body?.message);
  return res.status(status).json(payload);
}

function safeParse(text) {
  try { return JSON.parse(text); } catch { return {}; }
}
