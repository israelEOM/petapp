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

// Built from rive/pipoca2 with `rive . --publish` and copied here (see CLAUDE.md).
const PIPOCA = require('../../assets/rive/pipoca.riv');

/** Every action except `wave` (a boolean) is a trigger of the same name in the file. */
type RiveTrigger = Exclude<MascotAction, 'wave'>;

interface RiveMascotProps {
  size: number;
  mood: MascotMood;
  wave: boolean;
  play: Play;
  /** shown while the file loads and if it fails */
  fallback: ReactNode;
}

/**
 * Pipoca drawn by the Rive runtime (rive/pipoca2: the painted puppy, skinned to bones, with one
 * drawing per action). Only imported where the native module exists (see `Mascot`).
 * View model "Pipoca": booleans happy, wave, worried, sad, sleepy; one trigger per action.
 * Tapping the dog hops on its own.
 */
export function RiveMascot({ size, mood, wave, play, fallback }: RiveMascotProps) {
  const { riveFile, error } = useRiveFile(PIPOCA);
  const { instance } = useViewModelInstance(riveFile, { async: true });

  const moods = {
    happy: useRiveBoolean('happy', instance),
    worried: useRiveBoolean('worried', instance),
    sad: useRiveBoolean('sad', instance),
    sleepy: useRiveBoolean('sleepy', instance),
  };
  const waveProp = useRiveBoolean('wave', instance);
  const triggers: Record<RiveTrigger, () => void> = {
    eat: useRiveTrigger('eat', instance).trigger,
    drink: useRiveTrigger('drink', instance).trigger,
    walk: useRiveTrigger('walk', instance).trigger,
    play: useRiveTrigger('play', instance).trigger,
    health: useRiveTrigger('health', instance).trigger,
    celebrate: useRiveTrigger('celebrate', instance).trigger,
    levelUp: useRiveTrigger('levelUp', instance).trigger,
    oops: useRiveTrigger('oops', instance).trigger,
    hop: useRiveTrigger('hop', instance).trigger,
    perk: useRiveTrigger('perk', instance).trigger,
  };

  useEffect(() => {
    if (!instance) return;
    for (const [name, prop] of Object.entries(moods)) prop.setValue(mood === name);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- setValue is stable per instance
  }, [instance, mood]);

  useEffect(() => {
    if (instance) waveProp.setValue(wave);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [instance, wave]);

  // Fire the action's trigger whenever the play key changes, but not on mount. A `wave`
  // action holds the wave drawing for its length, like the painted fallback.
  const lastKey = useRef(play.key);
  useEffect(() => {
    if (!instance || lastKey.current === play.key) return;
    lastKey.current = play.key;
    const action = play.action;
    if (!action) return;
    if (action === 'wave') {
      waveProp.setValue(true);
      const t = setTimeout(() => waveProp.setValue(wave), 1400);
      return () => clearTimeout(t);
    }
    triggers[action]();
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
