import { useMemo, useState } from "react";
import { addDoc, collection, deleteDoc, doc, updateDoc } from "firebase/firestore";
import { db } from "../firebase";
import { usePosts } from "../hooks/usePosts";
import { readTimeFor } from "../lib/readTime";
import { usePageMeta } from "../lib/seo";
import AdminUsers from "../components/admin/AdminUsers";
import { READY_THUMBNAILS } from "../lib/readyThumbnails";
import { POST_CATEGORIES, type Post, type PostCategory } from "../types/post";

interface FormState {
  title: string;
  category: PostCategory;
  description: string;
  content: string;
  image: string;
  author: string;
  tags: string;
  featured: boolean;
  status: "draft" | "published";
  eventDate: string;
  venue: string;
  ticketUrl: string;
}

const emptyForm: FormState = {
  title: "", category: "Anime", description: "", content: "", image: "", author: "",
  tags: "", featured: false, status: "published", eventDate: "", venue: "", ticketUrl: "",
};

function formFromPost(post: Post): FormState {
  return {
    title: post.title || "",
    category: post.category || "Anime",
    description: post.description || "",
    content: post.content || "",
    image: post.image || "",
    author: post.author || "",
    tags: (post.tags || []).join(", "),
    featured: Boolean(post.featured),
    status: post.status === "draft" ? "draft" : "published",
    eventDate: post.eventDate || "",
    venue: post.venue || "",
    ticketUrl: post.ticketUrl || "",
  };
}

