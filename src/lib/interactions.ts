import { useEffect, useState } from "react";
import { doc, increment, onSnapshot, setDoc } from "firebase/firestore";
import { db } from "../firebase";

/*
 * Reader interactions (emoji reactions, poll votes, "I'm going") are plain
 * counters in one Firestore document per post: postStats/{postId}.
 * Each change moves one counter up or down by one, which the Firestore rules
 * in firestore.interactive.rules enforce. What this browser picked is kept in
 * localStorage, so readers don't need an account to react or vote.
 */
export type PostStats = Record<string, number>;

export function usePostStats(postId?: string) {
  const [stats, setStats] = useState<PostStats>({});
  useEffect(() => {
    if (!postId) return;
    return onSnapshot(
      doc(db, "postStats", postId),
      (snapshot) => setStats((snapshot.data() as PostStats) || {}),
      (error) => console.warn("Could not load reactions:", error.message),
    );
  }, [postId]);
  return stats;
}

export async function bumpStat(postId: string, key: string, by: 1 | -1) {
  try {
    await setDoc(doc(db, "postStats", postId), { [key]: increment(by) }, { merge: true });
  } catch (error) {
    console.warn("Could not save interaction:", error);
  }
}

/** A value saved in localStorage as JSON, shared by the interactive widgets. */
export function useLocalState<T>(key: string, fallback: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const saved = localStorage.getItem(key);
      return saved ? (JSON.parse(saved) as T) : fallback;
    } catch { return fallback; }
  });
  const update = (next: T | ((current: T) => T)) => {
    setValue((current) => {
      const value = typeof next === "function" ? (next as (current: T) => T)(current) : next;
      try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage blocked */ }
      return value;
    });
  };
  return [value, update] as const;
}

/** Opens Otaku AI with a question filled in. With send, it asks straight away. */
export function askOtakuAI(text: string, send = false) {
  window.dispatchEvent(new CustomEvent("otaku-ai:ask", { detail: { text, send } }));
}
