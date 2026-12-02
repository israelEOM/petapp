import { create } from 'zustand';

import { XP_PER_LEVEL } from '@/lib/gamification';
import type { TaskId } from '@/store/types';

/** One-shot motions Pipoca can play. Each maps to a Rive trigger of the same name. */
export type MascotAction =
  | 'eat'
  | 'drink'
  | 'walk'
  | 'play'
  | 'health'
  | 'celebrate'
  | 'levelUp'
  | 'oops'
  | 'hop'
  | 'perk'
  | 'wave';

/** Resting expression between actions. */
export type MascotMood = 'neutral' | 'happy' | 'worried' | 'sleepy' | 'sad';

export const TASK_ACTION: Record<TaskId, MascotAction> = {
  food: 'eat',
  water: 'drink',
  walk: 'walk',
  play: 'play',
};

/** How long each motion plays (ms). The SVG fallback uses these; the Rive clips match them. */
export const ACTION_MS: Record<MascotAction, number> = {
  eat: 1600,
  drink: 1500,
  walk: 1800,
  play: 1700,
  health: 1500,
  celebrate: 2000,
  levelUp: 2200,
  oops: 1100,
  hop: 600,
  perk: 700,
  wave: 1400,
};

/** How long a reaction's speech bubble stays before the screen's default text returns. */
export const BUBBLE_MS = 2600;

/** Expression to hold while an action plays. */
export const ACTION_MOOD: Record<MascotAction, MascotMood> = {
  eat: 'happy',
  drink: 'happy',
  walk: 'happy',
  play: 'happy',
  health: 'neutral',
  celebrate: 'happy',
  levelUp: 'happy',
  oops: 'sad',
  hop: 'neutral',
  perk: 'neutral',
  wave: 'happy',
};

interface MascotState {
  action: MascotAction | null;
  /** increments on every reaction, so the same action can replay */
  key: number;
  bubble: string | null;
  mood: MascotMood | null;
  /** Play a motion, optionally with a speech bubble and a held mood. */
  react: (action: MascotAction, opts?: { bubble?: string; mood?: MascotMood }) => void;
  clear: () => void;
}

let bubbleTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * Pipoca's reactions, shared by every screen: any action in the app calls `react`, and a
 * `<Mascot follow />` plays it. Not persisted.
 */
export const useMascot = create<MascotState>((set) => ({
  action: null,
  key: 0,
  bubble: null,
  mood: null,
  react: (action, opts) => {
    set((s) => ({ action, key: s.key + 1, bubble: opts?.bubble ?? null, mood: opts?.mood ?? ACTION_MOOD[action] }));
    if (bubbleTimer) clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(() => set({ bubble: null, mood: null }), Math.max(BUBBLE_MS, ACTION_MS[action]));
  },
  clear: () => {
    if (bubbleTimer) clearTimeout(bubbleTimer);
    set({ action: null, bubble: null, mood: null });
  },
}));

/** Shorthand usable outside React (store actions, sync). */
export const reactMascot = (action: MascotAction, opts?: { bubble?: string; mood?: MascotMood }) =>
  useMascot.getState().react(action, opts);

/** Evening and night: Pipoca idles sleepy. */
export const isNight = (date = new Date()) => date.getHours() >= 21 || date.getHours() < 6;

/** True when the XP total crossed into a new level. */
export const leveledUp = (before: number, after: number, perLevel = XP_PER_LEVEL) =>
  Math.floor(after / perLevel) > Math.floor(before / perLevel);
