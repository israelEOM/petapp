import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { paywallEnabled } from '@/lib/paywall';
import { type PlusState, isPlusActive, trialEnd } from '@/lib/plus';

interface PlusStore extends PlusState {
  /** Starts the local trial; does nothing if one was already started on this phone. */
  startTrial: (now?: Date) => void;
  setDevPlus: (on: boolean) => void;
}

export const usePlus = create<PlusStore>()(
  persist(
    (set, get) => ({
      trialEndsAt: null,
      devPlus: false,
      startTrial: (now = new Date()) => {
        if (get().trialEndsAt !== null) return;
        set({ trialEndsAt: trialEnd(now) });
      },
      setDevPlus: (devPlus) => set({ devPlus }),
    }),
    { name: 'petapp-plus', storage: createJSONStorage(() => AsyncStorage) },
  ),
);

/** setTimeout fires at once above this (about 24.8 days). */
const MAX_TIMEOUT_MS = 2_147_000_000;

/**
 * Whether Plus perks are on. Re-renders when the trial ends mid-session: a timeout at `trialEndsAt`,
 * and a re-check when the app returns to the foreground (timers don't run while suspended).
 */
export const useIsPlus = (): boolean => {
  const trialEndsAt = usePlus((s) => s.trialEndsAt);
  const devPlus = usePlus((s) => s.devPlus);
  // Only flips when the trial crosses its end, so setting it again doesn't re-render.
  const [, setEnded] = useState(false);
  useEffect(() => {
    if (!trialEndsAt) return;
    const end = new Date(trialEndsAt).getTime();
    const refresh = () => setEnded(Date.now() >= end);
    refresh();
    const left = end - Date.now();
    const t = left > 0 ? setTimeout(refresh, Math.min(left + 1000, MAX_TIMEOUT_MS)) : null;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => {
      if (t) clearTimeout(t);
      sub.remove();
    };
  }, [trialEndsAt]);
  return isPlusActive({ trialEndsAt, devPlus }, new Date(), paywallEnabled);
};
