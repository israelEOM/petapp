import type { Pet, Reminders } from '@/store/types';
import { addDays } from '../dates';
import { planReminders } from '../reminders';
import { closeDayCopy, mealCopy, morningNote } from '../voice';

const thor: Pet = { name: 'Thor', species: 'dog', breed: '', birth: '', weightKg: '', sex: 'male' };
const mel: Pet = { ...thor, name: 'Mel', sex: 'female' };

describe('meal copy', () => {
  it('uses the meal number', () => {
    expect(mealCopy(thor, 0, 2)).toEqual({
      title: 'Tô com fome!',
      body: 'Já é hora da 1ª refeição do Thor. Me avisa quando servir?',
    });
  });
  it('female, one meal', () => {
    expect(mealCopy(mel, 0, 1).body).toBe('Já é hora da comida da Mel. Me avisa quando servir?');
  });
});

describe('close day copy', () => {
  it('with a streak', () => {
    expect(closeDayCopy(thor, ['o passeio'], 5)).toEqual({
      title: 'Nossa sequência de 5 dias!',
      body: 'Falta o passeio pra gente completar o dia.',
    });
  });
  it('without a streak, plural list', () => {
    expect(closeDayCopy(thor, ['a água', 'o passeio', 'a brincadeira'], 1)).toEqual({
      title: 'Bora fechar o dia?',
      body: 'Faltam a água, o passeio e a brincadeira pra gente completar o dia.',
    });
  });
  it('one meal missing of several', () => {
    expect(closeDayCopy(thor, ['1 refeição', 'o passeio'], 0).body).toBe('Faltam 1 refeição e o passeio pra gente completar o dia.');
  });
  it('a plural single item', () => {
    expect(closeDayCopy(thor, ['as 2 refeições'], 0).body).toBe('Faltam as 2 refeições pra gente completar o dia.');
  });
});

describe('morning note', () => {
  const days = Array.from({ length: 14 }, (_, i) => addDays('2026-12-02', i));
  it('is stable per day and varies across days', () => {
    const input = { pet: thor, day: '2026-12-03', streak: 0, facts: {} };
    expect(morningNote(input)).toEqual(morningNote({ ...input }));
    const bodies = new Set(days.map((day) => morningNote({ pet: thor, day, streak: 0, facts: {} }).body));
    expect(bodies.size).toBeGreaterThanOrEqual(3);
  });
  it('without facts has no holes', () => {
    for (const day of days) {
      const n = morningNote({ pet: mel, day, streak: 0, facts: {} });
      expect(n.title).toBe('Bom dia!');
      expect(n.body).not.toMatch(/undefined|\{|\s\s/);
    }
  });
  it('uses the toy and the streak when known', () => {
    const facts = { toy: { value: 'bolinha', updatedAt: '' } };
    const bodies = days.map((day) => morningNote({ pet: thor, day, streak: 4, facts }).body);
    expect(bodies.some((b) => b.includes('bolinha'))).toBe(true);
    expect(bodies.some((b) => b.includes('4 dias seguidos cuidando do Thor'))).toBe(true);
  });
  it('the walk note uses the article', () => {
    expect(days.map((day) => morningNote({ pet: thor, day, streak: 0, facts: {} }).body)).toContain('Que tal um passeio com o Thor hoje? Tô esperando!');
    expect(days.map((day) => morningNote({ pet: mel, day, streak: 0, facts: {} }).body)).toContain('Que tal um passeio com a Mel hoje? Tô esperando!');
  });
});

describe('planReminders morning note', () => {
  const now = new Date(2026, 11, 2, 7, 0, 0);
  const base: Reminders = { enabled: true, mealTimes: [], streak: false, health: false, morning: true };
  const run = (reminders: Reminders) =>
    planReminders({ pet: thor, meals: 1, logs: {}, health: [], reminders, facts: {}, streak: 0 }, now);
  it('one per day over the window when on', () => {
    const m = run(base).filter((r) => r.id.startsWith('morning-'));
    expect(m).toHaveLength(7);
    expect(m[0].date).toEqual(new Date(2026, 11, 2, 8, 30));
    expect(m[0].title).toBe('Bom dia!');
  });
  it('none when off', () => {
    expect(run({ ...base, morning: false }).filter((r) => r.id.startsWith('morning-'))).toHaveLength(0);
  });
});
