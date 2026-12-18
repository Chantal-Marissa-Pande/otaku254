import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { doc, getDoc } from "firebase/firestore";
import { db } from "../firebase";
import type { Post } from "../types/post";
import BlogCard from "../components/BlogCard";
import ArticleBody from "../components/article/ArticleBody";
import PostComments from "../components/article/PostComments";
import { Reactions } from "../components/article/Widgets";
import { askOtakuAI, bumpStat, useLocalState, usePostStats } from "../lib/interactions";
import { usePosts } from "../hooks/usePosts";
import { usePageMeta } from "../lib/seo";
import { readTimeFor } from "../lib/readTime";
import { formatDate, todayIso } from "../lib/dates";
import { describeSocial } from "../lib/social";
import { setGoingOnProfile } from "../lib/profiles";
import { isScheduled } from "../lib/schedule";

const categoryPaths: Record<string, string> = { Anime: "/anime", Manga: "/manga", "K-pop": "/kpop", Merch: "/merch", Events: "/events" };

function ReadingProgress() {
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    const update = () => {
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      setProgress(scrollable > 0 ? Math.min(100, (window.scrollY / scrollable) * 100) : 0);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => { window.removeEventListener("scroll", update); window.removeEventListener("resize", update); };
  }, []);
  return <div className="fixed left-0 top-0 z-[60] h-1 bg-[image:var(--otaku-gradient)] transition-[width] duration-100" style={{ width: `${progress}%` }} aria-hidden="true" />;
}

function ShareBar({ title }: { title: string }) {
  const [copied, setCopied] = useState(false);
  const url = window.location.href;
  const text = encodeURIComponent(`${title} ${url}`);
  const copy = async () => {
    try { await navigator.clipboard.writeText(url); setCopied(true); window.setTimeout(() => setCopied(false), 2000); } catch { /* clipboard blocked */ }
  };
  const button = "rounded-full border border-[var(--otaku-border)] px-4 py-2 text-sm font-semibold hover:border-[var(--otaku-accent)] hover:text-[var(--otaku-accent)]";
  return <div className="mt-10 flex flex-wrap items-center gap-2">
    <span className="mr-1 text-sm font-semibold text-[var(--otaku-muted)]">Share:</span>
    <a className={button} href={`https://wa.me/?text=${text}`} target="_blank" rel="noreferrer">WhatsApp</a>
    <a className={button} href={`https://x.com/intent/post?text=${text}`} target="_blank" rel="noreferrer">X</a>
    <button className={button} onClick={copy}>{copied ? "Link copied" : "Copy link"}</button>
  </div>;
}

function googleCalendarLink(post: Post) {
  if (!post.eventDate) return "";
  const day = post.eventDate.replace(/-/g, "");
  const next = new Date(`${post.eventDate}T12:00:00`); next.setDate(next.getDate() + 1);
  const end = `${next.getFullYear()}${String(next.getMonth() + 1).padStart(2, "0")}${String(next.getDate()).padStart(2, "0")}`;
  const params = new URLSearchParams({ action: "TEMPLATE", text: post.title, dates: `${day}/${end}`, details: `${post.description}\n\n${window.location.href}`, location: post.venue || "" });
  return `https://calendar.google.com/calendar/render?${params}`;
}

function ticketLabel(url: string) {
  const social = describeSocial(url);
  return social && social.site !== new URL(url).hostname.replace(/^www\./, "") ? `${social.handle ? `${social.handle} on ` : ""}${social.site}` : "Official page";
}

function GoingButton({ postId, count }: { postId: string; count: number }) {
  const [going, setGoing] = useLocalState<Record<string, boolean>>("otaku-going", {});
  const isGoing = Boolean(going[postId]);
  const shown = isGoing ? Math.max(count, 1) : count;
  const toggle = () => { setGoing({ ...going, [postId]: !isGoing }); bumpStat(postId, "going", isGoing ? -1 : 1); setGoingOnProfile(postId, !isGoing); };
  return <button onClick={toggle} aria-pressed={isGoing} className={`reaction-button ${isGoing ? "active" : ""}`}>
    🙋 {isGoing ? "I'm going!" : "I'm going"}{shown > 0 && <small>{shown} going</small>}
  </button>;
}

