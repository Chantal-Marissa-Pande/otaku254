import { useState } from "react";
import { ReportButton, type ReportTarget } from "./ReportButton";

/** "Edit" / "Delete" links, shown only when the signed-in user may use them. */
export function OwnerActions({ canEdit, canDelete, onEdit, onDelete, isAdminAction, report }: {
  canEdit: boolean; canDelete: boolean; onEdit?: () => void; onDelete: () => void; isAdminAction?: boolean;
  /** Lets signed-in fans flag someone else's content for the admins. */
  report?: ReportTarget;
}) {
  const showReport = Boolean(report) && !canEdit;
  if (!canEdit && !canDelete && !showReport) return null;
  return <span className="ml-auto flex items-center gap-3 text-xs font-semibold">
    {showReport && report && <ReportButton target={report} />}
    {canEdit && onEdit && <button onClick={onEdit} className="text-[var(--otaku-accent)] hover:underline">Edit</button>}
    {canDelete && <button onClick={onDelete} className="text-red-500 hover:underline" title={isAdminAction ? "Delete as admin" : undefined}>{isAdminAction ? "Delete (admin)" : "Delete"}</button>}
  </span>;
}

/** A small editor for text the user already posted. */
export function InlineEditor({ initial, maxLength = 1000, onSave, onCancel }: {
  initial: string; maxLength?: number; onSave: (text: string) => Promise<void>; onCancel: () => void;
}) {
  const [text, setText] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const save = async () => {
    if (!text.trim() || saving) return;
    setSaving(true); setError("");
    try { await onSave(text.trim()); } catch (saveError) { console.error(saveError); setError("Couldn't save your changes. Please try again."); setSaving(false); }
  };
  return <div className="mt-2">
    <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={maxLength} rows={3} className="form-field" aria-label="Edit text" autoFocus />
    <div className="mt-2 flex items-center gap-2">
      <button onClick={save} disabled={!text.trim() || saving} className="primary-action min-h-0 px-4 py-1.5 text-sm">{saving ? "Saving…" : "Save"}</button>
      <button onClick={onCancel} className="text-sm font-semibold text-[var(--otaku-muted)] hover:underline">Cancel</button>
      {error && <span className="text-sm text-red-500">{error}</span>}
    </div>
  </div>;
}
