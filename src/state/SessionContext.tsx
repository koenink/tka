import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  checkCurrent,
  createSession,
  finishSession,
  goTo,
  pauseSession,
  resumeSession,
  setSelection,
  toggleFlag,
  type CreateSessionInput,
  type Session,
} from '../logic/session';
import { restoreRun, serializeRun } from '../logic/stages';
import type { Attempt, Selection } from '../logic/types';
import { clearRun, loadRun, saveRun } from './runStorage';

interface SessionApi {
  session: Session | null;
  start: (input: Omit<CreateSessionInput, 'now' | 'id'>) => void;
  select: (qid: string, selection: Selection | null) => void;
  check: () => void;
  go: (index: number) => void;
  flag: (qid: string) => void;
  /** Menjeda sesi (disimpan, jam berhenti). */
  pause: () => void;
  /** Melanjutkan sesi yang dijeda. */
  resume: () => void;
  /** Menyelesaikan sesi: mengembalikan hasil lalu mengosongkan sesi aktif. */
  finish: () => Attempt | null;
  /** Membatalkan sesi tanpa menyimpan. */
  abandon: () => void;
}

const Ctx = createContext<SessionApi | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [restored, setRestored] = useState(false);

  // Memulihkan sesi yang belum selesai saat aplikasi dibuka.
  useEffect(() => {
    let alive = true;
    loadRun().then((raw) => {
      if (!alive) return;
      const s = raw ? restoreRun(raw) : null;
      if (s) setSession(s);
      setRestored(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  // Menyimpan setiap perubahan; sesi yang sudah tidak ada dihapus dari penyimpanan.
  useEffect(() => {
    if (!restored) return;
    if (session) void saveRun(serializeRun(session, Date.now()));
    else void clearRun();
  }, [session, restored]);

  const start = useCallback((input: Omit<CreateSessionInput, 'now' | 'id'>) => {
    const now = Date.now();
    setSession(createSession({ ...input, now, id: `${now.toString(36)}-${Math.random().toString(36).slice(2, 8)}` }));
  }, []);
  const select = useCallback(
    (qid: string, selection: Selection | null) => setSession((s) => (s ? setSelection(s, qid, selection) : s)),
    [],
  );
  const check = useCallback(() => setSession((s) => (s ? checkCurrent(s, Date.now()) : s)), []);
  const go = useCallback((index: number) => setSession((s) => (s ? goTo(s, index, Date.now()) : s)), []);
  const flag = useCallback((qid: string) => setSession((s) => (s ? toggleFlag(s, qid) : s)), []);
  const pause = useCallback(() => setSession((s) => (s ? pauseSession(s, Date.now()) : s)), []);
  const resume = useCallback(() => setSession((s) => (s ? resumeSession(s, Date.now()) : s)), []);
  const abandon = useCallback(() => setSession(null), []);

  // `finish` membaca sesi saat ini; pemanggil bertanggung jawab menyimpan hasilnya (addAttempt).
  const finish = useCallback((): Attempt | null => {
    if (!session) return null;
    const attempt = finishSession(session, Date.now());
    setSession(null);
    return attempt;
  }, [session]);

  const value = useMemo<SessionApi>(
    () => ({ session, start, select, check, go, flag, pause, resume, finish, abandon }),
    [session, start, select, check, go, flag, pause, resume, finish, abandon],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSession(): SessionApi {
  const v = useContext(Ctx);
  if (!v) throw new Error('useSession harus dipakai di dalam SessionProvider');
  return v;
}
