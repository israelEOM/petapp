import type { DayLog } from '@/store/types';
import { addDays } from '../dates';
import { SHIELD_CAP, shieldId, shieldStock, shieldToUse } from '../shields';

// stableUuid hashes with expo-crypto; use Node's sha256 so ids are real and deterministic.
jest.mock('expo-crypto', () => ({
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
  digestStringAsync: async (_alg: string, s: string) => require('crypto').createHash('sha256').update(s).digest('hex'),
  randomUUID: () => require('crypto').randomUUID(),
}));

const MEALS = 2;
const complete = (): DayLog => ({ food: 2, water: true, walk: true, play: true, bonus: true });
const missed = (): DayLog => ({ food: 0, water: true, walk: false, play: false, bonus: false });
const shielded = (): DayLog => ({ food: 0, water: false, walk: false, play: false, bonus: false, shield: true });

/** Logs from `start`, one char per day: 'x' complete, '.' missed, 's' shielded. Returns the day after as `today`. */
function days(start: string, pattern: string) {
  const logs: Record<string, DayLog> = {};
  [...pattern].forEach((c, i) => {
    logs[addDays(start, i)] = c === 'x' ? complete() : c === 's' ? shielded() : missed();
  });
  return { logs, today: addDays(start, pattern.length) };
}

// 2026-11-03 is a Tuesday; 2026-11-02 and 2026-11-09 are Mondays.
const TUE = '2026-11-03';

describe('shieldStock', () => {
  it('earns one shield per 7 complete days', () => {
    const week = days(TUE, 'xxxxxxx');
    expect(shieldStock(week.logs, MEALS, week.today, false)).toBe(1);
    const two = days(TUE, 'xxxxxxxxxxxxxx');
    expect(shieldStock(two.logs, MEALS, two.today, false)).toBe(SHIELD_CAP.free);
    // Plus: 2 earned by the streak, plus the Mondays in those 14 days, capped at 3.
    expect(shieldStock(two.logs, MEALS, two.today, true)).toBe(SHIELD_CAP.plus);
  });

  it('plus adds a Monday gift on top of the earned shield', () => {
    const run = days(TUE, 'xxxxxx'); // Tue..Sun, no Monday walked
    expect(shieldStock(run.logs, MEALS, run.today, true)).toBe(0);
    const week = days(TUE, 'xxxxxxx'); // ends on Monday 11-09: 1 earned + 1 Monday gift
    expect(shieldStock(week.logs, MEALS, week.today, true)).toBe(2);
  });

  it('plus refills on Mondays', () => {
    const h = days('2026-11-01', '.........'); // Sun 11-01 .. Mon 11-09
    expect(shieldStock(h.logs, MEALS, h.today, true)).toBe(2);
    expect(shieldStock(h.logs, MEALS, h.today, false)).toBe(0);
  });

  it('a used shield is spent', () => {
    const h = days(TUE, 'xxxxxxxs');
    expect(shieldStock(h.logs, MEALS, h.today, false)).toBe(0);
  });

  it('a shielded day keeps the run without adding to it', () => {
    // 7 complete (1 earned), shield (spent), 7 more complete -> run reaches 14 -> 1 again.
    const h = days(TUE, 'xxxxxxxsxxxxxxx');
    expect(shieldStock(h.logs, MEALS, h.today, false)).toBe(1);
  });

  it('a missed day resets the run', () => {
    const h = days(TUE, 'xxxx.xxxx');
    expect(shieldStock(h.logs, MEALS, h.today, false)).toBe(0);
  });

  it('does not count today', () => {
    const h = days(TUE, 'xxxxxx');
    const logs = { ...h.logs, [h.today]: complete() };
    expect(shieldStock(logs, MEALS, h.today, false)).toBe(0);
  });
});

describe('shieldToUse', () => {
  it('saves yesterday', () => {
    const h = days(TUE, 'xxxxxxx.');
    expect(shieldToUse(h.logs, MEALS, h.today, false)).toBe(addDays(h.today, -1));
  });

  it('saves yesterday when it has no log at all', () => {
    const h = days(TUE, 'xxxxxxx');
    const today = addDays(h.today, 1);
    expect(shieldToUse(h.logs, MEALS, today, false)).toBe(h.today);
  });

  it('two missed days are not saved', () => {
    const h = days(TUE, 'xxxxxxx..');
    expect(shieldToUse(h.logs, MEALS, h.today, false)).toBeNull();
  });

  it('nothing to save', () => {
    const h = days(TUE, '..');
    expect(shieldToUse(h.logs, MEALS, h.today, true)).toBeNull();
  });

  it('no stock, no save', () => {
    const h = days(TUE, 'xxx.');
    expect(shieldToUse(h.logs, MEALS, h.today, false)).toBeNull();
  });

  it('shield used, then missed again with stock 1', () => {
    const h = days(TUE, 'xxxxxxxs.');
    expect(shieldToUse(h.logs, MEALS, h.today, false)).toBeNull();
  });

  it('does nothing when yesterday already counts', () => {
    const h = days(TUE, 'xxxxxxxs');
    expect(shieldToUse(h.logs, MEALS, h.today, false)).toBeNull();
  });
});

describe('shieldId', () => {
  it('same shield id on two phones', async () => {
    const a = await shieldId('pet-1', '2026-11-10');
    const b = await shieldId('pet-1', '2026-11-10');
    expect(a).toBe(b);
    expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(await shieldId('pet-1', '2026-11-11')).not.toBe(a);
    expect(await shieldId(null, '2026-11-10')).not.toBe(a);
  });
});
