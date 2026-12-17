import { getApp, getApps, initializeApp } from "firebase/app";
import { browserSessionPersistence, getAuth, setPersistence } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

export const auth = getAuth(app);

/*
 * Keep a login only for the current browser tab session.
 * Firebase's default ("local") persistence keeps users signed in
 * on that browser indefinitely, even after closing it. Session
 * persistence signs the user out when the tab/window is closed,
 * and moves any existing saved login out of long-term storage.
 */
setPersistence(auth, browserSessionPersistence).catch((error) => {
  console.error("Could not set auth persistence", error);
});
export const db = getFirestore(app);
// Video uploads in the weekly community thread. Needs Firebase Storage switched on.
export const storage = getStorage(app);
