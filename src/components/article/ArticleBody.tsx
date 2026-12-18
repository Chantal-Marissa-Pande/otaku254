import { useState, type ReactNode } from "react";
import { askOtakuAI, useLocalState, type PostStats } from "../../lib/interactions";
import { ArticleImage, ArticleTable, InlineText, LiteTrailer, Poll, QuizQuestion, SpoilerBlock, WatchBadges } from "./Widgets";
import { Link } from "react-router-dom";

/*
 * Articles are stored as plain text, with a blank line between blocks.
 * Short lines without closing punctuation (such as "1. Odd Taxi") are headings.
 * A few shortcodes, each on its own line, add interactive pieces:
 *   [image: https://… | caption | creator social link]
 *   [trailer: https://youtu.be/… | title | creator or organiser social link]
 *   [watch: Netflix, Crunchyroll]       [poll: Sub or dub? | Sub | Dub]
 *   [quiz: Question? | *Right | Wrong]  [spoiler] text…   and ||inline spoilers||
 *   [discuss: Tell us your pick]        tables: lines starting with |
 * Posts with three or more numbered headings become a watchlist readers can tick.
 */

const SHORTCODE = /^\[(image|trailer|watch|poll|quiz|discuss)\s*:\s*([\s\S]*?)\]$/i;
const NUMBERED = /^\d{1,2}[.)]\s+\S/;

function isHeading(block: string) {
  if (block.includes("\n") || block.length > 80 || block.startsWith("[")) return false;
  // Numbered list items like "8. Haikyu!!" are headings even with ! or ? at the end.
  if (/^\d{1,2}[.)]\s+\S/.test(block) && block.length <= 60 && !/[.:,;]$/.test(block)) return true;
  return !/[.!?:,;\]]$/.test(block);
}

type Status = "watched" | "want";

function WatchlistToggle({ item, status, onChange }: { item: string; status?: Status; onChange: (status?: Status) => void }) {
  const title = item.replace(/^\d{1,2}[.)]\s+/, "");
  return <div className="mt-3 flex flex-wrap items-center gap-2">
    <button className={`watch-toggle ${status === "watched" ? "active" : ""}`} aria-pressed={status === "watched"} onClick={() => onChange(status === "watched" ? undefined : "watched")}>✓ Watched</button>
    <button className={`watch-toggle ${status === "want" ? "active" : ""}`} aria-pressed={status === "want"} onClick={() => onChange(status === "want" ? undefined : "want")}>＋ Want to watch</button>
    <button className="watch-toggle" onClick={() => askOtakuAI(`Recommend something similar to ${title}, and say where I can watch it in Kenya.`)}>✦ Find similar</button>
  </div>;
}

