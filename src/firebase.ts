import { getApp, getApps, initializeApp } from "firebase/app";
import { browserLocalPersistence, browserSessionPersistence, getAuth, setPersistence } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

export const auth = getAuth(app);

/*
 * By default a login lasts only for the current browser tab: closing it signs
 * the user out, which is safer on shared or cyber-cafe computers.
 * "Remember me" at login switches to local persistence, which keeps the user
 * signed in on that device until they log out.
 */
export const REMEMBER_KEY = "otaku-remember-me";
export function rememberedLogin() {
  try { return localStorage.getItem(REMEMBER_KEY) === "1"; } catch { return false; }
}
setPersistence(auth, rememberedLogin() ? browserLocalPersistence : browserSessionPersistence).catch((error) => {
  console.error("Could not set auth persistence", error);
});
export const db = getFirestore(app);