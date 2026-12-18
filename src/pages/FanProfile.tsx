import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { collection, doc, getDoc, getDocs, query, setDoc, where } from "firebase/firestore";
import { db } from "../firebase";
import { useCurrentUser } from "../hooks/useCurrentUser";
import { FANDOMS, type PublicProfile } from "../lib/profiles";
import { usePageMeta } from "../lib/seo";
import { formatDate, todayIso } from "../lib/dates";

interface FanPost { id: string; content: string; category: string; likes: number; createdAt?: { toDate(): Date }; }
interface EventInfo { id: string; title: string; eventDate: string; }
interface Badge { emoji: string; label: string; hint: string; }

/** Short event name for a badge: "Otamatsuri 2026: Cardboard…" → "Otamatsuri 2026". */
const shortTitle = (title: string) => title.split(/[:|–—]/)[0].trim().slice(0, 40);

function badgesFor(profile: PublicProfile, posts: FanPost[], events: EventInfo[]): Badge[] {
  const badges: Badge[] = [];
  const today = todayIso();
  for (const event of events) {
    const past = event.eventDate && event.eventDate < today;
    badges.push({ emoji: "🎪", label: past ? `${shortTitle(event.title)} attendee` : `Going to ${shortTitle(event.title)}`, hint: "Tapped \"I'm going\" on the event" });
  }
  const likes = posts.reduce((sum, post) => sum + (post.likes || 0), 0);
  if (posts.length >= 1) badges.push({ emoji: "✍️", label: "First post", hint: "Posted in the community" });
  if (posts.length >= 10) badges.push({ emoji: "🔥", label: "Regular", hint: "10+ community posts" });
  if (likes >= 25) badges.push({ emoji: "👑", label: "Community star", hint: "25+ likes on their posts" });
  for (const id of profile.fandoms || []) {
    const fandom = FANDOMS.find((item) => item.id === id);
    if (fandom) badges.push({ emoji: fandom.emoji, label: fandom.label, hint: "Fandom they picked" });
  }
  return badges;
}

