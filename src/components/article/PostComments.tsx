import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import UserLink from "../UserLink";
import { addDoc, collection, deleteDoc, doc, limit, onSnapshot, orderBy, query, serverTimestamp, updateDoc, type Timestamp } from "firebase/firestore";
import { db } from "../../firebase";
import { permissionsFor, useCurrentUser } from "../../hooks/useCurrentUser";
import { InlineEditor, OwnerActions } from "../OwnerActions";

interface PostComment { id: string; uid: string; username: string; text: string; createdAt?: Timestamp | null; editedAt?: Timestamp | null; }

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
  const current = useCurrentUser();
  const { user, username, isAdmin } = current;
  const [comments, setComments] = useState<PostComment[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);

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

  return <section id="comments" className="mt-14 scroll-mt-24" aria-labelledby="comments-heading">
    <h2 id="comments-heading" className="text-2xl font-extrabold">Comments {comments.length > 0 && <span className="text-[var(--otaku-muted)]">({comments.length})</span>}</h2>
    <div className="mt-5 space-y-4">
      {comments.length === 0 && <p className="text-[var(--otaku-muted)]">No comments yet. Be the first to share your take!</p>}
      {comments.map((comment) => <div key={comment.id} className="flex gap-3">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[image:var(--otaku-gradient)] text-sm font-bold text-white" aria-hidden="true">{comment.username.slice(0, 2).toUpperCase()}</div>
        <div className="min-w-0 flex-1 rounded-2xl border border-[var(--otaku-border)] bg-[var(--otaku-surface)] px-4 py-3">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <UserLink uid={comment.uid} name={comment.username} />
            <span className="text-[var(--otaku-muted)]">{timeAgo(comment.createdAt)}</span>
            {comment.editedAt && <span className="text-xs text-[var(--otaku-muted)]">(edited)</span>}
            {editingId !== comment.id && <OwnerActions {...permissionsFor(current, comment.uid)} isAdminAction={isAdmin && user?.uid !== comment.uid} onEdit={() => setEditingId(comment.id)} onDelete={() => remove(comment)} report={{ path: `posts/${postId}/comments/${comment.id}`, author: comment.username, excerpt: comment.text, link: `/post/${postId}#comments` }} />}
          </div>
          {editingId === comment.id
            ? <InlineEditor initial={comment.text} onCancel={() => setEditingId(null)} onSave={async (updated) => { await updateDoc(doc(db, "posts", postId, "comments", comment.id), { text: updated, editedAt: serverTimestamp() }); setEditingId(null); }} />
            : <p className="mt-1 whitespace-pre-line break-words leading-7">{comment.text}</p>}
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
