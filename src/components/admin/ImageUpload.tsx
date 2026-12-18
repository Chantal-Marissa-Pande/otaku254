import { useRef, useState } from "react";

/**
 * Uploads a thumbnail from this device to Firebase Storage (posts/ folder) and
 * hands back its public link. Needs Firebase Storage switched on (Blaze plan)
 * and storage.rules published; until then it explains what's missing.
 */
export default function ImageUpload({ onUploaded }: { onUploaded: (url: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState("");

  const upload = async (file: File) => {
    if (!file.type.startsWith("image/")) { setStatus("Choose an image file."); return; }
    if (file.size > 5 * 1024 * 1024) { setStatus("Images must be under 5 MB."); return; }
    setStatus("Uploading…");
    try {
      // Loaded on demand so the Storage SDK only downloads when an admin uploads.
      const [{ ref, uploadBytes, getDownloadURL }, { storage }] = await Promise.all([import("firebase/storage"), import("../../lib/storage")]);
      const safeName = file.name.toLowerCase().replace(/[^a-z0-9.]+/g, "-").slice(-60);
      const stored = await uploadBytes(ref(storage, `posts/${file.lastModified}-${file.size}-${safeName}`), file, { contentType: file.type });
      onUploaded(await getDownloadURL(stored.ref));
      setStatus("Uploaded ✓");
    } catch (error) {
      console.error(error);
      setStatus("Upload failed. Firebase Storage needs to be switched on, with the latest storage rules published.");
    } finally {
      if (input.current) input.current.value = "";
    }
  };

  return <span className="flex flex-col gap-1">
    <input ref={input} type="file" accept="image/*" className="hidden" onChange={(e) => { const file = e.target.files?.[0]; if (file) upload(file); }} />
    <button type="button" onClick={() => input.current?.click()} disabled={status === "Uploading…"} className="secondary-button whitespace-nowrap">📷 Upload image</button>
    {status && <span className="max-w-xs text-xs text-[var(--otaku-muted)]" role="status">{status}</span>}
  </span>;
}
