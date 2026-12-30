/** Local YYYY-MM-DD helpers */
export function toYmd(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function parseYmd(value) {
  if (!value || typeof value !== "string") return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatRangeLabel(startDate, endDate) {
  const start = parseYmd(startDate);
  const end = parseYmd(endDate);
  if (!start || !end) return "";
  const fmt = (d) => d.toLocaleDateString("en-IN", { month: "short", day: "numeric" });
  const sameYear = start.getFullYear() === end.getFullYear();
  return sameYear
    ? `${fmt(start)} – ${fmt(end)}, ${end.getFullYear()}`
    : `${fmt(start)}, ${start.getFullYear()} – ${fmt(end)}, ${end.getFullYear()}`;
}

/** Monday–Sunday week containing a date (default: today) */
export function getWeekContaining(anchor = new Date()) {
  const base = anchor instanceof Date ? new Date(anchor) : parseYmd(anchor) || new Date();
  const day = base.getDay() || 7;
  const start = new Date(base);
  start.setHours(0, 0, 0, 0);
  start.setDate(base.getDate() - day + 1);
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  return { startDate: toYmd(start), endDate: toYmd(end) };
}

export function shiftRange(startDate, endDate, deltaDays) {
  const start = parseYmd(startDate);
  const end = parseYmd(endDate);
  if (!start || !end) return getWeekContaining();
  start.setDate(start.getDate() + deltaDays);
  end.setDate(end.getDate() + deltaDays);
  return { startDate: toYmd(start), endDate: toYmd(end) };
}

export function getMonthRange(yearMonth) {
  // yearMonth = "YYYY-MM"
  const m = /^(\d{4})-(\d{2})$/.exec(String(yearMonth || ""));
  if (!m) {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    return { startDate: toYmd(start), endDate: toYmd(end) };
  }
  const y = Number(m[1]);
  const mo = Number(m[2]) - 1;
  const start = new Date(y, mo, 1);
  const end = new Date(y, mo + 1, 0);
  return { startDate: toYmd(start), endDate: toYmd(end) };
}

export function monthValueFromRange(startDate) {
  const d = parseYmd(startDate);
  if (!d) return toYmd(new Date()).slice(0, 7);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}
