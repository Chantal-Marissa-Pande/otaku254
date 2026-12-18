import { useEffect, useState } from "react";
import { collection, deleteDoc, doc, getDocs, query, updateDoc, where } from "firebase/firestore";
import { db } from "../../firebase";

interface Report { id: string; path: string; author: string; excerpt: string; link: string; reason: string; createdAt?: { toDate(): Date }; }

/** Open reports from fans. Admins remove the content or dismiss the report. */
export default function AdminReports() {
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    // Sorted here rather than in the query, so no extra Firestore index is needed.
    getDocs(query(collection(db, "reports"), where("status", "==", "open")))
      .then((snapshot) => setReports(snapshot.docs.map((item) => ({ id: item.id, ...item.data() }) as Report)
        .sort((a, b) => (b.createdAt?.toDate().getTime() || 0) - (a.createdAt?.toDate().getTime() || 0))))
      .catch((loadError) => { console.error(loadError); setError("Could not load reports. Check the latest Firestore rules are published."); })
      .finally(() => setLoading(false));
  }, []);

  const close = async (report: Report, removeContent: boolean) => {
    if (removeContent && !window.confirm(`Delete this from ${report.author}? This cannot be undone.`)) return;
    setBusyId(report.id);
    try {
      if (removeContent) await deleteDoc(doc(db, report.path)).catch((deleteError) => {
        // Already gone is fine; anything else stops here.
        if (deleteError?.code !== "not-found") throw deleteError;
      });
      // Every open report about the same item is settled together.
      const same = reports.filter((item) => item.path === report.path);
      await Promise.all(same.map((item) => updateDoc(doc(db, "reports", item.id), { status: removeContent ? "removed" : "dismissed" })));
      setReports((current) => current.filter((item) => item.path !== report.path));
    } catch (closeError) {
      console.error(closeError);
      setError("Could not update the report. Check that you are signed in as an admin.");
    } finally {
      setBusyId(null);
    }
  };

  // One row per reported item, with every reason fans gave.
  const grouped = Object.values(reports.reduce<Record<string, { report: Report; reasons: string[] }>>((groups, report) => {
    const group = groups[report.path] ||= { report, reasons: [] };
    group.reasons.push(report.reason);
    return groups;
  }, {}));

  return <section className="mt-12" aria-labelledby="reports-heading">
    <h2 id="reports-heading" className="mb-4 text-xl font-extrabold">Reports from fans ({grouped.length})</h2>
    {loading && <div className="empty-state">Loading reports…</div>}
    {error && <p className="text-red-500">{error}</p>}
    {!loading && !error && grouped.length === 0 && <div className="empty-state">Nothing reported. 🎉</div>}
    <ul className="space-y-3">
      {grouped.map(({ report, reasons }) => <li key={report.path} className="theme-card rounded-2xl border border-[var(--otaku-border)] p-4">
        <p className="text-sm font-semibold text-amber-600 dark:text-amber-400">{reasons.length > 1 ? `${reasons.length} reports: ` : ""}{[...new Set(reasons)].join(", ")}</p>
        <p className="mt-2 whitespace-pre-line break-words"><span className="font-bold">{report.author}:</span> {report.excerpt}</p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <a href={report.link} target="_blank" rel="noreferrer" className="text-sm font-semibold text-[var(--otaku-accent)]">See it on the site</a>
          <button disabled={busyId === report.id} onClick={() => close(report, false)} className="secondary-button">Keep it (dismiss)</button>
          <button disabled={busyId === report.id} onClick={() => close(report, true)} className="rounded-full border border-red-400/40 px-4 py-2 text-sm font-semibold text-red-500 hover:bg-red-500/10">Delete it</button>
        </div>
      </li>)}
    </ul>
  </section>;
}
