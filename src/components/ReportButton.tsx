import { useState } from "react";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { auth, db } from "../firebase";

export interface ReportTarget {
  /** Firestore path of the reported item, e.g. communityPosts/abc/comments/xyz. */
  path: string;
  /** Who wrote it and what it says, so admins can judge without opening it. */
  author: string;
  excerpt: string;
  /** Where admins can see it on the site. */
  link: string;
}

const REASONS = ["Spam or scam", "Hateful or bullying", "Sexual content", "Spoilers without warning", "Copyright (not their video or photo)", "Something else"];

/** "Report" link: signed-in fans pick a reason; the report goes to the admin panel. */
export function ReportButton({ target }: { target: ReportTarget }) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");

  if (!auth.currentUser) return null;
  if (state === "sent") return <span className="text-[var(--otaku-muted)]">Reported, thanks</span>;

  const send = async (reason: string) => {
    const user = auth.currentUser;
    if (!user) return;
    setState("sending");
    try {
      await addDoc(collection(db, "reports"), {
        path: target.path,
        author: target.author.slice(0, 60),
        excerpt: target.excerpt.slice(0, 300),
        link: target.link.slice(0, 300),
        reason,
        reporterUid: user.uid,
        status: "open",
        createdAt: serverTimestamp(),
      });
      setState("sent");
      setOpen(false);
    } catch (error) {
      console.error(error);
      setState("error");
    }
  };

  return <span className="relative">
    <button onClick={() => setOpen((value) => !value)} className="text-[var(--otaku-muted)] hover:underline" aria-expanded={open}>
      {state === "error" ? "Report (try again)" : "Report"}
    </button>
    {open && <span role="menu" className="absolute right-0 top-6 z-20 flex w-60 flex-col rounded-2xl border border-[var(--otaku-border)] bg-[var(--otaku-surface)] p-2 text-left shadow-2xl">
      <span className="px-3 py-2 text-[var(--otaku-muted)]">What's wrong with it?</span>
      {REASONS.map((reason) => <button key={reason} role="menuitem" disabled={state === "sending"} onClick={() => send(reason)} className="rounded-xl px-3 py-2 text-left hover:bg-purple-500/10">{reason}</button>)}
    </span>}
  </span>;
}
