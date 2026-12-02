import AsyncStorage from '@react-native-async-storage/async-storage';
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

export const useIsPlus = (): boolean => {
  const trialEndsAt = usePlus((s) => s.trialEndsAt);
  const devPlus = usePlus((s) => s.devPlus);
  return isPlusActive({ trialEndsAt, devPlus }, new Date(), paywallEnabled);
};
