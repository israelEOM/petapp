import { usePlus } from '@/store/usePlus';
import { isPlusActive, trialEnd } from '../plus';

const now = new Date('2026-12-02T12:00:00Z');
const free = { trialEndsAt: null, devPlus: false };
const at = (ms: number) => new Date(now.getTime() + ms);
const DAY = 24 * 60 * 60 * 1000;

describe('plus entitlement', () => {
  it('free by default', () => {
    expect(isPlusActive(free, now, true)).toBe(false);
  });

  it('everything unlocked without the paywall flag', () => {
    expect(isPlusActive(free, now, false)).toBe(true);
  });

  it('trial active', () => {
    expect(isPlusActive({ ...free, trialEndsAt: trialEnd(now) }, at(6 * DAY), true)).toBe(true);
  });

  it('trial expires', () => {
    expect(isPlusActive({ ...free, trialEndsAt: trialEnd(now) }, at(7 * DAY + 60_000), true)).toBe(false);
  });

  it('dev switch unlocks', () => {
    expect(isPlusActive({ ...free, devPlus: true }, now, true)).toBe(true);
  });

  it('trial starts once', () => {
    const d1 = new Date('2026-12-02T10:00:00Z');
    const d2 = new Date('2026-12-05T10:00:00Z');
    usePlus.getState().startTrial(d1);
    usePlus.getState().startTrial(d2);
    expect(usePlus.getState().trialEndsAt).toBe(trialEnd(d1));
  });
});
