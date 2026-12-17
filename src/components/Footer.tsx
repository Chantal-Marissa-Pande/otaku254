import { Link } from "react-router-dom";

const links = [["Anime", "/anime"], ["Manga", "/manga"], ["K-pop", "/kpop"], ["Merch", "/merch"], ["Events", "/events"], ["Community", "/community"], ["About", "/about"]] as const;

export default function Footer() {
  return (
    <footer className="border-t border-[var(--otaku-border)] bg-[var(--otaku-surface)] px-6 py-8 text-center text-sm text-[var(--otaku-muted)]">
      <nav aria-label="Footer" className="mb-4 flex flex-wrap justify-center gap-x-5 gap-y-2">
        {links.map(([label, to]) => <Link key={to} to={to} className="font-semibold hover:text-[var(--otaku-accent)]">{label}</Link>)}
      </nav>
      <span className="gradient-heading font-extrabold">Otaku254</span> · Anime · Manga · K-pop · Made in Nairobi 🇰🇪 · © {new Date().getFullYear()}
    </footer>
  );
}
