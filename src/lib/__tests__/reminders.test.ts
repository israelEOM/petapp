import type { Pet, Reminders } from '@/store/types';
import { planReminders } from '../reminders';

const pet: Pet = { name: 'Thor', species: 'dog', breed: '', birth: '', weightKg: '', sex: 'male' };
const reminders: Reminders = { enabled: true, mealTimes: [], streak: false, health: false, morning: false };
const now = new Date(2026, 11, 2, 12, 0, 0);
const plan = (trialEndsAt: string | null) =>
  planReminders({ pet, meals: 1, logs: {}, health: [], reminders, trialEndsAt }, now);

describe('trial ending', () => {
  it('reminds at 10:00 the day before the trial ends', () => {
    const ends = new Date(2026, 11, 10, 15, 0, 0).toISOString();
    const r = plan(ends).find((x) => x.id === 'trial-end');
    expect(r).toBeDefined();
    expect(r!.date).toEqual(new Date(2026, 11, 9, 10, 0, 0));
    expect(r!.title).toBe('Seu teste do Pipoca Plus acaba amanhã');
    expect(r!.body).toBe('Depois disso, os escudos extras e as casinhas ficam bloqueados.');
  });

  it('no trial reminder after it ended', () => {
    const ends = new Date(2026, 11, 1, 15, 0, 0).toISOString();
    expect(plan(ends).find((x) => x.id === 'trial-end')).toBeUndefined();
  });
});
