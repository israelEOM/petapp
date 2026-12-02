import type { DayLog } from '@/store/types';
import { addDays } from './dates';
import { isComplete, streakDay } from './gamification';
import { stableUuid } from './ids';

/**
 * Streak shields: a shield covers one missed day so the streak survives. They are earned, never
 * stored: the stock is replayed from the day logs, and a used shield is a 'shield' activity on the
 * day it covered (synced like any other activity).
 */

export const SHIELD_CAP = { free: 1, plus: 3 };

/** A complete-day run that reaches a multiple of this earns a shield. */
const EARN_EVERY = 7;

const isMonday = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay() === 1;
};

/**
 * Shields in stock at the start of `today`, replaying every day from the earliest log up to (not
 * including) today. Complete days grow the run and every 7th earns one; with Plus each Monday also
 * gives one; a shielded day spends one and keeps the run; any other day resets the run. A day both
 * complete and shielded (logged late on another phone) counts as complete and spends nothing.
 */
export function shieldStock(logs: Record<string, DayLog>, meals: number, today: string, plus: boolean): number {
  const keys = Object.keys(logs).filter((k) => k < today);
  if (!keys.length) return 0;
  const cap = plus ? SHIELD_CAP.plus : SHIELD_CAP.free;
  let day = keys.reduce((a, b) => (a < b ? a : b));
  let stock = 0;
  let run = 0;
  while (day < today) {
    if (plus && isMonday(day)) stock = Math.min(cap, stock + 1);
    const log = logs[day];
    if (isComplete(log, meals)) {
      run += 1;
      if (run % EARN_EVERY === 0) stock = Math.min(cap, stock + 1);
    } else if (log?.shield) {
      stock = Math.max(0, stock - 1);
    } else {
      run = 0;
    }
    day = addDays(day, 1);
  }
  return stock;
}

/**
 * The day to cover with a shield, if any: yesterday, when it broke a streak that was alive the day
 * before (complete or itself shielded) and there's a shield in stock. Shields chain: missed days in a
 * row are each covered, one per day, while the stock lasts, as long as the app checks every day. When
 * the app wasn't opened in between, two missed days in a row are not saved (only yesterday is checked).
 */
export function shieldToUse(logs: Record<string, DayLog>, meals: number, today: string, plus: boolean): string | null {
  const yesterday = addDays(today, -1);
  if (streakDay(logs[yesterday], meals)) return null;
  if (!streakDay(logs[addDays(yesterday, -1)], meals)) return null;
  return shieldStock(logs, meals, yesterday, plus) > 0 ? yesterday : null;
}

/** Stable id of the shield covering `day`, so two phones saving the same day write one row. */
export const shieldId = (cloudPetId: string | null, day: string) =>
  stableUuid(`petapp:${cloudPetId ?? 'local'}:${day}|shield`);

export interface ShieldGate {
  /** accounts configured in this build (Supabase env present) */
  accounts: boolean;
  /** session restored from storage (or none) */
  sessionReady: boolean;
  sessionUserId: string | null;
  linkedUserId: string | null;
  cloudPetId: string | null;
  /** pet whose first pull of this app session has finished */
  pulledPetId: string | null;
}

/**
 * Whether the local logs can be trusted to look for a missed day. A pet synced with an account waits
 * for sync's first pull of the session, so a day another member completed on their phone isn't
 * shielded by mistake. Solo or unlinked pets (or a signed-out phone, where sync never runs) check now.
 */
export function shieldCheckReady(g: ShieldGate): boolean {
  if (!g.accounts || !g.linkedUserId || !g.cloudPetId) return true;
  if (!g.sessionReady) return false;
  if (g.sessionUserId !== g.linkedUserId) return true;
  return g.pulledPetId === g.cloudPetId;
}
