import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { doc, getDoc } from "firebase/firestore";
import { db } from "../firebase";
import type { Post } from "../types/post";
import BlogCard from "../components/BlogCard";
import { usePosts } from "../hooks/usePosts";
import { usePageMeta } from "../lib/seo";
import { readTimeFor } from "../lib/readTime";
import { formatDate } from "../lib/dates";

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

// Articles are stored as plain text. Short lines without closing punctuation
// (such as "1. Odd Taxi" or "Social Media") are section headings.
function ArticleBody({ content }: { content: string }) {
  const blocks = content.split(/\n\s*\n/).map((block) => block.trim()).filter(Boolean);
  return <>{blocks.map((block, index) => {
    const isHeading = !block.includes("\n") && block.length <= 80 && !/[.!?:,;]$/.test(block);
    return isHeading
      ? <h2 key={index} className="mt-10 text-2xl font-extrabold tracking-tight">{block}</h2>
      : <p key={index} className="mt-5 whitespace-pre-line">{block}</p>;
  })}</>;
}

export default function PostPage() {
  const { id } = useParams();
  const [post, setPost] = useState<Post | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const { posts } = usePosts();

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

  usePageMeta({
    title: post?.title ?? (loading ? undefined : "Article not found"),
    description: post?.description,
    path: id ? `/post/${id}` : undefined,
    image: post?.image,
    type: post ? "article" : "website",
  });

  const related = useMemo(
    () => (post ? posts.filter((item) => item.category === post.category && item.id !== post.id).slice(0, 3) : []),
    [post, posts],
  );

  if (loading) return <div className="page-shell"><div className="empty-state mx-auto max-w-3xl">Loading article…</div></div>;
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
      {post.status === "draft" && <p className="mb-6 rounded-xl border border-amber-400/40 bg-amber-400/10 px-4 py-3 text-sm font-semibold text-amber-700 dark:text-amber-300">Draft: readers can't find this post until it is published.</p>}
      <script type="application/ld+json">{JSON.stringify(structuredData)}</script>
      <Link to={categoryPath} className="eyebrow">← {post.category}</Link>
      <h1 className="page-title">{post.title}</h1>
      <div className="mt-4 flex flex-wrap gap-3 text-sm text-[var(--otaku-muted)]">
        <span>By {post.author || "Otaku254"}</span>
        {published && <span>· {formatDate(published.getTime())}</span>}
        {readTime && <span>· {readTime}</span>}
      </div>
      {post.image && <img src={post.image} alt={post.title} className="mb-3 mt-9 h-72 w-full rounded-3xl object-cover shadow-2xl" />}
      <p className="mt-7 text-xl leading-8 text-[var(--otaku-muted)]">{post.description}</p>
      {isEvent && <dl className="mt-7 grid gap-4 rounded-2xl border border-[var(--otaku-border)] bg-[var(--otaku-surface)] p-5 sm:grid-cols-3">
        <div><dt className="text-xs font-bold uppercase tracking-widest text-[var(--otaku-accent)]">Date</dt><dd className="mt-1 font-semibold">{formatDate(post.eventDate)}</dd></div>
        {post.venue && <div><dt className="text-xs font-bold uppercase tracking-widest text-[var(--otaku-accent)]">Venue</dt><dd className="mt-1 font-semibold">{post.venue}</dd></div>}
        {post.ticketUrl && <div><dt className="text-xs font-bold uppercase tracking-widest text-[var(--otaku-accent)]">Tickets and info</dt><dd className="mt-1"><a href={post.ticketUrl} target="_blank" rel="noreferrer" className="font-semibold text-[var(--otaku-accent)] underline">Official page</a></dd></div>}
      </dl>}
      <div className="mt-6 text-lg leading-8"><ArticleBody content={post.content || ""} /></div>
      {post.tags?.length > 0 && <div className="mt-10 flex flex-wrap gap-2">{post.tags.map((tag) => <span key={tag} className="rounded-full bg-purple-500/15 px-3 py-1 text-sm text-purple-500 dark:text-purple-200">#{tag}</span>)}</div>}
      <ShareBar title={post.title} />
    </div>
    {related.length > 0 && <section className="mx-auto mt-20 max-w-7xl">
      <div className="section-kicker" /><h2 className="mb-6 text-2xl font-extrabold">More {post.category} stories</h2>
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">{related.map((item) => <BlogCard key={item.id} {...item} />)}</div>
    </section>}
    </article>
  );
}
