import { useEffect, useState } from "react";
import { db } from "../firebase";

import {
  collection,
  getDocs,
} from "firebase/firestore";

import type { Post } from "../types/post";
import { isLive } from "../lib/schedule";

/** Published posts, newest first. Pass includeDrafts for the admin page. */
export function usePosts({ includeDrafts = false }: { includeDrafts?: boolean } = {}) {
  const [posts, setPosts] = useState<Post[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const fetchPosts = async () => {
      try {
        const snapshot = await getDocs(
          collection(db, "posts")
        );

        const data = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        })) as Post[];
        const visible = includeDrafts ? data : data.filter((post) => isLive(post));

        // SORT NEWEST FIRST
        visible.sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0));

        setPosts(visible);

      } catch (error) {
        console.error("Error fetching posts:", error);
        setError("We could not load articles right now. Please try again shortly.");
      } finally {
        setLoading(false);
      }
    };

    fetchPosts();
  }, [includeDrafts, reloadKey]);

  return { posts, loading, error, reload: () => setReloadKey((key) => key + 1) };
}
