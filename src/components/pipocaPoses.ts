import type { ImageSourcePropType } from 'react-native';

import type { MascotAction, MascotMood } from '@/lib/mascot';

/**
 * Pipoca's painted poses: 512×512 transparent PNGs, all framed the same way (body bottom-centred
 * on a shared baseline), cut from art/pipoca/poses by scripts/art/cutout.mjs.
 */
export const POSES = {
  idle: require('../../assets/pipoca/idle.png'),
  eat: require('../../assets/pipoca/eat.png'),
  drink: require('../../assets/pipoca/drink.png'),
  walk: require('../../assets/pipoca/walk.png'),
  play: require('../../assets/pipoca/play.png'),
  health: require('../../assets/pipoca/health.png'),
  celebrate: require('../../assets/pipoca/celebrate.png'),
  wave: require('../../assets/pipoca/wave.png'),
  sleep: require('../../assets/pipoca/sleep.png'),
  worried: require('../../assets/pipoca/worried.png'),
  sad: require('../../assets/pipoca/sad.png'),
  /** head and shoulders, for small avatars */
  face: require('../../assets/pipoca/face.png'),
} satisfies Record<string, ImageSourcePropType>;

export type PoseId = keyof typeof POSES;

const ACTION_POSE: Partial<Record<MascotAction, PoseId>> = {
  eat: 'eat',
  drink: 'drink',
  walk: 'walk',
  play: 'play',
  health: 'health',
  celebrate: 'celebrate',
  levelUp: 'celebrate',
  wave: 'wave',
  oops: 'sad',
};

const MOOD_POSE: Record<MascotMood, PoseId> = {
  neutral: 'idle',
  happy: 'idle',
  worried: 'worried',
  sad: 'sad',
  sleepy: 'sleep',
};

/** The pose to show: the playing action's, else waving, else the mood's. hop/perk keep the mood pose. */
export function poseFor(playing: MascotAction | null, mood: MascotMood, wave: boolean): PoseId {
  const fromAction = playing ? ACTION_POSE[playing] : undefined;
  if (fromAction) return fromAction;
  if (wave) return 'wave';
  return MOOD_POSE[mood];
}
