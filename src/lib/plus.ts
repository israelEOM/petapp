import { TRIAL_DAYS } from '@/lib/paywall';

export interface PlusState {
  /** ISO end of the local free trial, null until it starts */
  trialEndsAt: string | null;
  /** dev-only override */
  devPlus: boolean;
}

/** Without the paywall flag every perk is unlocked so testers see everything. */
export const isPlusActive = (s: PlusState, now: Date, paywallOn: boolean): boolean =>
  !paywallOn || s.devPlus || (s.trialEndsAt !== null && now < new Date(s.trialEndsAt));

export const trialEnd = (now: Date): string =>
  new Date(now.getTime() + TRIAL_DAYS * 24 * 60 * 60 * 1000).toISOString();
