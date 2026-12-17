import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { doc, getDoc } from "firebase/firestore";
import { db } from "../firebase";
import type { Post } from "../types/post";
import BlogCard from "../components/BlogCard";
import { usePosts } from "../hooks/usePosts";
import { usePageMeta } from "../lib/seo";
import { readTimeFor } from "../lib/readTime";

const categoryPaths: Record<string, string> = { Anime: "/anime", Manga: "/manga", "K-pop": "/kpop", Merch: "/merch" };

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
  const readTime = readTimeFor(post.content, post.readTime);
  const structuredData = {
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
      <script type="application/ld+json">{JSON.stringify(structuredData)}</script>
      <Link to={categoryPath} className="eyebrow">← {post.category}</Link>
      <h1 className="page-title">{post.title}</h1>
      <div className="mt-4 flex flex-wrap gap-3 text-sm text-[var(--otaku-muted)]">
        <span>By {post.author || "Otaku254"}</span>
        {published && <span>· {published.toLocaleDateString("en-KE", { day: "numeric", month: "long", year: "numeric" })}</span>}
        {readTime && <span>· {readTime}</span>}
      </div>
      {post.image && <img src={post.image} alt={post.title} className="mb-3 mt-9 h-72 w-full rounded-3xl object-cover shadow-2xl" />}
      <p className="mt-7 text-xl leading-8 text-[var(--otaku-muted)]">{post.description}</p>
      <div className="mt-6 text-lg leading-8"><ArticleBody content={post.content || ""} /></div>
      {post.tags?.length > 0 && <div className="mt-10 flex flex-wrap gap-2">{post.tags.map((tag) => <span key={tag} className="rounded-full bg-purple-500/15 px-3 py-1 text-sm text-purple-500 dark:text-purple-200">#{tag}</span>)}</div>}
    </div>
    {related.length > 0 && <section className="mx-auto mt-20 max-w-7xl">
      <div className="section-kicker" /><h2 className="mb-6 text-2xl font-extrabold">More {post.category} stories</h2>
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">{related.map((item) => <BlogCard key={item.id} {...item} />)}</div>
    </section>}
    </article>
  );
}
