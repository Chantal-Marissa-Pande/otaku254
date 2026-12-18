import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import UserLink from "../UserLink";
import { addDoc, collection, deleteDoc, doc, limit, onSnapshot, orderBy, query, serverTimestamp, updateDoc, type Timestamp } from "firebase/firestore";
import { deleteObject, getDownloadURL, ref, uploadBytesResumable } from "firebase/storage";
import { db } from "../../firebase";
import { storage } from "../../lib/storage";
import { permissionsFor, useCurrentUser } from "../../hooks/useCurrentUser";
import { InlineEditor, OwnerActions } from "../OwnerActions";
import { weeklyThread } from "../../lib/weekly";
import { formatDate } from "../../lib/dates";
import { LiteTrailer, SourceCredit } from "../article/Widgets";
import { isValidCreditLink } from "../../lib/social";

const MAX_VIDEO_MB = 50;

interface Reply {
  id: string; uid: string; username: string; text: string;
  videoUrl?: string; videoPath?: string; videoLink?: string;
  /** "own" if the fan made it, otherwise the creator's or organiser's social link. */
  videoBy?: "own" | "credited"; creditLink?: string;
  createdAt?: Timestamp | null; editedAt?: Timestamp | null;
}

function timeAgo(value?: Timestamp | null) {
  if (!value?.toDate) return "Just now";
  const minutes = Math.max(0, (Date.now() - value.toDate().getTime()) / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${Math.floor(minutes)}m ago`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h ago`;
  return `${Math.floor(minutes / 1440)}d ago`;
}

const isYouTube = (url: string) => /youtu\.?be/.test(url);

function VideoLink({ url }: { url: string }) {
  if (isYouTube(url)) return <LiteTrailer url={url} />;
  const site = (() => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return "video"; } })();
  return <a href={url} target="_blank" rel="noreferrer nofollow" className="mt-3 inline-flex items-center gap-2 rounded-xl border border-[var(--otaku-border)] px-4 py-2 text-sm font-bold text-[var(--otaku-accent)] hover:border-[var(--otaku-accent)]">▶ Watch on {site} ↗</a>;
}

function UploadedVideo({ url }: { url: string }) {
  // preload="none": nothing downloads until the reader taps play, to save data.
  return <div className="mt-3">
    <video src={url} controls preload="none" playsInline className="max-h-[28rem] w-full rounded-2xl bg-black" />
    <p className="mt-1 text-xs text-[var(--otaku-muted)]">Tap play to load the video (uses data)</p>
  </div>;
}

