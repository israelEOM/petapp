import type { ImageSourcePropType } from 'react-native';

import type { MascotAction } from '@/lib/mascot';

/**
 * Pipoca's animated clips: Seedance 2.5 videos (scripts/higgsfield/video.mjs) that start and end
 * on the idle pose, cut out into WebP sprite sheets by scripts/art/clip-sprite.mjs.
 */
export interface ClipMeta {
  fps: number;
  frames: number;
  cols: number;
  size: number;
  /** square crop of the 640×640 source, in source pixels */
  crop: { x: number; y: number; s: number };
}

export interface Clip {
  source: ImageSourcePropType;
  meta: ClipMeta;
}

const clip = (source: ImageSourcePropType, meta: ClipMeta): Clip => ({ source, meta });

const EAT = clip(require('../../assets/pipoca/clips/eat.webp'), require('../../assets/pipoca/clips/eat.json'));
const DRINK = clip(require('../../assets/pipoca/clips/drink.webp'), require('../../assets/pipoca/clips/drink.json'));
const WALK = clip(require('../../assets/pipoca/clips/walk.webp'), require('../../assets/pipoca/clips/walk.json'));
const PLAY = clip(require('../../assets/pipoca/clips/play.webp'), require('../../assets/pipoca/clips/play.json'));
const HEALTH = clip(require('../../assets/pipoca/clips/health.webp'), require('../../assets/pipoca/clips/health.json'));
const CELEBRATE = clip(require('../../assets/pipoca/clips/celebrate.webp'), require('../../assets/pipoca/clips/celebrate.json'));
const WAVE = clip(require('../../assets/pipoca/clips/wave.webp'), require('../../assets/pipoca/clips/wave.json'));
const OOPS = clip(require('../../assets/pipoca/clips/oops.webp'), require('../../assets/pipoca/clips/oops.json'));
const HOP = clip(require('../../assets/pipoca/clips/hop.webp'), require('../../assets/pipoca/clips/hop.json'));

/** One clip per action (level up shares celebrate, perk shares hop). */
export const CLIPS: Record<MascotAction, Clip> = {
  eat: EAT,
  drink: DRINK,
  walk: WALK,
  play: PLAY,
  health: HEALTH,
  celebrate: CELEBRATE,
  levelUp: CELEBRATE,
  wave: WAVE,
  oops: OOPS,
  hop: HOP,
  perk: HOP,
};

/** Calm loop (breathing, a blink, a head tilt) played while Pipoca is idle and content. */
export const IDLE_CLIP = clip(require('../../assets/pipoca/clips/idle.webp'), require('../../assets/pipoca/clips/idle.json'));

export const clipMs = (c: Clip) => Math.round((c.meta.frames / c.meta.fps) * 1000);

// The idle dog in the 640×640 clip source (start-idle.png) and in the 512×512 painted pose.
const SRC_IDLE = { cx: 319.5, feet: 583, h: 368 };
const POSE_IDLE = { cx: 255.5 / 512, feet: 491 / 512, h: 472 / 512 };

/**
 * Where a clip frame sits relative to the mascot box so its idle dog lands exactly on the painted
 * idle pose. Frames may extend past the box (a jump goes above it).
 */
export function clipFrame(size: number, crop: ClipMeta['crop']) {
  const k = (POSE_IDLE.h * size) / SRC_IDLE.h;
  return {
    d: crop.s * k,
    left: POSE_IDLE.cx * size - (SRC_IDLE.cx - crop.x) * k,
    top: POSE_IDLE.feet * size - (SRC_IDLE.feet - crop.y) * k,
  };
}
