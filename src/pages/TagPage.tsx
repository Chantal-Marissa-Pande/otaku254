import { Link, useParams } from "react-router-dom";
import BlogCard from "../components/BlogCard";
import CardSkeletons from "../components/CardSkeletons";
import { usePosts } from "../hooks/usePosts";
import { usePageMeta } from "../lib/seo";

export default function TagPage() {
  const { tag = "" } = useParams();
  const { posts, loading, error } = usePosts();
  const tagged = posts.filter((post) => post.tags?.includes(tag));
  usePageMeta({ title: `#${tag} stories`, description: `Otaku254 articles tagged ${tag}.`, path: `/tag/${encodeURIComponent(tag)}` });

  return <section className="page-shell"><div className="page-container">
    <header className="page-header"><span className="eyebrow">Otaku254 / Tags</span><h1 className="page-title gradient-heading">#{tag}</h1><p className="page-intro">Every story tagged {tag}.</p></header>
    {loading && <CardSkeletons count={3} />}
    {error && <p className="py-16 text-red-500">{error}</p>}
    {!loading && !error && tagged.length === 0 && <div className="empty-state">No stories with this tag yet. <Link to="/" className="font-bold text-[var(--otaku-accent)]">Browse all stories</Link></div>}
    {tagged.length > 0 && <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">{tagged.map((post) => <BlogCard key={post.id} {...post} />)}</div>}
  </div></section>;
}
