import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { onAuthStateChanged, type User } from "firebase/auth";
import { addDoc, collection, deleteDoc, doc, getDoc, limit, onSnapshot, orderBy, query, serverTimestamp, type Timestamp } from "firebase/firestore";
import { auth, db } from "../../firebase";

interface PostComment { id: string; uid: string; username: string; text: string; createdAt?: Timestamp | null; }

function timeAgo(value?: Timestamp | null) {
  if (!value?.toDate) return "Just now";
  const seconds = Math.max(0, (Date.now() - value.toDate().getTime()) / 1000);
  if (seconds < 60) return "Just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  if (seconds < 86400 * 30) return `${Math.floor(seconds / 86400)}d ago`;
  return value.toDate().toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" });
}

/** Comments stored in posts/{postId}/comments. Anyone can read; signed-in fans can write. */
export default function PostComments({ postId }: { postId: string }) {
  const [user, setUser] = useState<User | null>(auth.currentUser);
  const [username, setUsername] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [comments, setComments] = useState<PostComment[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => onAuthStateChanged(auth, async (current) => {
    setUser(current);
    setIsAdmin(false);
    if (!current) return;
    setUsername(current.displayName || current.email?.split("@")[0] || "Fan");
    try {
      const profile = await getDoc(doc(db, "users", current.uid));
      const data = profile.data();
      if (typeof data?.username === "string" && data.username.trim()) setUsername(data.username.trim());
      setIsAdmin(data?.role === "admin");
    } catch { /* keep the fallback name */ }
  }), []);

  useEffect(() => onSnapshot(
    query(collection(db, "posts", postId, "comments"), orderBy("createdAt", "asc"), limit(200)),
    (snapshot) => setComments(snapshot.docs.map((item) => ({ id: item.id, ...item.data() }) as PostComment)),
    (snapshotError) => console.warn("Could not load comments:", snapshotError.message),
  ), [postId]);

  const send = async () => {
    const body = text.trim();
    if (!user || !body || sending) return;
    setSending(true); setError("");
    try {
      await addDoc(collection(db, "posts", postId, "comments"), { uid: user.uid, username, text: body.slice(0, 1000), createdAt: serverTimestamp() });
      setText("");
    } catch (sendError) {
      console.error(sendError);
      setError("Your comment didn't go through. Please try again.");
    } finally { setSending(false); }
  };

  const remove = async (comment: PostComment) => {
    if (!window.confirm("Delete this comment?")) return;
    try { await deleteDoc(doc(db, "posts", postId, "comments", comment.id)); } catch (deleteError) { console.error(deleteError); }
  };

  return <section className="mt-14" aria-labelledby="comments-heading">
    <h2 id="comments-heading" className="text-2xl font-extrabold">Comments {comments.length > 0 && <span className="text-[var(--otaku-muted)]">({comments.length})</span>}</h2>
    <div className="mt-5 space-y-4">
      {comments.length === 0 && <p className="text-[var(--otaku-muted)]">No comments yet. Be the first to share your take!</p>}
      {comments.map((comment) => <div key={comment.id} className="flex gap-3">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[image:var(--otaku-gradient)] text-sm font-bold text-white" aria-hidden="true">{comment.username.slice(0, 2).toUpperCase()}</div>
        <div className="min-w-0 flex-1 rounded-2xl border border-[var(--otaku-border)] bg-[var(--otaku-surface)] px-4 py-3">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="font-bold">{comment.username}</span>
            <span className="text-[var(--otaku-muted)]">{timeAgo(comment.createdAt)}</span>
            {(user?.uid === comment.uid || isAdmin) && <button onClick={() => remove(comment)} className="ml-auto text-xs font-semibold text-red-500 hover:underline">Delete</button>}
          </div>
          <p className="mt-1 whitespace-pre-line break-words leading-7">{comment.text}</p>
        </div>
      </div>)}
    </div>
    {user
      ? <div className="mt-6">
          <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} rows={3} className="form-field" placeholder={`Comment as ${username}…`} aria-label="Write a comment" />
          <div className="mt-2 flex items-center justify-between gap-3">
            <span className="text-xs text-[var(--otaku-muted)]">{text.length}/1000 · Be kind and warn before spoilers</span>
            <button onClick={send} disabled={!text.trim() || sending} className="primary-action min-h-0 px-5 py-2">{sending ? "Posting…" : "Post comment"}</button>
          </div>
          {error && <p className="mt-2 text-sm text-red-500">{error}</p>}
        </div>
      : <p className="mt-6 rounded-2xl border border-dashed border-[var(--otaku-border)] p-5 text-center text-[var(--otaku-muted)]"><Link to="/login" className="font-bold text-[var(--otaku-accent)]">Log in</Link> or <Link to="/register" className="font-bold text-[var(--otaku-accent)]">join Otaku254</Link> to comment.</p>}
  </section>;
}
