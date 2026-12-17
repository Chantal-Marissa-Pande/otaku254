/** "17 December 2026" style dates, as used in Kenya. */
export function formatDate(value?: number | string) {
  if (!value) return "";
  const date = typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00`) : new Date(Number(value) || value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString("en-KE", { day: "numeric", month: "long", year: "numeric" });
}

export function todayIso() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}