export default function ArticleBody({ postId, content, stats }: { postId: string; content: string; stats: PostStats }) {
  const blocks = content.split(/\n\s*\n/).map((block) => block.trim()).filter(Boolean);
  const numbered = blocks.filter((block) => isHeading(block) && NUMBERED.test(block));
  const isList = numbered.length >= 3;

  const [lists, setLists] = useLocalState<Record<string, Record<string, Status>>>("otaku-watchlists", {});
  const myList = lists[postId] || {};
  const setStatus = (item: string, status?: Status) => {
    setLists((current) => {
      const next = { ...(current[postId] || {}) };
      if (status) next[item] = status; else delete next[item];
      return { ...current, [postId]: next };
    });
  };
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});

  let pollCount = 0;
  let quizCount = 0;
  const quizzes: { correct: number }[] = [];
  const out: ReactNode[] = [];

  blocks.forEach((block, index) => {
    const code = block.match(SHORTCODE);
    if (code) {
      const [, kind, raw] = code;
      const parts = raw.split("|").map((part) => part.trim()).filter(Boolean);
      switch (kind.toLowerCase()) {
        case "image": if (parts[0]) out.push(<ArticleImage key={index} src={parts[0]} caption={parts[1]} source={parts[2]} />); return;
        case "trailer": if (parts[0]) out.push(<LiteTrailer key={index} url={parts[0]} title={parts[1]} source={parts[2]} />); return;
        case "watch": out.push(<WatchBadges key={index} list={raw} />); return;
        case "poll": if (parts.length >= 3) out.push(<Poll key={index} postId={postId} pollKey={`poll${pollCount++}`} question={parts[0]} options={parts.slice(1)} stats={stats} />); return;
        case "quiz": {
          if (parts.length < 3) return;
          const quizIndex = quizCount++;
          const options = parts.slice(1).map((text) => ({ text: text.replace(/^\*/, "").trim(), correct: text.startsWith("*") }));
          quizzes.push({ correct: options.findIndex((option) => option.correct) });
          out.push(<QuizQuestion key={index} number={quizIndex + 1} question={parts[0]} options={options} answer={quizAnswers[quizIndex]} onAnswer={(choice) => setQuizAnswers((current) => ({ ...current, [quizIndex]: choice }))} />);
          return;
        }
        case "discuss": out.push(<Link key={index} to="/community#weekly" className="article-card flex items-center justify-between gap-4 hover:border-[var(--otaku-accent)]"><span className="font-bold">💬 {raw || "Tell us in the community"}</span><span className="text-[var(--otaku-accent)]">Join the chat →</span></Link>); return;
      }
    }
    if (/^\[spoiler\]/i.test(block)) { out.push(<SpoilerBlock key={index} text={block.replace(/^\[spoiler\]\s*/i, "").replace(/\[\/spoiler\]$/i, "")} />); return; }
    if (block.split("\n").every((line) => line.trim().startsWith("|"))) { out.push(<ArticleTable key={index} lines={block.split("\n")} />); return; }
    if (isHeading(block)) {
      out.push(<h2 key={index} className="mt-10 text-2xl font-extrabold tracking-tight"><InlineText text={block} /></h2>);
      if (isList && NUMBERED.test(block)) out.push(<WatchlistToggle key={`${index}-toggle`} item={block} status={myList[block]} onChange={(status) => setStatus(block, status)} />);
      return;
    }
    out.push(<p key={index} className="mt-5 whitespace-pre-line"><InlineText text={block} /></p>);
  });

  const answered = Object.keys(quizAnswers).length;
  const score = quizzes.filter((quiz, index) => quizAnswers[index] === quiz.correct).length;
  const watched = numbered.filter((item) => myList[item] === "watched").length;
  const wanted = numbered.filter((item) => myList[item] === "want").length;

  return <>
    {out}
    {quizzes.length > 1 && answered === quizzes.length && <section className="article-card text-center" role="status">
      <p className="article-kicker">Your score</p>
      <p className="mt-2 text-4xl font-black">{score}/{quizzes.length}</p>
      <p className="mt-2 text-[var(--otaku-muted)]">{score === quizzes.length ? "Certified otaku. Respect 🫡" : score >= quizzes.length / 2 ? "Not bad! Share it and see if your friends beat you." : "Eish! Time for a rewatch 😅"}</p>
      <a className="secondary-button mt-4" href={`https://wa.me/?text=${encodeURIComponent(`I scored ${score}/${quizzes.length} on this Otaku254 quiz. Can you beat me? ${window.location.href}`)}`} target="_blank" rel="noreferrer">Challenge friends on WhatsApp</a>
    </section>}
    {isList && <section className="article-card" role="status">
      <p className="article-kicker">Your watchlist</p>
      <p className="mt-2 text-2xl font-black">You&apos;ve seen {watched}/{numbered.length}</p>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-[var(--otaku-bg)]"><div className="h-full bg-[image:var(--otaku-gradient)] transition-[width]" style={{ width: `${(watched / numbered.length) * 100}%` }} /></div>
      <p className="mt-3 text-sm text-[var(--otaku-muted)]">{wanted > 0 ? `${wanted} saved to watch next. ` : ""}Tick shows as you go. Your list stays on this device.</p>
    </section>}
  </>;
}
