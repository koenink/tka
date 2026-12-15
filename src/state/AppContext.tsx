import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { MAX_STORED_ATTEMPTS } from '../config';
import { bank } from '../content';
import type { Attempt, Bank, Profile } from '../logic/types';
import { clearState, loadState, saveState } from './storage';

interface AppApi {
  ready: boolean;
  bank: Bank;
  profile: Profile | null;
  attempts: Attempt[];
  saveProfile: (profile: Profile) => void;
  updateProfile: (patch: Partial<Profile>) => void;
  addAttempt: (attempt: Attempt) => void;
  resetAll: () => Promise<void>;
}

const Ctx = createContext<AppApi | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const loaded = useRef(false);

  useEffect(() => {
    let alive = true;
    loadState().then((s) => {
      if (!alive) return;
      setProfile(s.profile);
      setAttempts(s.attempts);
      loaded.current = true;
      setReady(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  // Simpan setiap perubahan, tetapi tidak sebelum data awal selesai dibaca (agar tidak menimpa dengan data kosong).
  useEffect(() => {
    if (!loaded.current) return;
    void saveState({ version: 1, profile, attempts });
  }, [profile, attempts]);

  const saveProfile = useCallback((p: Profile) => setProfile(p), []);
  const updateProfile = useCallback((patch: Partial<Profile>) => setProfile((p) => (p ? { ...p, ...patch } : p)), []);
  const addAttempt = useCallback(
    (a: Attempt) => setAttempts((prev) => [...prev.filter((x) => x.id !== a.id), a].slice(-MAX_STORED_ATTEMPTS)),
    [],
  );
  const resetAll = useCallback(async () => {
    await clearState();
    setAttempts([]);
    setProfile(null);
  }, []);

  const value = useMemo<AppApi>(
    () => ({ ready, bank, profile, attempts, saveProfile, updateProfile, addAttempt, resetAll }),
    [ready, profile, attempts, saveProfile, updateProfile, addAttempt, resetAll],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): AppApi {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp harus dipakai di dalam AppProvider');
  return v;
}
