export type PostCategory = "Anime" | "Manga" | "K-pop" | "Merch" | "Events";
export const POST_CATEGORIES: PostCategory[] = ["Anime", "Manga", "K-pop", "Merch", "Events"];

export interface Post {
  id: string;
  title: string;
  category: PostCategory;
  description: string;
  content: string;
  image?: string;
  author: string;
  createdAt: number;
  updatedAt?: number;
  tags: string[];
  featured?: boolean;
  readTime?: string;
  /** Posts without a status are treated as published. */
  status?: "draft" | "published";
  /** Scheduled posts: hidden from readers until this time (ms since 1970). */
  publishAt?: number;
  /** Events only: ISO date (YYYY-MM-DD), venue and ticket or info link. */
  eventDate?: string;
  venue?: string;
  ticketUrl?: string;
}
