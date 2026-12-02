import { useEffect, useRef, type ReactNode } from 'react';
import {
  Fit,
  RiveView,
  useRiveBoolean,
  useRiveFile,
  useRiveTrigger,
  useViewModelInstance,
} from '@rive-app/react-native';

import type { MascotAction, MascotMood } from '@/lib/mascot';
import type { Play } from './Mascot';

// Exported from rive/pipoca with `rive . --publish` (see CLAUDE.md).
const PIPOCA = require('../../assets/rive/pipoca.riv');

/**
 * Triggers the current .riv has. The new Pipoca adds one trigger per action (eat, drink, walk,
 * play, health, celebrate, levelUp, oops, perk); until then every action plays `hop`. Add names
 * here as the file gains them.
 */
const RIVE_TRIGGERS = ['hop'] as const;
type RiveTrigger = (typeof RIVE_TRIGGERS)[number];
const triggerFor = (action: MascotAction): RiveTrigger =>
  (RIVE_TRIGGERS as readonly string[]).includes(action) ? (action as RiveTrigger) : 'hop';

interface RiveMascotProps {
  size: number;
  mood: MascotMood;
  wave: boolean;
  play: Play;
  /** shown while the file loads and if it fails */
  fallback: ReactNode;
}

/**
 * Pipoca drawn by the Rive runtime. Only imported where the native module exists
 * (see `Mascot`). The file's view model "Pipoca" has `happy`, `wave` and the `hop`
 * trigger; tapping the dog hops on its own.
 */
export function RiveMascot({ size, mood, wave, play, fallback }: RiveMascotProps) {
  const { riveFile, error } = useRiveFile(PIPOCA);
  const { instance } = useViewModelInstance(riveFile, { async: true });
  const happyProp = useRiveBoolean('happy', instance);
  const waveProp = useRiveBoolean('wave', instance);
  const { trigger: hop } = useRiveTrigger('hop', instance);
  const triggers: Record<RiveTrigger, () => void> = { hop };

  const happy = mood === 'happy';
  useEffect(() => {
    if (instance) happyProp.setValue(happy);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- setValue is stable per instance
  }, [instance, happy]);

  useEffect(() => {
    if (instance) waveProp.setValue(wave || play.action === 'wave');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [instance, wave, play.action]);

  // Fire the action's trigger whenever the play key changes, but not on mount.
  const lastKey = useRef(play.key);
  useEffect(() => {
    if (!instance || lastKey.current === play.key) return;
    lastKey.current = play.key;
    if (play.action && play.action !== 'wave') triggers[triggerFor(play.action)]();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [instance, play.key]);

  if (error) {
    console.warn('Pipoca (Rive) failed to load:', error.message);
    return <>{fallback}</>;
  }
  if (!riveFile || !instance) return <>{fallback}</>;

  return (
    <RiveView
      file={riveFile}
      dataBind={instance}
      autoPlay
      fit={Fit.Contain}
      style={{ width: size, height: size }}
      onError={(e) => console.warn('Pipoca (Rive):', e.message)}
    />
  );
}
