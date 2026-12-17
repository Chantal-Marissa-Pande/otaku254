import { useEffect, useState, type PropsWithChildren } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { Navigate } from "react-router-dom";
import { auth, db } from "../firebase";

type Access = "loading" | "signed-out" | "not-admin" | "admin";

/**
 * Only users whose users/{uid} document has role "admin" can open the page.
 * Firestore security rules must enforce the same thing for writes.
 */
export default function ProtectedRoute({ children }: PropsWithChildren) {
  const [access, setAccess] = useState<Access>("loading");

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (!currentUser) { setAccess("signed-out"); return; }
      try {
        const snapshot = await getDoc(doc(db, "users", currentUser.uid));
        setAccess(snapshot.data()?.role === "admin" ? "admin" : "not-admin");
      } catch (error) {
        console.error("Error checking admin role:", error);
        setAccess("not-admin");
      }
    });
    return () => unsubscribe();
  }, []);

  if (access === "loading") return <div className="page-shell"><div className="empty-state mx-auto max-w-3xl">Checking access…</div></div>;
  if (access === "signed-out") return <Navigate to="/login" replace />;
  if (access === "not-admin") return <div className="page-shell"><div className="empty-state mx-auto max-w-3xl">This page is for Otaku254 editors only.</div></div>;
  return children;
}
