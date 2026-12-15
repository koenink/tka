import type { Attempt, Grade, Profile } from './types.ts';

export interface PersistedState {
  version: 1;
  profile: Profile | null;
  attempts: Attempt[];
}

export const EMPTY_STATE: PersistedState = { version: 1, profile: null, attempts: [] };

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isGrade = (v: unknown): v is Grade => v === 6 || v === 9 || v === 12;

function normalizeProfile(raw: unknown): Profile | null {
  if (!isRecord(raw)) return null;
  if (typeof raw.name !== 'string' || !raw.name.trim() || !isGrade(raw.grade)) return null;
  const goal = typeof raw.dailyGoal === 'number' && raw.dailyGoal >= 5 && raw.dailyGoal <= 200 ? Math.round(raw.dailyGoal) : 20;
  return {
    name: raw.name.trim().slice(0, 24),
    grade: raw.grade,
    school: typeof raw.school === 'string' ? raw.school.trim().slice(0, 60) : '',
    showNameOnLeaderboard: raw.showNameOnLeaderboard === true,
    dailyGoal: goal,
    createdAt: typeof raw.createdAt === 'number' ? raw.createdAt : Date.now(),
  };
}

function isAttempt(raw: unknown): raw is Attempt {
  if (!isRecord(raw)) return false;
  return (
    typeof raw.id === 'string' &&
    typeof raw.finishedAt === 'number' &&
    typeof raw.score === 'number' &&
    isGrade(raw.grade) &&
    Array.isArray(raw.answers) &&
    raw.answers.every((a) => isRecord(a) && typeof a.qid === 'string' && typeof a.credit === 'number')
  );
}

/** Membersihkan data hasil baca dari penyimpanan: data rusak atau berversi lain diabaikan, bukan membuat aplikasi mogok. */
export function normalizeState(raw: unknown, maxAttempts: number): PersistedState {
  if (!isRecord(raw) || raw.version !== 1) return EMPTY_STATE;
  const attempts = Array.isArray(raw.attempts) ? raw.attempts.filter(isAttempt) : [];
  attempts.sort((a, b) => a.finishedAt - b.finishedAt);
  return {
    version: 1,
    profile: normalizeProfile(raw.profile),
    attempts: attempts.slice(-maxAttempts),
  };
}
