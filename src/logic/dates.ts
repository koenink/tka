// Batas hari dan pekan memakai WIB (UTC+7) agar konsisten untuk pengguna di Indonesia.
export const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Kunci hari "YYYY-MM-DD" dalam WIB. */
export function dayKey(ts: number): string {
  return new Date(ts + WIB_OFFSET_MS).toISOString().slice(0, 10);
}

/** Kunci hari Senin pada pekan tersebut (WIB), format "YYYY-MM-DD". */
export function weekStartKey(ts: number): string {
  const d = new Date(ts + WIB_OFFSET_MS);
  const dow = (d.getUTCDay() + 6) % 7; // Senin = 0
  const monday = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - dow);
  return new Date(monday).toISOString().slice(0, 10);
}

function keyToDayNumber(key: string): number {
  const [y, m, d] = key.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / DAY_MS);
}

export function addDays(key: string, n: number): string {
  return new Date((keyToDayNumber(key) + n) * DAY_MS).toISOString().slice(0, 10);
}

export function daysBetween(a: string, b: string): number {
  return keyToDayNumber(b) - keyToDayNumber(a);
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

/** Contoh: "7 Nov". */
export function shortDate(key: string): string {
  const [, m, d] = key.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]}`;
}
