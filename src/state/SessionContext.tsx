import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import {
  checkCurrent,
  createSession,
  finishSession,
  goTo,
  setSelection,
  toggleFlag,
  type CreateSessionInput,
  type Session,
} from '../logic/session';
import type { Attempt, Selection } from '../logic/types';

interface SessionApi {
  session: Session | null;
  start: (input: Omit<CreateSessionInput, 'now' | 'id'>) => void;
  select: (qid: string, selection: Selection | null) => void;
  check: () => void;
  go: (index: number) => void;
  flag: (qid: string) => void;
  /** Menyelesaikan sesi: mengembalikan hasil lalu mengosongkan sesi aktif. */
  finish: () => Attempt | null;
  /** Membatalkan sesi tanpa menyimpan. */
  abandon: () => void;
}

const Ctx = createContext<SessionApi | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);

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
  const abandon = useCallback(() => setSession(null), []);

  // `finish` membaca sesi saat ini; pemanggil bertanggung jawab menyimpan hasilnya (addAttempt).
  const finish = useCallback((): Attempt | null => {
    if (!session) return null;
    const attempt = finishSession(session, Date.now());
    setSession(null);
    return attempt;
  }, [session]);

  const value = useMemo<SessionApi>(
    () => ({ session, start, select, check, go, flag, finish, abandon }),
    [session, start, select, check, go, flag, finish, abandon],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSession(): SessionApi {
  const v = useContext(Ctx);
  if (!v) throw new Error('useSession harus dipakai di dalam SessionProvider');
  return v;
}
