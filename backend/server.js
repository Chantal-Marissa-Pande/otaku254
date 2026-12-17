// Local development server for Otaku AI.
// In production the same logic runs as a Vercel function (api/chat.js).
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { handleChat, model, backendRevision } from "./otakuAi.js";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

app.get("/", (req, res) => res.send("Otaku AI backend is running!"));
app.get("/health", (req, res) => res.json({ status: "ok", model, search: "tavily", revision: backendRevision }));

const chatRoute = async (req, res) => {
  const { status, body } = await handleChat(req.body?.message);
  res.status(status).json(body);
};
app.post("/chat", chatRoute);
app.post("/api/chat", chatRoute);

const port = Number(process.env.PORT) || 5000;
app.listen(port, () => console.log(`Server running on port ${port}`));
