import { useEffect, useMemo, useState } from "react";
import { collection, doc, getDocs, updateDoc } from "firebase/firestore";
import { db } from "../../firebase";
import { useCurrentUser } from "../../hooks/useCurrentUser";
import { formatDate } from "../../lib/dates";

type Role = "user" | "admin";
interface Member { id: string; username: string; email: string; role: Role; createdAt?: number; }

/**
 * Admins can see every member and switch them between "user" and "admin".
 * Admins can't change their own role here, so the site can't lose its last admin by accident.
 */
export default function AdminUsers() {
  const { user } = useCurrentUser();
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    getDocs(collection(db, "users"))
      .then((snapshot) => setMembers(snapshot.docs.map((item) => {
        const data = item.data();
        const member: Member = { id: item.id, username: data.username || "(no username)", email: data.email || "", role: data.role === "admin" ? "admin" : "user", createdAt: typeof data.createdAt === "number" ? data.createdAt : undefined };
        return member;
      }).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))))
      .catch((loadError) => { console.error(loadError); setError("Could not load members. Check the Firestore rules are published."); })
      .finally(() => setLoading(false));
  }, []);

  const listed = useMemo(() => {
    const query = filter.trim().toLowerCase();
    return query ? members.filter((member) => `${member.username} ${member.email}`.toLowerCase().includes(query)) : members;
  }, [filter, members]);

  const setRole = async (member: Member, role: Role) => {
    if (role === "admin" && !window.confirm(`Make ${member.username} an admin? Admins can edit and delete all posts, moderate the community and change roles.`)) return;
    setBusyId(member.id);
    try {
      await updateDoc(doc(db, "users", member.id), { role });
      setMembers((current) => current.map((item) => item.id === member.id ? { ...item, role } : item));
    } catch (updateError) {
      console.error(updateError);
      setError(`Could not change ${member.username}'s role.`);
    } finally { setBusyId(null); }
  };

  const admins = members.filter((member) => member.role === "admin").length;

  return <section className="mt-12">
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 className="text-xl font-extrabold">Members and roles ({members.length})</h2>
        <p className="text-sm text-[var(--otaku-muted)]">{admins} admin{admins === 1 ? "" : "s"}. Users can post, comment, react and edit or delete their own content. Admins can do everything.</p>
      </div>
      <input value={filter} onChange={(e) => setFilter(e.target.value)} className="form-field max-w-xs" placeholder="Search by name or email" aria-label="Search members" />
    </div>
    {loading && <div className="empty-state">Loading members…</div>}
    {error && <p className="mb-3 text-red-500" role="alert">{error}</p>}
    <ul className="space-y-3">
      {listed.map((member) => {
        const isMe = member.id === user?.uid;
        return <li key={member.id} className="theme-card flex flex-wrap items-center gap-3 rounded-2xl border border-[var(--otaku-border)] p-4">
          <div className="min-w-0 flex-1">
            <p className="truncate font-bold">{member.username}{isMe && " (you)"}</p>
            <p className="truncate text-sm text-[var(--otaku-muted)]">{member.email}{member.createdAt && ` · joined ${formatDate(member.createdAt)}`}</p>
          </div>
          <span className={`rounded-full px-3 py-1 text-xs font-bold ${member.role === "admin" ? "bg-[image:var(--otaku-gradient)] text-white" : "bg-purple-500/10 text-[var(--otaku-accent)]"}`}>{member.role}</span>
          {!isMe && (member.role === "admin"
            ? <button disabled={busyId === member.id} onClick={() => setRole(member, "user")} className="secondary-button">Make user</button>
            : <button disabled={busyId === member.id} onClick={() => setRole(member, "admin")} className="secondary-button">Make admin</button>)}
        </li>;
      })}
    </ul>
  </section>;
}