export default function PostPage() {
  const { id } = useParams();
  const [post, setPost] = useState<Post | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const { posts } = usePosts();
  const stats = usePostStats(post?.id);

  useEffect(() => {
    const fetchPost = async () => {
      if (!id) { setLoading(false); return; }
      setLoading(true);
      try {
        const snapshot = await getDoc(doc(db, "posts", id));
        setPost(snapshot.exists() ? { id: snapshot.id, ...snapshot.data() } as Post : null);
      } catch (fetchError) {
        console.error("Error loading post:", fetchError);
        setError("We could not load this article right now.");
      } finally {
        setLoading(false);
      }
    };
    fetchPost();
  }, [id]);

  // One view per article per browser session, for the admin's stats.
  useEffect(() => {
    if (!post?.id || post.status === "draft" || isScheduled(post)) return;
    const key = `otaku-viewed-${post.id}`;
    try { if (sessionStorage.getItem(key)) return; sessionStorage.setItem(key, "1"); } catch { return; }
    bumpStat(post.id, "views", 1);
  }, [post]);

  usePageMeta({
    title: post?.title ?? (loading ? undefined : "Article not found"),
    description: post?.description,
    path: id ? `/post/${id}` : undefined,
    image: post?.image,
    type: post ? "article" : "website",
  });

  const related = useMemo(
    () => {
      if (!post) return [];
      // Posts sharing the most tags first, then the same category, newest first.
      const tags = new Set(post.tags || []);
      return posts
        .filter((item) => item.id !== post.id)
        .map((item) => ({ item, score: (item.tags || []).filter((tag) => tags.has(tag)).length * 2 + (item.category === post.category ? 1 : 0) }))
        .filter(({ score }) => score > 0)
        .sort((a, b) => b.score - a.score || Number(b.item.createdAt || 0) - Number(a.item.createdAt || 0))
        .slice(0, 3)
        .map(({ item }) => item);
    },
    [post, posts],
  );

  if (loading) return <div className="page-shell"><div className="mx-auto max-w-3xl space-y-4" role="status" aria-label="Loading article">
    <div className="skeleton h-4 w-24" /><div className="skeleton h-10 w-5/6" /><div className="skeleton h-4 w-1/3" />
    <div className="skeleton mt-8 h-72 w-full rounded-3xl" />
    {[1, 2, 3, 4].map((line) => <div key={line} className="skeleton h-4 w-full" />)}
  </div></div>;
  if (error) return <div className="page-shell"><div className="mx-auto max-w-3xl rounded-2xl border border-red-400/30 bg-red-400/10 p-6 text-red-400">{error}</div></div>;
  if (!post) return <div className="page-shell"><div className="empty-state mx-auto max-w-3xl">We couldn't find that article. <Link to="/" className="font-bold text-[var(--otaku-accent)]">Back to all stories</Link></div></div>;

  const categoryPath = categoryPaths[post.category] ?? "/";
  const published = post.createdAt ? new Date(Number(post.createdAt)) : null;
  const isEvent = post.category === "Events" && post.eventDate;
  const readTime = readTimeFor(post.content, post.readTime);
  const structuredData = isEvent ? {
    "@context": "https://schema.org",
    "@type": "Event",
    name: post.title,
    description: post.description,
    image: post.image ? [post.image] : undefined,
    startDate: post.eventDate,
    location: post.venue ? { "@type": "Place", name: post.venue, address: post.venue } : undefined,
    url: post.ticketUrl || undefined,
  } : {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.description,
    image: post.image ? [post.image] : undefined,
    datePublished: published?.toISOString(),
    author: { "@type": "Organization", name: post.author || "Otaku254" },
    publisher: { "@type": "Organization", name: "Otaku254" },
    articleSection: post.category,
  };

  return (
    <article className="page-shell"><div className="mx-auto max-w-3xl">
      <ReadingProgress />
      {post.status !== "draft" && isScheduled(post) && <p className="mb-6 rounded-xl border border-amber-400/40 bg-amber-400/10 px-4 py-3 text-sm font-semibold text-amber-700 dark:text-amber-300">Scheduled: readers can't find this post until {new Date(post.publishAt || 0).toLocaleString()}.</p>}
      {post.status === "draft" && <p className="mb-6 rounded-xl border border-amber-400/40 bg-amber-400/10 px-4 py-3 text-sm font-semibold text-amber-700 dark:text-amber-300">Draft: readers can't find this post until it is published.</p>}
      <script type="application/ld+json">{JSON.stringify(structuredData)}</script>
      <Link to={categoryPath} className="eyebrow">← {post.category}</Link>
      <h1 className="page-title">{post.title}</h1>
      <div className="mt-4 flex flex-wrap gap-3 text-sm text-[var(--otaku-muted)]">
        <span>By {post.author || "Otaku254"}</span>
        {published && <span>· {formatDate(published.getTime())}</span>}
        {readTime && <span>· {readTime}</span>}
      </div>
      {/* The whole image is shown (posters and covers aren't cropped), over a blurred copy that fills the frame. */}
      {post.image && <div className="relative mb-3 mt-9 h-72 overflow-hidden rounded-3xl bg-black shadow-2xl sm:h-96">
        <img src={post.image} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full scale-110 object-cover opacity-60 blur-2xl" />
        <img src={post.image} alt={post.title} className="relative h-full w-full object-contain" />
      </div>}
      <p className="mt-7 text-xl leading-8 text-[var(--otaku-muted)]">{post.description}</p>
      {isEvent && <dl className="mt-7 grid gap-4 rounded-2xl border border-[var(--otaku-border)] bg-[var(--otaku-surface)] p-5 sm:grid-cols-3">
        <div><dt className="text-xs font-bold uppercase tracking-widest text-[var(--otaku-accent)]">Date</dt><dd className="mt-1 font-semibold">{formatDate(post.eventDate)}</dd></div>
        {post.venue && <div><dt className="text-xs font-bold uppercase tracking-widest text-[var(--otaku-accent)]">Venue</dt><dd className="mt-1 font-semibold">{post.venue}</dd></div>}
        {post.ticketUrl && <div><dt className="text-xs font-bold uppercase tracking-widest text-[var(--otaku-accent)]">Tickets and info</dt><dd className="mt-1"><a href={post.ticketUrl} target="_blank" rel="noreferrer" className="font-semibold text-[var(--otaku-accent)] underline">{ticketLabel(post.ticketUrl)}</a></dd></div>}
      </dl>}
      {isEvent && <div className="mt-4 flex flex-wrap items-center gap-2">
        <GoingButton key={`going-${post.id}`} postId={post.id} count={stats.going || 0} />
        {post.eventDate && post.eventDate >= todayIso() && <a href={googleCalendarLink(post)} target="_blank" rel="noreferrer" className="reaction-button">⏰ Remind me <small>Google Calendar</small></a>}
      </div>}
      <div className="mt-6 text-lg leading-8"><ArticleBody key={`body-${post.id}`} postId={post.id} content={post.content || ""} stats={stats} /></div>
      {post.tags?.length > 0 && <div className="mt-10 flex flex-wrap gap-2">{post.tags.map((tag) => <Link key={tag} to={`/tag/${encodeURIComponent(tag)}`} className="rounded-full bg-purple-500/15 px-3 py-1 text-sm text-purple-500 hover:bg-purple-500/25 dark:text-purple-200">#{tag}</Link>)}</div>}
      <Reactions key={`reactions-${post.id}`} postId={post.id} stats={stats} />
      <section className="article-card">
        <p className="article-kicker">✦ Otaku AI</p>
        <h3 className="mt-1">Want more like this?</h3>
        <div className="mt-4 flex flex-wrap gap-2">
          <button className="secondary-button" onClick={() => askOtakuAI(`Tell me more about the topic of this Otaku254 article: "${post.title}".`)}>Ask Otaku AI about this</button>
          <button className="secondary-button" onClick={() => askOtakuAI(`I liked the Otaku254 article "${post.title}" (${post.category}). Find me something similar I'd enjoy, and say where to watch or buy it in Kenya.`)}>Find me something like this</button>
          <Link to="/community#weekly" className="secondary-button">💬 Discuss in this week&apos;s thread</Link>
        </div>
      </section>
      <ShareBar title={post.title} />
      <PostComments key={`comments-${post.id}`} postId={post.id} />
    </div>
    {related.length > 0 && <section className="mx-auto mt-20 max-w-7xl">
      <div className="section-kicker" /><h2 className="mb-6 text-2xl font-extrabold">You might also like</h2>
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">{related.map((item) => <BlogCard key={item.id} {...item} />)}</div>
    </section>}
    </article>
  );
}
