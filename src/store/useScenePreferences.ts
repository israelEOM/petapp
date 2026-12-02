import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { resolveScenePreferences, type SceneId } from '@/lib/scenes';

interface ScenePreferences {
  scene: SceneId;
  autoNight: boolean;
  ready: boolean;
  setScene: (scene: SceneId) => void;
  setAutoNight: (autoNight: boolean) => void;
}

export const useScenePreferences = create<ScenePreferences>()(
  persist(
    (set) => ({
      ...resolveScenePreferences(null),
      ready: false,
      setScene: (scene) => set({ scene }),
      setAutoNight: (autoNight) => set({ autoNight }),
    }),
    {
      name: 'petapp-scene-preferences',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ scene, autoNight }) => ({ scene, autoNight }),
      merge: (saved, current) => ({ ...current, ...resolveScenePreferences(saved), ready: true }),
      onRehydrateStorage: () => (_saved, error) => {
        if (error) void Promise.resolve(useScenePreferences.setState({ ready: true })).catch(() => {});
      },
      skipHydration: true,
    },
  ),
);

void useScenePreferences.persist.rehydrate();
