import type { Post } from "../types/post";

/** Scheduled posts stay hidden until their publish time; drafts stay hidden until published. */
export function isScheduled(post: Pick<Post, "publishAt">, now = Date.now()) {
  return Boolean(post.publishAt && post.publishAt > now);
}

export function isLive(post: Pick<Post, "status" | "publishAt">, now = Date.now()) {
  return post.status !== "draft" && !isScheduled(post, now);
}
