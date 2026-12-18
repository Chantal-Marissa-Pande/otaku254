import { lazy, Suspense, useEffect } from "react";
import {
  Routes,
  Route,
  useLocation,
} from "react-router-dom";

import {
  onAuthStateChanged,
} from "firebase/auth";

import {
  doc,
  getDoc,
} from "firebase/firestore";

import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
const Chatbot = lazy(() => import("./components/Chatbot"));
import InstallPrompt from "./components/InstallPrompt";
import { Analytics } from "@vercel/analytics/react";

import Home from "./pages/Home";
const Anime = lazy(() => import("./pages/Anime"));
const Manga = lazy(() => import("./pages/Manga"));
const Kpop = lazy(() => import("./pages/Kpop"));
const Merch = lazy(() => import("./pages/Merch"));
const Events = lazy(() => import("./pages/Events"));
const About = lazy(() => import("./pages/About"));
const PostPage = lazy(() => import("./pages/PostPage"));
const TagPage = lazy(() => import("./pages/TagPage"));
const FanProfile = lazy(() => import("./pages/FanProfile"));
const Admin = lazy(() => import("./pages/Admin"));
const Register = lazy(() => import("./pages/Register"));
const Login = lazy(() => import("./pages/Login"));
const Community = lazy(() => import("./pages/Community"));
const Profile = lazy(() => import("./pages/Profile"));
const Settings = lazy(() => import("./pages/Settings"));

import ProtectedRoute from "./components/ProtectedRoute";

import { auth, db } from "./firebase";

type Theme = "dark" | "light" | "system";

/*
 * Apply the user's selected theme.
 */
function applyUserTheme(theme: Theme) {
  const root = document.documentElement;

  let actualTheme: "dark" | "light";

  if (theme === "system") {
    const prefersDark = window.matchMedia(
      "(prefers-color-scheme: dark)"
    ).matches;

    actualTheme = prefersDark ? "dark" : "light";
  } else {
    actualTheme = theme;
  }

  /*
   * Store the actual theme being displayed.
   */
  root.setAttribute(
    "data-theme",
    actualTheme
  );

  /*
   * Store the user's selected option.
   */
  root.setAttribute(
    "data-theme-choice",
    theme
  );

  /*
   * IMPORTANT:
   *
   * Tailwind's dark: classes depend on
   * the "dark" class being present on <html>.
   *
   * Without this, classes such as:
   *
   * dark:bg-[#171725]
   * dark:text-white
   * dark:border-gray-800
   *
   * will not activate.
   */
  root.classList.toggle(
    "dark",
    actualTheme === "dark"
  );
}

export default function App() {
  const location = useLocation();

  /*
   * Load saved theme whenever
   * authentication changes.
   */
  useEffect(() => {
    const unsubscribe =
      onAuthStateChanged(
        auth,
        async (user) => {
          /*
           * Not logged in:
           * use dark mode by default.
           */
          if (!user) {
            const guestTheme = localStorage.getItem("otaku-theme");
            applyUserTheme(guestTheme === "light" ? "light" : "dark");
            return;
          }

          try {
            const userRef = doc(
              db,
              "users",
              user.uid
            );

            const userSnapshot =
              await getDoc(userRef);

            if (userSnapshot.exists()) {
              const data =
                userSnapshot.data();

              const savedTheme =
                (data.theme as Theme) ??
                "dark";

              applyUserTheme(
                savedTheme
              );
            } else {
              applyUserTheme("dark");
            }
          } catch (error) {
            console.error(
              "Error loading user theme:",
              error
            );

            applyUserTheme("dark");
          }
        }
      );

    return () => unsubscribe();
  }, []);

  /*
   * Listen for operating system
   * theme changes.
   *
   * This only affects users who
   * selected "system".
   */
  useEffect(() => {
    const mediaQuery =
      window.matchMedia(
        "(prefers-color-scheme: dark)"
      );

    const handleSystemThemeChange =
      () => {
        const selectedTheme =
          document.documentElement.getAttribute(
            "data-theme-choice"
          );

        if (
          selectedTheme !== "system"
        ) {
          return;
        }

        const actualTheme =
          mediaQuery.matches
            ? "dark"
            : "light";

        document.documentElement.setAttribute(
          "data-theme",
          actualTheme
        );

        /*
         * Keep Tailwind's dark variant
         * synchronized as well.
         */
        document.documentElement.classList.toggle(
          "dark",
          actualTheme === "dark"
        );
      };

    mediaQuery.addEventListener(
      "change",
      handleSystemThemeChange
    );

    return () => {
      mediaQuery.removeEventListener(
        "change",
        handleSystemThemeChange
      );
    };
  }, []);

  /*
   * Hide chatbot on authentication pages.
   */
  const hideChatbot =
    location.pathname === "/login" ||
    location.pathname === "/register";

  return (
    <div className="otaku-app flex flex-col min-h-screen bg-white text-gray-900 transition-colors duration-300 dark:bg-[#0f0f1a] dark:text-white">

      <Navbar />

      <main className="flex-grow">
        {/* Pages other than Home load only when first opened, to keep the first visit light on mobile data. */}
        <Suspense fallback={<div className="page-shell"><div className="mx-auto max-w-3xl space-y-4" role="status" aria-label="Loading"><div className="skeleton h-10 w-2/3" /><div className="skeleton h-4 w-full" /><div className="skeleton h-4 w-5/6" /></div></div>}>
        <Routes>

          {/* PUBLIC PAGES */}

          <Route
            path="/"
            element={<Home />}
          />

          <Route
            path="/anime"
            element={<Anime />}
          />

          <Route
            path="/manga"
            element={<Manga />}
          />

          <Route
            path="/kpop"
            element={<Kpop />}
          />

          <Route
            path="/merch"
            element={<Merch />}
          />

          <Route
            path="/events"
            element={<Events />}
          />

          <Route
            path="/about"
            element={<About />}
          />

          <Route
            path="/post/:id"
            element={<PostPage />}
          />

          <Route
            path="/tag/:tag"
            element={<TagPage />}
          />

          <Route
            path="/community"
            element={<Community />}
          />

          <Route
            path="/u/:uid"
            element={<FanProfile />}
          />

          {/* AUTHENTICATION */}

          <Route
            path="/login"
            element={<Login />}
          />

          <Route
            path="/register"
            element={<Register />}
          />

          {/* USER PAGES */}

          <Route
            path="/profile"
            element={<Profile />}
          />

          <Route
            path="/settings"
            element={<Settings />}
          />

          {/* ADMIN */}

          <Route
            path="/admin"
            element={
              <ProtectedRoute>
                <Admin />
              </ProtectedRoute>
            }
          />

        </Routes>
        </Suspense>
      </main>

      <InstallPrompt />
      {/* Page views for the Vercel dashboard (Analytics tab); no cookies. */}
      <Analytics />

      {!hideChatbot && (
        <Suspense fallback={null}>
          <Chatbot />
        </Suspense>
      )}

      <Footer />

    </div>
  );
}
