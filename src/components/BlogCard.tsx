import { useState } from "react";
import { Link } from "react-router-dom";
import { readTimeFor } from "../lib/readTime";
import { formatDate } from "../lib/dates";

interface Props {
  id: string; title: string; description: string; image?: string; category: string;
  readTime?: string; author?: string; content?: string; createdAt?: number; tags?: string[];
  eventDate?: string; venue?: string;
}

export default function BlogCard({ id, title, description, image, category, readTime, author, content, createdAt, tags, eventDate, venue }: Props) {
  const [imageFailed, setImageFailed] = useState(false);
  const minutes = readTimeFor(content, readTime);
  const isEvent = category === "Events" && eventDate;
  return <Link to={`/post/${id}`} className="story-card group">
    {image && !imageFailed
      ? <div className="relative h-52 overflow-hidden bg-black"><img src={image} alt="" aria-hidden="true" loading="lazy" className="absolute inset-0 h-full w-full scale-110 object-cover opacity-60 blur-xl" /><img src={image} alt={title} loading="lazy" onError={() => setImageFailed(true)} className="relative h-full w-full object-contain transition duration-500 group-hover:scale-105" /><span className="category-badge">{category}</span></div>
      : <div className="card-placeholder"><span className="category-badge">{category}</span><span>✦</span></div>}
    <div className="p-5">
      <div className="mb-3 flex items-center justify-between gap-3 text-xs font-semibold text-[var(--otaku-accent)]">
        <span>{isEvent ? `📅 ${formatDate(eventDate)}` : author ? `By ${author}` : "Otaku254"}</span>
        <span className="text-[var(--otaku-muted)]">{isEvent ? venue : [formatDate(createdAt), minutes].filter(Boolean).join(" · ")}</span>
      </div>
      <h3 className="text-xl font-bold leading-snug tracking-tight group-hover:text-[var(--otaku-accent)]">{title}</h3>
      <p className="mt-3 line-clamp-3 text-sm leading-6 text-[var(--otaku-muted)]">{description}</p>
      {tags && tags.length > 0 && <div className="mt-4 flex flex-wrap gap-1.5">{tags.slice(0, 3).map((tag) => <span key={tag} className="rounded-full bg-purple-500/10 px-2.5 py-0.5 text-xs font-semibold text-[var(--otaku-accent)]">#{tag}</span>)}</div>}
      <span className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-[var(--otaku-accent)]">{isEvent ? "Event details" : "Read story"} <span aria-hidden="true">→</span></span>
    </div>
  </Link>;
}
