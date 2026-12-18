import { arrayRemove, arrayUnion, doc, setDoc } from "firebase/firestore";
import { auth, db } from "../firebase";

/*
 * Public fan profiles: profiles/{uid}. Unlike users/{uid} (which holds the
 * email and role), everything here can be seen by anyone.
 */
export interface PublicProfile {
  username?: string;
  bio?: string;
  fandoms?: string[];
  /** Events (post ids) the fan tapped "I'm going" on while signed in. */
  going?: string[];
  joinedAt?: number;
}

export const FANDOMS = [
  { id: "otaku", label: "Otaku", emoji: "🍥" },
  { id: "army", label: "ARMY", emoji: "💜" },
  { id: "blink", label: "BLINK", emoji: "🖤" },
  { id: "stay", label: "STAY", emoji: "🐺" },
  { id: "once", label: "ONCE", emoji: "🍭" },
  { id: "manga", label: "Manga reader", emoji: "📚" },
  { id: "cosplay", label: "Cosplayer", emoji: "🎭" },
  { id: "collector", label: "Collector", emoji: "🛍️" },
  { id: "gamer", label: "Gamer", emoji: "🎮" },
  { id: "artist", label: "Fan artist", emoji: "🎨" },
];

/** Adds or removes an event from the signed-in fan's public profile. */
export async function setGoingOnProfile(postId: string, going: boolean) {
  const user = auth.currentUser;
  if (!user) return;
  try {
    await setDoc(doc(db, "profiles", user.uid), { going: going ? arrayUnion(postId) : arrayRemove(postId) }, { merge: true });
  } catch (error) {
    console.warn("Could not update profile events", error);
  }
}
