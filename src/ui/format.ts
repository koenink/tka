/** 125 -> "02:05". */
export function formatClock(totalSec: number): string {
  const s = Math.max(0, Math.round(totalSec));
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/** 0.756 -> "76%". */
export function percent(fraction: number): string {
  return `${Math.round(fraction * 100)}%`;
}

/** Durasi ramah baca: 45 -> "45 dtk", 130 -> "2 mnt 10 dtk". */
export function formatDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  if (s < 60) return `${s} dtk`;
  const m = Math.floor(s / 60);
  const r = s % 60;
  return r ? `${m} mnt ${r} dtk` : `${m} mnt`;
}
