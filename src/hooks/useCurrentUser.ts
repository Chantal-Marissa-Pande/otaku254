import { useEffect, useState } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "../firebase";

export interface CurrentUser {
  user: User | null;
  username: string;
  /** role "admin" in users/{uid}: full access to posts, moderation and user roles. */
  isAdmin: boolean;
  ready: boolean;
}

/** The signed-in user, their display name and role. */
export function useCurrentUser(): CurrentUser {
  const [state, setState] = useState<CurrentUser>({ user: auth.currentUser, username: "", isAdmin: false, ready: false });

  useEffect(() => onAuthStateChanged(auth, async (user) => {
    if (!user) { setState({ user: null, username: "", isAdmin: false, ready: true }); return; }
    const fallback = user.displayName || user.email?.split("@")[0] || "Fan";
    setState({ user, username: fallback, isAdmin: false, ready: false });
    try {
      const data = (await getDoc(doc(db, "users", user.uid))).data();
      const username = typeof data?.username === "string" && data.username.trim() ? data.username.trim() : fallback;
      setState({ user, username, isAdmin: data?.role === "admin", ready: true });
    } catch {
      setState({ user, username: fallback, isAdmin: false, ready: true });
    }
  }), []);

  return state;
}

/** Owners can edit their own content; owners and admins can delete it. */
export function permissionsFor(current: CurrentUser, ownerUid?: string) {
  const isOwner = Boolean(current.user && ownerUid && current.user.uid === ownerUid);
  return { canEdit: isOwner, canDelete: isOwner || current.isAdmin };
}
