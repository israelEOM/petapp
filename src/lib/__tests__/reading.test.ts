import { leveledUp, TASK_ACTION } from '../mascot';
import { ageMonths, archetypeOf, readingFor, type ReadingInput } from '../reading';
import { freshFromOthers } from '../whoDid';
import type { Activity } from '@/store/types';

const NOW = new Date(2026, 11, 2); // Dec 2026
const base: ReadingInput = { name: 'Thor', species: 'dog', sex: 'male', birth: '03/2022', meals: 2, walkMinutes: 30 };

describe('reading', () => {
  it('reads age from mm/aaaa', () => {
    expect(ageMonths('12/2025', NOW)).toBe(12);
    expect(ageMonths('', NOW)).toBeNull();
    expect(ageMonths('01/2030', NOW)).toBeNull();
  });

  it('puts age before routine', () => {
    expect(archetypeOf({ ...base, birth: '06/2026', walkMinutes: 60 }, NOW)).toBe('filhote');
    expect(archetypeOf({ ...base, birth: '01/2015', meals: 4 }, NOW)).toBe('sabio');
  });

  it('uses routine, then species', () => {
    expect(archetypeOf({ ...base, walkMinutes: 60 }, NOW)).toBe('explorador');
    expect(archetypeOf({ ...base, meals: 3 }, NOW)).toBe('guloso');
    expect(archetypeOf({ ...base, walkMinutes: 15 }, NOW)).toBe('dorminhoco');
    expect(archetypeOf(base, NOW)).toBe('companheiro');
    expect(archetypeOf({ ...base, species: 'cat' }, NOW)).toBe('independente');
    expect(archetypeOf({ ...base, species: 'other' }, NOW)).toBe('original');
  });

  it('genders the title and uses the name', () => {
    const r = readingFor({ ...base, sex: 'female', name: 'Luna', walkMinutes: 60 }, NOW);
    expect(r.title).toBe('A Exploradora');
    expect(r.line).toContain('Luna');
    expect(r.action).toBe('walk');
  });
});

describe('mascot', () => {
  it('maps every task to its motion', () => {
    expect(TASK_ACTION).toEqual({ food: 'eat', water: 'drink', walk: 'walk', play: 'play' });
  });

  it('detects a level crossing', () => {
    expect(leveledUp(240, 250)).toBe(true);
    expect(leveledUp(250, 260)).toBe(false);
    expect(leveledUp(490, 760)).toBe(true);
  });

  it('reacts only to fresh, live logs by others', () => {
    const now = Date.parse('2026-12-02T12:00:00Z');
    const a = (id: string, userId: string | null, minsAgo: number, deletedAt: string | null = null): Activity => ({
      id,
      kind: 'food',
      healthItemId: null,
      day: '2026-12-02',
      createdAt: new Date(now - minsAgo * 60_000).toISOString(),
      deletedAt,
      userId,
    });
    const before = { old: a('old', 'ana', 1) };
    const after = {
      ...before,
      mine: a('mine', 'me', 1),
      local: a('local', null, 1),
      stale: a('stale', 'ana', 60),
      undone: a('undone', 'ana', 1, new Date(now).toISOString()),
      fresh: a('fresh', 'ana', 2),
    };
    expect(freshFromOthers(before, after, 'me', now).map((x) => x.id)).toEqual(['fresh']);
  });
});