export default function Admin() {
  usePageMeta({ title: "Admin" });
  const { posts, loading, error, reload } = usePosts({ includeDrafts: true });
  const [form, setForm] = useState<FormState>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [filter, setFilter] = useState("");

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((current) => ({ ...current, [key]: value }));
  const readTime = readTimeFor(form.content) || "";

  const listed = useMemo(() => {
    const query = filter.trim().toLowerCase();
    return query ? posts.filter((post) => `${post.title} ${post.category} ${(post.tags || []).join(" ")}`.toLowerCase().includes(query)) : posts;
  }, [filter, posts]);

  const startEdit = (post: Post) => {
    setEditingId(post.id);
    setForm(formFromPost(post));
    setNotice("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const resetForm = () => { setEditingId(null); setForm(emptyForm); };

  const savePost = async () => {
    if (!form.title.trim() || !form.content.trim()) { setNotice("Title and content are required."); return; }
    if (form.category === "Events" && !form.eventDate) { setNotice("Events need a date."); return; }
    setSaving(true);
    const data = {
      title: form.title.trim(),
      category: form.category,
      description: form.description.trim(),
      content: form.content,
      image: form.image.trim(),
      author: form.author.trim(),
      tags: form.tags.split(",").map((tag) => tag.trim().toLowerCase()).filter(Boolean),
      featured: form.featured,
      status: form.status,
      readTime,
      eventDate: form.category === "Events" ? form.eventDate : "",
      venue: form.category === "Events" ? form.venue.trim() : "",
      ticketUrl: form.category === "Events" ? form.ticketUrl.trim() : "",
    };
    try {
      if (editingId) {
        await updateDoc(doc(db, "posts", editingId), { ...data, updatedAt: Date.now() });
        setNotice(`Saved "${data.title}".`);
      } else {
        await addDoc(collection(db, "posts"), { ...data, createdAt: Date.now() });
        setNotice(data.status === "draft" ? `Saved "${data.title}" as a draft.` : `Published "${data.title}".`);
      }
      resetForm();
      reload();
    } catch (saveError) {
      console.error(saveError);
      setNotice("Could not save the post. Check that you are signed in as an admin.");
    } finally {
      setSaving(false);
    }
  };

  // New thumbnails in public/images/posts that aren't on their posts yet.
  const pendingThumbnails = posts.filter((post) => READY_THUMBNAILS[post.id] && !(post.image || "").endsWith(READY_THUMBNAILS[post.id]));
  const [applying, setApplying] = useState(false);
  const applyThumbnails = async () => {
    setApplying(true); setNotice("");
    let done = 0;
    try {
      for (const post of pendingThumbnails) {
        await updateDoc(doc(db, "posts", post.id), { image: `https://otaku254.vercel.app${READY_THUMBNAILS[post.id]}`, updatedAt: Date.now() });
        done += 1;
      }
      setNotice(`Updated the thumbnail on ${done} post${done === 1 ? "" : "s"}.`);
    } catch (applyError) {
      console.error(applyError);
      setNotice(`Updated ${done} thumbnails, then hit an error. Check you're signed in as an admin and try again.`);
    } finally { setApplying(false); reload(); }
  };

  const removePost = async (post: Post) => {
    if (!window.confirm(`Delete "${post.title}"? This cannot be undone.`)) return;
    try {
      await deleteDoc(doc(db, "posts", post.id));
      if (editingId === post.id) resetForm();
      setNotice(`Deleted "${post.title}".`);
      reload();
    } catch (deleteError) {
      console.error(deleteError);
      setNotice("Could not delete the post. Check that you are signed in as an admin.");
    }
  };

  return (
    <main className="page-shell"><div className="page-container max-w-4xl">
      <header className="page-header"><span className="eyebrow">Content studio</span><h1 className="page-title">Admin panel</h1><p className="page-intro">Write, edit and publish stories across the Otaku254 fandom channels.</p></header>

      <div className="form-card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-extrabold">{editingId ? "Edit post" : "New post"}</h2>
          {editingId && <button onClick={resetForm} className="secondary-button">Cancel editing</button>}
        </div>

        <input value={form.title} className="form-field" placeholder="Title" onChange={(e) => set("title", e.target.value)} />
        <input value={form.description} className="form-field" placeholder="Short description (shown on cards and in Google, about 150 characters)" maxLength={200} onChange={(e) => set("description", e.target.value)} />
        <div className="grid gap-4 sm:grid-cols-2">
          <select value={form.category} className="form-field" onChange={(e) => set("category", e.target.value as PostCategory)}>
            {POST_CATEGORIES.map((category) => <option key={category}>{category}</option>)}
          </select>
          <input value={form.author} className="form-field" placeholder="Author" onChange={(e) => set("author", e.target.value)} />
        </div>

        {form.category === "Events" && <div className="grid gap-4 sm:grid-cols-3">
          <label className="text-sm font-semibold">Event date<input type="date" value={form.eventDate} className="form-field mt-1" onChange={(e) => set("eventDate", e.target.value)} /></label>
          <label className="text-sm font-semibold">Venue<input value={form.venue} className="form-field mt-1" placeholder="e.g. Sarit Expo Centre, Nairobi" onChange={(e) => set("venue", e.target.value)} /></label>
          <label className="text-sm font-semibold">Tickets or info link<input value={form.ticketUrl} className="form-field mt-1" placeholder="https://…" onChange={(e) => set("ticketUrl", e.target.value)} /></label>
        </div>}

        <input value={form.image} className="form-field" placeholder="Image URL (use your own or licensed images, not Google thumbnails)" onChange={(e) => set("image", e.target.value)} />
        {form.image && <img src={form.image} alt="" className="h-40 w-full rounded-2xl object-cover" onError={(e) => { e.currentTarget.style.display = "none"; }} onLoad={(e) => { e.currentTarget.style.display = ""; }} />}

        <input value={form.tags} className="form-field" placeholder="Tags, comma separated (e.g. shonen, beginners, kenya)" onChange={(e) => set("tags", e.target.value)} />

        <textarea value={form.content} rows={14} className="form-field" placeholder={"Full content.\n\nLeave a blank line between paragraphs. A short line with no full stop becomes a section heading."} onChange={(e) => set("content", e.target.value)} />
        <p className="text-sm text-[var(--otaku-muted)]">{form.content.trim().split(/\s+/).filter(Boolean).length} words{readTime && ` · ${readTime}`}</p>
        <details className="rounded-2xl border border-[var(--otaku-border)] p-4 text-sm">
          <summary className="cursor-pointer font-bold">Interactive extras you can add to the content</summary>
          <p className="mt-3 text-[var(--otaku-muted)]">Put each one on its own line, with a blank line before and after.</p>
          <ul className="mt-3 space-y-2 font-mono text-xs leading-6">
            <li>[image: https://link-to-poster.jpg | Caption | https://instagram.com/creator] <span className="font-sans text-[var(--otaku-muted)]">(the last part credits the creator, optional)</span></li>
            <li>[trailer: https://youtu.be/VIDEO_ID | Official trailer | https://tiktok.com/@organiser] <span className="font-sans text-[var(--otaku-muted)]">(only loads when tapped; the last part credits the creator or organiser)</span></li>
            <li>[watch: Netflix, Crunchyroll] <span className="font-sans text-[var(--otaku-muted)]">or Netflix=https://exact-link</span></li>
            <li>[poll: Sub or dub? | Sub | Dub | Depends on the show]</li>
            <li>[quiz: Which anime is 🏐🦅? | *Haikyuu!! | Blue Lock | Slam Dunk] <span className="font-sans text-[var(--otaku-muted)]">(* marks the right answer; several make a scored quiz)</span></li>
            <li>[spoiler] A whole paragraph that stays blurred until tapped</li>
            <li>Inline ||spoiler|| · **bold** · [link text](https://…)</li>
            <li>[discuss: Which show are you starting? Tell us in the community]</li>
            <li>| Show | Date | Platform |<br />| Frieren S2 | 16 Jan | Crunchyroll |</li>
          </ul>
          <p className="mt-3 text-[var(--otaku-muted)]">Numbered headings like "1. Odd Taxi" (three or more) automatically become a watchlist readers can tick off.</p>
        </details>

        <div className="flex flex-wrap items-center gap-6">
          <label className="flex items-center gap-3"><input type="checkbox" checked={form.featured} onChange={(e) => set("featured", e.target.checked)} /> Featured on the home page</label>
          <label className="flex items-center gap-3"><input type="checkbox" checked={form.status === "draft"} onChange={(e) => set("status", e.target.checked ? "draft" : "published")} /> Save as draft (hidden from readers)</label>
        </div>

        {notice && <p className="rounded-xl bg-purple-500/10 px-4 py-3 text-sm font-semibold text-[var(--otaku-accent)]" role="status">{notice}</p>}

        <button onClick={savePost} disabled={saving} className="primary-action w-full">
          {saving ? "Saving…" : editingId ? "Save changes" : form.status === "draft" ? "Save draft" : "Publish post"}
        </button>
      </div>

      <section className="mt-12">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-extrabold">All posts ({posts.length})</h2>
          {pendingThumbnails.length > 0 && <button onClick={applyThumbnails} disabled={applying} className="primary-action">{applying ? "Updating…" : `Use the ${pendingThumbnails.length} new thumbnails`}</button>}
          <input value={filter} onChange={(e) => setFilter(e.target.value)} className="form-field max-w-xs" placeholder="Filter by title, category or tag" aria-label="Filter posts" />
        </div>
        {loading && <div className="empty-state">Loading posts…</div>}
        {error && <p className="text-red-500">{error}</p>}
        <ul className="space-y-3">
          {listed.map((post) => {
            const needsWork = [
              !post.tags?.length && "no tags",
              (post.content || "").length < 1400 && "short",
              /gstatic\.com|encrypted-tbn/.test(post.image || "") && "Google thumbnail image",
            ].filter(Boolean);
            return <li key={post.id} className="theme-card flex flex-wrap items-center gap-3 rounded-2xl border border-[var(--otaku-border)] p-4">
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold">{post.title}</p>
                <p className="text-sm text-[var(--otaku-muted)]">
                  {post.category}
                  {post.status === "draft" && " · Draft"}
                  {post.featured && " · Featured"}
                  {needsWork.length > 0 && <span className="text-amber-600 dark:text-amber-400"> · Needs: {needsWork.join(", ")}</span>}
                </p>
              </div>
              <a href={`/post/${post.id}`} target="_blank" rel="noreferrer" className="text-sm font-semibold text-[var(--otaku-accent)]">View</a>
              <button onClick={() => startEdit(post)} className="secondary-button">Edit</button>
              <button onClick={() => removePost(post)} className="rounded-full border border-red-400/40 px-4 py-2 text-sm font-semibold text-red-500 hover:bg-red-500/10">Delete</button>
            </li>;
          })}
        </ul>
      </section>

      <AdminUsers />
    </div></main>
  );
}
