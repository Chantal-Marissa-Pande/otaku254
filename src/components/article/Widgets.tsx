import { Fragment, useState, type ReactNode } from "react";
import { describeSocial } from "../../lib/social";
import { bumpStat, useLocalState, type PostStats } from "../../lib/interactions";

/* ---------- Inline text: **bold**, [links](https://…) and ||spoilers|| ---------- */

export function InlineText({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*|\|\|[^|]+\|\||\[[^\]]+\]\((?:https?:\/\/|\/)[^)\s]+\))/g).filter(Boolean);
  return <>{parts.map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**")) return <strong key={index}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("||") && part.endsWith("||")) return <Spoiler key={index}>{part.slice(2, -2)}</Spoiler>;
    const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (link) {
      const external = /^https?:/.test(link[2]);
      return <a key={index} href={link[2]} className="font-semibold text-[var(--otaku-accent)] underline" {...(external ? { target: "_blank", rel: "noreferrer" } : {})}>{link[1]}</a>;
    }
    return <Fragment key={index}>{part}</Fragment>;
  })}</>;
}

/* ---------- Spoilers: blurred until tapped ---------- */

export function Spoiler({ children }: { children: ReactNode }) {
  const [revealed, setRevealed] = useState(false);
  return <span
    role={revealed ? undefined : "button"} tabIndex={revealed ? undefined : 0}
    aria-label={revealed ? undefined : "Spoiler, tap to reveal"}
    className={`spoiler ${revealed ? "revealed" : ""}`}
    onClick={() => setRevealed(true)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") setRevealed(true); }}
  >{children}</span>;
}

export function SpoilerBlock({ text }: { text: string }) {
  const [revealed, setRevealed] = useState(false);
  return <div className="spoiler-block">
    {!revealed && <button className="spoiler-label" onClick={() => setRevealed(true)}>⚠️ Spoiler: tap to reveal</button>}
    <p className={`spoiler whitespace-pre-line ${revealed ? "revealed" : ""}`} aria-hidden={!revealed}><InlineText text={text} /></p>
  </div>;
}

/* ---------- Credits: the creator's or organiser's social account ---------- */

export function SourceCredit({ url, label = "Credit" }: { url?: string; label?: string }) {
  const social = url ? describeSocial(url.trim()) : null;
  if (!url || !social) return null;
  return <a href={url.trim()} target="_blank" rel="noreferrer nofollow" className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-[var(--otaku-border)] px-3 py-1 text-xs font-bold text-[var(--otaku-accent)] hover:border-[var(--otaku-accent)]">
    🎥 {label}: {social.handle ? `${social.handle} on ${social.site}` : social.site} ↗
  </a>;
}

/* ---------- Images with captions ---------- */

export function ArticleImage({ src, caption, source }: { src: string; caption?: string; source?: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return <figure className="mt-8">
    <img src={src} alt={caption || ""} loading="lazy" onError={() => setFailed(true)} className="max-h-[32rem] w-full rounded-2xl object-cover" />
    {(caption || source) && <figcaption className="mt-2 text-center text-sm text-[var(--otaku-muted)]">{caption}{source && <><br /><SourceCredit url={source} /></>}</figcaption>}
  </figure>;
}

/* ---------- Trailers: a thumbnail first, the video only loads on tap ---------- */

function youTubeId(url: string) {
  const match = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/))([\w-]{11})/);
  return match?.[1] ?? (/^[\w-]{11}$/.test(url) ? url : null);
}

export function LiteTrailer({ url, title, source }: { url: string; title?: string; source?: string }) {
  const [playing, setPlaying] = useState(false);
  const id = youTubeId(url);
  if (!id) return null;
  return <figure className="mt-8">
    {playing
      ? <iframe className="lite-trailer" src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`} title={title || "Trailer"} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen />
      : <button className="lite-trailer" onClick={() => setPlaying(true)} aria-label={`Play ${title || "trailer"}`}>
          <img src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`} alt="" loading="lazy" />
          <span className="play" aria-hidden="true">▶</span>
          <span className="note">Tap to play · uses data</span>
        </button>}
    {(title || source) && <figcaption className="mt-2 text-center text-sm text-[var(--otaku-muted)]">{title}{source && <><br /><SourceCredit url={source} /></>}</figcaption>}
  </figure>;
}

/* ---------- "Where to watch" badges ---------- */

const platforms: Record<string, { color: string; url?: string }> = {
  netflix: { color: "#e50914", url: "https://www.netflix.com/" },
  crunchyroll: { color: "#f47521", url: "https://www.crunchyroll.com/" },
  "prime video": { color: "#00a8e1", url: "https://www.primevideo.com/" },
  "disney+": { color: "#113ccf", url: "https://www.disneyplus.com/" },
  showmax: { color: "#e6007e", url: "https://www.showmax.com/" },
  "youtube": { color: "#ff0000", url: "https://www.youtube.com/" },
  "muse asia": { color: "#1e40af", url: "https://www.youtube.com/@MuseAsia" },
  "ani-one asia": { color: "#0ea5e9", url: "https://www.youtube.com/@AniOneAsia" },
  hidive: { color: "#00aeef", url: "https://www.hidive.com/" },
  viu: { color: "#f5b400", url: "https://www.viu.com/" },
  weverse: { color: "#11cfb5", url: "https://weverse.io/" },
  webtoon: { color: "#00d564", url: "https://www.webtoons.com/" },
  "manga plus": { color: "#e4002b", url: "https://mangaplus.shueisha.co.jp/" },
};

