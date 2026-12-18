import { useMemo, useState } from "react";
import type { Post } from "../../types/post";
import { isLive } from "../../lib/schedule";
import { weeklyThread } from "../../lib/weekly";

const SITE = "https://otaku254.vercel.app";

/** Builds a WhatsApp-ready "this week on Otaku254" message to copy or send. */
export default function AdminDigest({ posts }: { posts: Post[] }) {
  const [copied, setCopied] = useState(false);
  // Fixed when the admin page opens, so the digest doesn't change while being read.
  const [openedAt] = useState(() => Date.now());
  const text = useMemo(() => {
    const weekAgo = openedAt - 7 * 24 * 60 * 60 * 1000;
    const fresh = posts.filter((post) => isLive(post, openedAt) && Number(post.createdAt || 0) >= weekAgo).slice(0, 8);
    const picks = fresh.length ? fresh : posts.filter((post) => isLive(post, openedAt)).slice(0, 5);
    const thread = weeklyThread();
    return [
      `✨ *This week on Otaku254* ✨`,
      "",
      ...picks.map((post) => `• *${post.title}*\n${SITE}/post/${post.id}`),
      "",
      `${thread.emoji} *Thread of the week:* ${thread.title}`,
      `${thread.prompt}`,
      `${SITE}/community#weekly`,
      "",
      "Share with a fellow otaku 🙌",
    ].join("\n");
  }, [posts, openedAt]);

  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* clipboard blocked */ }
  };

  return <section className="mt-12" aria-labelledby="digest-heading">
    <h2 id="digest-heading" className="text-xl font-extrabold">Weekly digest</h2>
    <p className="mb-4 mt-1 text-sm text-[var(--otaku-muted)]">This week's new posts and the thread of the week, ready to paste into your WhatsApp channel, groups or status.</p>
    <textarea readOnly value={text} rows={12} className="form-field font-mono text-xs" aria-label="Digest text" />
    <div className="mt-3 flex flex-wrap gap-3">
      <button onClick={copy} className="primary-action">{copied ? "Copied ✓" : "Copy text"}</button>
      <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer" className="secondary-button">Open in WhatsApp</a>
    </div>
  </section>;
}
