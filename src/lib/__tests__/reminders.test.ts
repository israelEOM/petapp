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

describe('trial ending link', () => {
  it('opens the Plus offer', () => {
    const ends = new Date(2026, 11, 10, 15, 0, 0).toISOString();
    expect(plan(ends).find((x) => x.id === 'trial-end')!.url).toBe('/plus?reason=shield');
  });
});

describe('streak in later days', () => {
  const on: Reminders = { enabled: true, mealTimes: [], streak: true, health: false, morning: true };
  const early = new Date(2026, 11, 2, 7, 0, 0);
  const run = () => planReminders({ pet, meals: 1, logs: {}, health: [], reminders: on, facts: {}, streak: 7 }, early);

  it('only today carries the current streak', () => {
    const r = run();
    expect(r.find((x) => x.id === 'streak-2026-12-02')!.title).toBe('Nossa sequência de 7 dias!');
    for (const x of r.filter((x) => x.id.startsWith('streak-') && x.id !== 'streak-2026-12-02')) expect(x.title).toBe('Bora fechar o dia?');
  });

  it('a morning note three days out never says the streak', () => {
    const morning = run().find((x) => x.id === 'morning-2026-12-05')!;
    expect(morning.body).not.toMatch(/7 dias/);
    const later = run().filter((x) => x.id.startsWith('morning-') && x.id !== 'morning-2026-12-02');
    for (const x of later) expect(x.body).not.toMatch(/dias seguidos/);
  });
});

describe('close day with one meal missing of several', () => {
  it('says "Falta 1 refeição"', () => {
    const on: Reminders = { enabled: true, mealTimes: [], streak: true, health: false, morning: false };
    const logs = { '2026-12-02': { food: 1, water: true, walk: true, play: true, bonus: false } };
    const r = planReminders({ pet, meals: 2, logs, health: [], reminders: on }, now).find((x) => x.id === 'streak-2026-12-02')!;
    expect(r.body).toBe('Falta 1 refeição pra gente completar o dia.');
  });
});

describe('close day with the only meal missing', () => {
  it('says "Falta a comida"', () => {
    const on: Reminders = { enabled: true, mealTimes: [], streak: true, health: false, morning: false };
    const logs = { '2026-12-02': { food: 0, water: true, walk: true, play: true, bonus: false } };
    const r = planReminders({ pet, meals: 1, logs, health: [], reminders: on }, now).find((x) => x.id === 'streak-2026-12-02')!;
    expect(r.body).toBe('Falta a comida pra gente completar o dia.');
  });
});
