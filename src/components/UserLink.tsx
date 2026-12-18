import { Link } from "react-router-dom";

/** A fan's name, linking to their public profile with badges. */
export default function UserLink({ uid, name, className = "font-bold" }: { uid?: string; name: string; className?: string }) {
  if (!uid) return <span className={className}>{name}</span>;
  return <Link to={`/u/${uid}`} className={`${className} hover:text-[var(--otaku-accent)] hover:underline`}>{name}</Link>;
}