export default function FanProfile() {
  const { uid = "" } = useParams();
  const current = useCurrentUser();
  const isMe = current.user?.uid === uid;
  const [profile, setProfile] = useState<PublicProfile>({});
  const [posts, setPosts] = useState<FanPost[]>([]);
  const [events, setEvents] = useState<EventInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [bio, setBio] = useState("");
  const [fandoms, setFandoms] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        // Loaded separately, so community posts still show if the profile can't be read.
        const [profileSnap, postSnap] = await Promise.all([
          getDoc(doc(db, "profiles", uid)).catch((error) => { console.warn("Could not load profile", error); return null; }),
          getDocs(query(collection(db, "communityPosts"), where("uid", "==", uid))),
        ]);
        const data = (profileSnap?.data() || {}) as PublicProfile;
        const fanPosts = postSnap.docs.map((item) => ({ id: item.id, ...item.data() }) as FanPost & { username?: string })
          .sort((a, b) => (b.createdAt?.toDate().getTime() || 0) - (a.createdAt?.toDate().getTime() || 0));
        const goingIds = (data.going || []).slice(-12);
        const eventSnaps = await Promise.all(goingIds.map((id) => getDoc(doc(db, "posts", id)).catch(() => null)));
        if (cancelled) return;
        setProfile({ ...data, username: data.username || fanPosts[0]?.username });
        setPosts(fanPosts);
        setEvents(eventSnaps.filter((snap) => snap?.exists()).map((snap) => ({ id: snap!.id, title: snap!.data()!.title || "Event", eventDate: snap!.data()!.eventDate || "" })));
      } catch (error) {
        console.error("Could not load profile", error);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [uid]);

  const name = profile.username || (isMe ? current.username : "") || "Otaku254 fan";
  usePageMeta({ title: `${name}'s profile`, path: `/u/${uid}` });
  const badges = badgesFor(profile, posts, events);

  const startEdit = () => { setBio(profile.bio || ""); setFandoms(profile.fandoms || []); setEditing(true); };
  const toggleFandom = (id: string) => setFandoms((list) => list.includes(id) ? list.filter((item) => item !== id) : [...list, id].slice(0, 6));
  const save = async () => {
    setSaving(true);
    const update = { username: current.username.slice(0, 60), bio: bio.trim().slice(0, 300), fandoms, ...(profile.joinedAt ? {} : { joinedAt: Date.now() }) };
    try {
      await setDoc(doc(db, "profiles", uid), update, { merge: true });
      setProfile((value) => ({ ...value, ...update }));
      setEditing(false);
    } catch (error) {
      console.error(error);
      alert("Could not save your profile. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="page-shell"><div className="mx-auto max-w-3xl space-y-4" role="status" aria-label="Loading profile"><div className="skeleton h-24 w-24 rounded-full" /><div className="skeleton h-8 w-1/2" /><div className="skeleton h-4 w-full" /></div></div>;

  return <main className="page-shell"><div className="mx-auto max-w-3xl">
    <header className="flex flex-col items-center gap-5 text-center sm:flex-row sm:text-left">
      <div className="grid h-24 w-24 shrink-0 place-items-center rounded-full bg-[image:var(--otaku-gradient)] text-4xl font-black text-white" aria-hidden="true">{name.charAt(0).toUpperCase()}</div>
      <div className="min-w-0 flex-1">
        <span className="eyebrow">Fan profile</span>
        <h1 className="page-title break-words">{name}</h1>
        {profile.bio && <p className="mt-2 whitespace-pre-line text-[var(--otaku-muted)]">{profile.bio}</p>}
        {profile.joinedAt && <p className="mt-1 text-sm text-[var(--otaku-muted)]">🌱 Joined {formatDate(profile.joinedAt)}</p>}
      </div>
      {isMe && !editing && <button onClick={startEdit} className="secondary-button">Edit profile</button>}
    </header>

    {editing && <section className="form-card mt-8 space-y-4">
      <label className="block text-sm font-semibold">About you
        <textarea value={bio} onChange={(e) => setBio(e.target.value)} maxLength={300} rows={3} className="form-field mt-1" placeholder="Favourite anime, bias, what you collect…" />
      </label>
      <fieldset>
        <legend className="text-sm font-semibold">Your fandoms (up to 6)</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {FANDOMS.map((fandom) => <button key={fandom.id} type="button" aria-pressed={fandoms.includes(fandom.id)} onClick={() => toggleFandom(fandom.id)} className={`reaction-button ${fandoms.includes(fandom.id) ? "active" : ""}`}>{fandom.emoji} {fandom.label}</button>)}
        </div>
      </fieldset>
      <p className="text-xs text-[var(--otaku-muted)]">Everything on this page is public. Don't add your phone number or email.</p>
      <div className="flex gap-3">
        <button onClick={save} disabled={saving} className="primary-action">{saving ? "Saving…" : "Save profile"}</button>
        <button onClick={() => setEditing(false)} className="secondary-button">Cancel</button>
      </div>
    </section>}

    <section className="mt-10" aria-labelledby="badges-heading">
      <h2 id="badges-heading" className="text-xl font-extrabold">Badges</h2>
      {badges.length
        ? <ul className="mt-4 flex flex-wrap gap-3">{badges.map((badge) => <li key={badge.label} title={badge.hint} className="rounded-full border border-[var(--otaku-border)] bg-[var(--otaku-surface)] px-4 py-2 text-sm font-semibold">{badge.emoji} {badge.label}</li>)}</ul>
        : <p className="mt-3 text-[var(--otaku-muted)]">{isMe ? "Post in the community, tap \"I'm going\" on events while signed in, or pick your fandoms to earn badges." : "No badges yet."}</p>}
    </section>

    <section className="mt-10" aria-labelledby="posts-heading">
      <h2 id="posts-heading" className="text-xl font-extrabold">Community posts ({posts.length})</h2>
      {posts.length === 0 && <p className="mt-3 text-[var(--otaku-muted)]">Nothing posted yet.</p>}
      <ul className="mt-4 space-y-3">
        {posts.slice(0, 10).map((post) => <li key={post.id} className="theme-card rounded-2xl border border-[var(--otaku-border)] p-4">
          <p className="text-xs font-semibold text-[var(--otaku-accent)]">{post.category}{post.createdAt && ` · ${formatDate(post.createdAt.toDate().getTime())}`} · ❤️ {post.likes || 0}</p>
          <p className="mt-2 line-clamp-4 whitespace-pre-line break-words">{post.content}</p>
        </li>)}
      </ul>
      {posts.length > 0 && <Link to="/community" className="mt-4 inline-block font-semibold text-[var(--otaku-accent)]">Go to the community →</Link>}
    </section>
  </div></main>;
}