/** "Netflix, Crunchyroll" or "Netflix=https://…" for a specific link. */
export function WatchBadges({ list }: { list: string }) {
  const items = list.split(",").map((item) => item.trim()).filter(Boolean).map((item) => {
    const [name, link] = item.split("=").map((part) => part.trim());
    const known = platforms[name.toLowerCase()];
    return { name, url: link || known?.url, color: known?.color || "#7c22d4" };
  });
  return <div className="mt-4 flex flex-wrap items-center gap-2">
    <span className="text-sm font-bold text-[var(--otaku-muted)]">📺 Where to watch:</span>
    {items.map((item) => item.url
      ? <a key={item.name} href={item.url} target="_blank" rel="noreferrer" className="watch-badge" style={{ background: item.color }}>{item.name} ↗</a>
      : <span key={item.name} className="watch-badge" style={{ background: item.color }}>{item.name}</span>)}
  </div>;
}

/* ---------- Tables: lines that start with | ---------- */

export function ArticleTable({ lines }: { lines: string[] }) {
  const rows = lines.filter((line) => !/^\|?[\s:|-]+\|?$/.test(line))
    .map((line) => line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((cell) => cell.trim()));
  const [head, ...body] = rows;
  if (!head) return null;
  return <div className="article-table"><table>
    <thead><tr>{head.map((cell, index) => <th key={index}><InlineText text={cell} /></th>)}</tr></thead>
    <tbody>{body.map((row, rowIndex) => <tr key={rowIndex}>{row.map((cell, index) => <td key={index}><InlineText text={cell} /></td>)}</tr>)}</tbody>
  </table></div>;
}

/* ---------- Polls: vote once, then see how everyone voted ---------- */

export function Poll({ postId, pollKey, question, options, stats }: { postId: string; pollKey: string; question: string; options: string[]; stats: PostStats }) {
  const [votes, setVotes] = useLocalState<Record<string, number>>("otaku-polls", {});
  const storageKey = `${postId}:${pollKey}`;
  const myVote = votes[storageKey];
  const hasVoted = myVote !== undefined;
  const counts = options.map((_, index) => {
    const stored = stats[`${pollKey}_${index}`] || 0;
    // Until the server count catches up (or if the write was refused), count our own vote.
    return index === myVote ? Math.max(stored, 1) : stored;
  });
  const total = counts.reduce((sum, count) => sum + count, 0);

  const vote = (index: number) => {
    if (hasVoted) return;
    setVotes({ ...votes, [storageKey]: index });
    bumpStat(postId, `${pollKey}_${index}`, 1);
  };

  return <section className="article-card" aria-label="Poll">
    <p className="article-kicker">📊 Quick poll</p>
    <h3 className="mt-1">{question}</h3>
    <div className="mt-4 space-y-2">
      {options.map((option, index) => {
        if (!hasVoted) return <button key={option} className="choice-button" onClick={() => vote(index)}>{option}</button>;
        const percent = total ? Math.round((counts[index] / total) * 100) : 0;
        return <div key={option} className={`poll-bar ${index === myVote ? "mine" : ""}`}>
          <div className="poll-bar-fill" style={{ width: `${percent}%` }} />
          <span><span>{option}{index === myVote && " ✓"}</span><span>{percent}%</span></span>
        </div>;
      })}
    </div>
    <p className="mt-3 text-sm text-[var(--otaku-muted)]">{hasVoted ? `${total} vote${total === 1 ? "" : "s"} so far` : "Tap an answer to see how other fans voted."}</p>
  </section>;
}

/* ---------- Quiz questions: the right answer starts with * ---------- */

export function QuizQuestion({ number, question, options, answer, onAnswer }: { number: number; question: string; options: { text: string; correct: boolean }[]; answer?: number; onAnswer: (index: number) => void }) {
  const answered = answer !== undefined;
  return <section className="article-card" aria-label={`Quiz question ${number}`}>
    <p className="article-kicker">🧠 Question {number}</p>
    <h3 className="mt-1"><InlineText text={question} /></h3>
    <div className="mt-4 space-y-2">
      {options.map((option, index) => {
        const state = !answered ? "" : option.correct ? "correct" : index === answer ? "wrong" : "";
        return <button key={option.text} disabled={answered} className={`choice-button ${state}`} onClick={() => onAnswer(index)}>
          <span>{option.text}</span>{state === "correct" ? "✅" : state === "wrong" ? "❌" : null}
        </button>;
      })}
    </div>
  </section>;
}

/* ---------- Emoji reactions ---------- */

const REACTIONS = [["fire", "🔥", "Fire"], ["love", "😍", "Love it"], ["cry", "😭", "Crying"], ["dead", "💀", "Dead"], ["mind", "🤯", "Mind blown"]] as const;

export function Reactions({ postId, stats }: { postId: string; stats: PostStats }) {
  const [mine, setMine] = useLocalState<Record<string, string[]>>("otaku-reactions", {});
  const picked = mine[postId] || [];
  const toggle = (key: string) => {
    const has = picked.includes(key);
    setMine({ ...mine, [postId]: has ? picked.filter((item) => item !== key) : [...picked, key] });
    bumpStat(postId, `r_${key}`, has ? -1 : 1);
  };
  return <div className="mt-10">
    <p className="mb-3 text-sm font-semibold text-[var(--otaku-muted)]">How did this one hit?</p>
    <div className="flex flex-wrap gap-2">
      {REACTIONS.map(([key, emoji, label]) => {
        const active = picked.includes(key);
        const stored = stats[`r_${key}`] || 0;
        const count = active ? Math.max(stored, 1) : stored;
        return <button key={key} className={`reaction-button ${active ? "active" : ""}`} onClick={() => toggle(key)} aria-pressed={active} aria-label={`${label}: ${count}`}>
          <span aria-hidden="true">{emoji}</span>{count > 0 && <small>{count}</small>}
        </button>;
      })}
    </div>
  </div>;
}