export default function WeeklyThread() {
  const [weeksAgo, setWeeksAgo] = useState(0);
  const thread = weeklyThread(weeksAgo);
  const isCurrent = weeksAgo === 0;

  const current = useCurrentUser();
  const { user, username, isAdmin } = current;
  const [editingId, setEditingId] = useState<string | null>(null);
  const [replies, setReplies] = useState<Reply[]>([]);
  const [text, setText] = useState("");
  const [link, setLink] = useState("");
  const [videoBy, setVideoBy] = useState<"own" | "credited" | "">("");
  const [credit, setCredit] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const fileInput = useRef<HTMLInputElement | null>(null);

  useEffect(() => onSnapshot(
    query(collection(db, "weeklyThreads", thread.id, "replies"), orderBy("createdAt", "desc"), limit(100)),
    (snapshot) => setReplies(snapshot.docs.map((item) => ({ id: item.id, ...item.data() }) as Reply)),
    (snapshotError) => console.warn("Could not load the weekly thread:", snapshotError.message),
  ), [thread.id]);

  // Article "discuss" links point at /community#weekly.
  useEffect(() => {
    if (window.location.hash === "#weekly") document.getElementById("weekly")?.scrollIntoView({ behavior: "smooth" });
  }, []);

  const pickFile = (picked?: File | null) => {
    setError("");
    if (!picked) { setFile(null); return; }
    if (!picked.type.startsWith("video/")) { setError("That file isn't a video."); return; }
    if (picked.size > MAX_VIDEO_MB * 1024 * 1024) { setError(`Videos can be up to ${MAX_VIDEO_MB} MB. Try a shorter clip, or paste a YouTube or TikTok link instead.`); return; }
    setFile(picked);
  };

  const cleanLink = link.trim();
  const linkOk = !cleanLink || /^https:\/\/\S+$/.test(cleanLink);
  const hasVideo = Boolean(file || cleanLink);
  const cleanCredit = credit.trim();
  const creditOk = !hasVideo || videoBy === "own" || (videoBy === "credited" && isValidCreditLink(cleanCredit));
  const canSend = Boolean(user) && (text.trim() || hasVideo) && linkOk && creditOk && progress === null;

  const send = async () => {
    if (!user || !canSend) return;
    setError("");
    let videoUrl: string | undefined;
    let videoPath: string | undefined;
    try {
      if (file) {
        videoPath = `weekly/${thread.id}/${user.uid}/${file.lastModified}-${file.size}-${file.name.replace(/[^\w.-]+/g, "_")}`;
        const task = uploadBytesResumable(ref(storage, videoPath), file, { contentType: file.type });
        setProgress(0);
        await new Promise<void>((resolve, reject) => task.on("state_changed",
          (snap) => setProgress(Math.round((snap.bytesTransferred / snap.totalBytes) * 100)), reject, () => resolve()));
        videoUrl = await getDownloadURL(task.snapshot.ref);
      }
      await addDoc(collection(db, "weeklyThreads", thread.id, "replies"), {
        uid: user.uid, username, text: text.trim().slice(0, 1000),
        ...(videoUrl ? { videoUrl, videoPath } : {}),
        ...(cleanLink ? { videoLink: cleanLink } : {}),
        ...(hasVideo ? { videoBy, ...(videoBy === "credited" ? { creditLink: cleanCredit } : {}) } : {}),
        createdAt: serverTimestamp(),
      });
      setText(""); setLink(""); setFile(null); setVideoBy(""); setCredit("");
      if (fileInput.current) fileInput.current.value = "";
    } catch (sendError) {
      console.error(sendError);
      const code = (sendError as { code?: string }).code || "";
      setError(code.startsWith("storage/")
        ? "The video couldn't be uploaded. Video uploads may not be switched on yet. Paste a YouTube or TikTok link instead."
        : "Your reply didn't go through. Please try again.");
    } finally { setProgress(null); }
  };

  const remove = async (reply: Reply) => {
    if (!window.confirm("Delete this reply?")) return;
    try {
      await deleteDoc(doc(db, "weeklyThreads", thread.id, "replies", reply.id));
      if (reply.videoPath) await deleteObject(ref(storage, reply.videoPath)).catch(() => undefined);
    } catch (deleteError) { console.error(deleteError); }
  };

  return <section id="weekly" className="theme-card mb-10 scroll-mt-24 overflow-hidden rounded-3xl border border-[var(--otaku-border)]" aria-labelledby="weekly-heading">
    <div className="bg-[image:var(--otaku-gradient)] p-6 text-white">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-extrabold uppercase tracking-widest">📌 {isCurrent ? "Thread of the week" : `Week of ${formatDate(thread.startsOn)}`}</span>
        {weeklyThread(1).startsOn >= "2026-12-14" && <label className="text-xs font-semibold">
          <span className="sr-only">Choose a week</span>
          <select value={weeksAgo} onChange={(e) => setWeeksAgo(Number(e.target.value))} className="rounded-full border-0 bg-white/20 px-3 py-1 text-white [&>option]:text-black">
            {[0, 1, 2, 3, 4, 5].filter((weeks) => weeklyThread(weeks).startsOn >= "2026-12-14").map((weeks) => <option key={weeks} value={weeks}>{weeks === 0 ? "This week" : weeks === 1 ? "Last week" : `${weeks} weeks ago`}</option>)}
          </select>
        </label>}
      </div>
      <h2 id="weekly-heading" className="mt-3 text-2xl font-black sm:text-3xl">{thread.emoji} {thread.title}</h2>
      <p className="mt-2 max-w-2xl text-white/90">{thread.prompt}</p>
      <p className="mt-3 text-xs font-semibold text-white/80">{replies.length} {replies.length === 1 ? "reply" : "replies"}{isCurrent && " · a new topic opens every Monday"}</p>
    </div>

    <div className="p-5 sm:p-6">
      {isCurrent && (user
        ? <div className="space-y-3">
            <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} rows={3} className="form-field" placeholder={`Reply as ${username}…`} aria-label="Your reply" />
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--otaku-border)] px-4 py-3 text-sm font-semibold hover:border-[var(--otaku-accent)]">
                🎬 {file ? `${file.name.slice(0, 28)} (${(file.size / 1048576).toFixed(1)} MB)` : `Upload a video (up to ${MAX_VIDEO_MB} MB)`}
                <input ref={fileInput} type="file" accept="video/*" className="sr-only" onChange={(e) => pickFile(e.target.files?.[0])} />
              </label>
              <input value={link} onChange={(e) => setLink(e.target.value)} className="form-field" placeholder="…or paste a YouTube / TikTok / Instagram link" aria-label="Video link" />
            </div>
            {!linkOk && <p className="text-sm text-red-500">Links need to start with https://</p>}
            {hasVideo && <fieldset className="rounded-xl border border-[var(--otaku-border)] p-4">
              <legend className="px-1 text-sm font-bold">Who made this video?</legend>
              <div className="flex flex-wrap gap-4 text-sm">
                <label className="flex items-center gap-2"><input type="radio" name="video-by" checked={videoBy === "own"} onChange={() => setVideoBy("own")} /> I made it</label>
                <label className="flex items-center gap-2"><input type="radio" name="video-by" checked={videoBy === "credited"} onChange={() => setVideoBy("credited")} /> A creator or event organiser</label>
              </div>
              {videoBy === "credited" && <>
                <input value={credit} onChange={(e) => setCredit(e.target.value)} className="form-field mt-3" placeholder="Their Instagram, TikTok, YouTube or X link, e.g. https://instagram.com/otamatsuri" aria-label="Creator's social link" />
                <p className="mt-2 text-xs text-[var(--otaku-muted)]">{cleanCredit && !isValidCreditLink(cleanCredit) ? <span className="text-red-500">Paste the full link to their account or original post, starting with https://</span> : "We show this as a credit so fans can find the original. Only share it if they allow reposts."}</p>
              </>}
              {!videoBy && <p className="mt-2 text-xs text-[var(--otaku-muted)]">Pick one so we can credit the right person.</p>}
            </fieldset>}
            {file && <button type="button" onClick={() => { setFile(null); if (fileInput.current) fileInput.current.value = ""; }} className="text-sm font-semibold text-[var(--otaku-muted)] hover:underline">Remove video</button>}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-[var(--otaku-muted)]">Only share videos you made, or credit the creator.</span>
              <button onClick={send} disabled={!canSend} className="primary-action min-h-0 px-5 py-2">{progress !== null ? `Uploading ${progress}%…` : "Post reply"}</button>
            </div>
            {error && <p className="text-sm text-red-500" role="alert">{error}</p>}
          </div>
        : <p className="rounded-2xl border border-dashed border-[var(--otaku-border)] p-5 text-center text-[var(--otaku-muted)]"><Link to="/login" className="font-bold text-[var(--otaku-accent)]">Log in</Link> or <Link to="/register" className="font-bold text-[var(--otaku-accent)]">join Otaku254</Link> to reply.</p>)}

      <div className="mt-6 space-y-5">
        {replies.length === 0 && <p className="text-center text-[var(--otaku-muted)]">{isCurrent ? "No replies yet. Start it off!" : "No replies that week."}</p>}
        {replies.map((reply) => <article key={reply.id} className="flex gap-3">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[image:var(--otaku-gradient)] text-sm font-bold text-white" aria-hidden="true">{reply.username.slice(0, 2).toUpperCase()}</div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <UserLink uid={reply.uid} name={reply.username} />
              <span className="text-[var(--otaku-muted)]">{timeAgo(reply.createdAt)}</span>
              {reply.editedAt && <span className="text-xs text-[var(--otaku-muted)]">(edited)</span>}
              {editingId !== reply.id && <OwnerActions {...permissionsFor(current, reply.uid)} isAdminAction={isAdmin && user?.uid !== reply.uid} onEdit={() => setEditingId(reply.id)} onDelete={() => remove(reply)} report={{ path: `weeklyThreads/${thread.id}/replies/${reply.id}`, author: reply.username, excerpt: reply.text || reply.videoLink || "(video)", link: "/community#weekly" }} />}
            </div>
            {editingId === reply.id
              ? <InlineEditor initial={reply.text || ""} onCancel={() => setEditingId(null)} onSave={async (updated) => { await updateDoc(doc(db, "weeklyThreads", thread.id, "replies", reply.id), { text: updated, editedAt: serverTimestamp() }); setEditingId(null); }} />
              : reply.text && <p className="mt-1 whitespace-pre-line break-words leading-7">{reply.text}</p>}
            {reply.videoUrl && <UploadedVideo url={reply.videoUrl} />}
            {reply.videoLink && <VideoLink url={reply.videoLink} />}
            {reply.videoBy === "credited" && <SourceCredit url={reply.creditLink} label="Video by" />}
            {reply.videoBy === "own" && (reply.videoUrl || reply.videoLink) && <p className="mt-2 text-xs font-semibold text-[var(--otaku-muted)]">🎬 Original video by {reply.username}</p>}
          </div>
        </article>)}
      </div>
    </div>
  </section>;
}
