import { Link } from "react-router-dom";
import BlogCard from "../components/BlogCard";
import CardSkeletons from "../components/CardSkeletons";
import { usePosts } from "../hooks/usePosts";
import { usePageMeta } from "../lib/seo";
import { todayIso } from "../lib/dates";

const intro = "Anime, manga, cosplay and K-pop events in Nairobi and across Kenya: conventions, meetups, screenings and recaps.";

export default function Events() {
  usePageMeta({ title: "Anime, cosplay and K-pop events in Kenya", description: intro });
  const { posts, loading, error } = usePosts();
  const today = todayIso();
  const events = posts.filter((post) => post.category === "Events");
  const upcoming = events.filter((post) => (post.eventDate || "") >= today).sort((a, b) => (a.eventDate || "").localeCompare(b.eventDate || ""));
  const past = events.filter((post) => !post.eventDate || post.eventDate < today).sort((a, b) => (b.eventDate || "").localeCompare(a.eventDate || ""));

  return (
    <section className="page-shell"><div className="page-container">
      <header className="page-header"><span className="eyebrow">Otaku254 / Events</span><h1 className="page-title gradient-heading">Events</h1><p className="page-intro">{intro}</p></header>
      {loading && <CardSkeletons count={3} />}
      {error && <p className="py-16 text-red-500">{error}</p>}
      {!loading && !error && <>
        <h2 className="mb-6 text-2xl font-extrabold">Upcoming</h2>
        {upcoming.length === 0
          ? <div className="empty-state mb-14">No upcoming events listed yet. Know of one? Share it in the <Link to="/community" className="font-bold text-[var(--otaku-accent)]">community</Link>.</div>
          : <div className="mb-14 grid gap-6 md:grid-cols-2 lg:grid-cols-3">{upcoming.map((post) => <BlogCard key={post.id} {...post} />)}</div>}
        {past.length > 0 && <><h2 className="mb-6 text-2xl font-extrabold">Past events and recaps</h2><div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">{past.map((post) => <BlogCard key={post.id} {...post} />)}</div></>}
      </>}
    </div></section>
  );
}
