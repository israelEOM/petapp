import type { Activity, Pet } from '@/store/types';
import { noonOf } from '../activities';
import { addDays } from '../dates';
import { findPatterns } from '../patterns';

const TODAY = '2026-11-18'; // a Wednesday
const pet = { name: 'Thor', sex: 'male' } as Pet;
const SAVED = ['07:30', '19:00'];

let n = 0;
function act(kind: Activity['kind'], day: string, time: string): Activity {
  const [h, m] = time.split(':').map(Number);
  const [y, mo, d] = day.split('-').map(Number);
  return {
    id: `a${n++}`,
    kind,
    healthItemId: null,
    day,
    createdAt: new Date(y, mo - 1, d, h, m).toISOString(),
    deletedAt: null,
    userId: null,
  };
}
const toMap = (list: Activity[]) => Object.fromEntries(list.map((a) => [a.id, a]));

/** Days before today (1..count) with a 1st and 2nd meal at the given minute offsets. */
function mealDays(firsts: number[], seconds: number[], base = ['07:00', '19:00']) {
  const list: Activity[] = [];
  const at = (t: string, off: number) => {
    const [h, m] = t.split(':').map(Number);
    const total = h * 60 + m + off;
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
  };
  firsts.forEach((off, i) => list.push(act('food', addDays(TODAY, -(i + 1)), at(base[0], off))));
  seconds.forEach((off, i) => list.push(act('food', addDays(TODAY, -(i + 1)), at(base[1], off))));
  return list;
}

describe('meal patterns', () => {
  it('needs five samples', () => {
    const list = mealDays([40, 40, 40, 40], []);
    expect(findPatterns(toMap(list), pet, 1, ['07:40'], TODAY, [])).toEqual([]);
  });

  it('takes medians rounded to 10 minutes', () => {
    const list = mealDays([35, 37, 40, 40, 43, 45], [5, 8, 10, 10, 12, 15]);
    const [p] = findPatterns(toMap(list), pet, 2, ['07:40', '19:10'], TODAY, []);
    expect(p.text).toBe('O Thor costuma comer às 7h40 e às 19h10.');
    expect(p.id).toBe('meals:07:40,19:10');
  });

  it('uses A for a female pet', () => {
    const list = mealDays([40, 40, 40, 40, 40], []);
    const [p] = findPatterns(toMap(list), { name: 'Mel', sex: 'female' } as Pet, 1, ['07:40'], TODAY, []);
    expect(p.text).toBe('A Mel costuma comer às 7h40.');
  });

  it('suggests reminder times only when they differ by 30 min or more', () => {
    const list = mealDays([35, 37, 40, 40, 43, 45], [5, 8, 10, 10, 12, 15]);
    const near = findPatterns(toMap(list), pet, 2, SAVED, TODAY, []);
    expect(near[0].mealTimes).toBeUndefined();
    const far = findPatterns(toMap(list), pet, 2, ['08:30', '19:00'], TODAY, []);
    expect(far[0].mealTimes).toEqual(['07:40', '19:10']);
  });

  it('ignores undone meals and rows older than 14 days', () => {
    const list = mealDays([40, 40, 40, 40, 40], []);
    list[0].deletedAt = list[0].createdAt;
    list.push(act('food', addDays(TODAY, -20), '07:40'));
    expect(findPatterns(toMap(list), pet, 1, ['07:40'], TODAY, [])).toEqual([]);
  });

  it('stays hidden, and comes back under a new id when the medians move', () => {
    const list = mealDays([35, 37, 40, 40, 43, 45], [5, 8, 10, 10, 12, 15]);
    expect(findPatterns(toMap(list), pet, 2, SAVED, TODAY, ['meals:07:40,19:10'])).toEqual([]);
    const moved = mealDays([65, 67, 70, 70, 73, 75], [35, 38, 40, 40, 42, 45]);
    const again = findPatterns(toMap(moved), pet, 2, SAVED, TODAY, ['meals:07:40,19:10']);
    expect(again[0].id).toBe('meals:08:10,19:40');
  });
});

describe('synthetic history', () => {
  it('ignores activities stamped at noon of their day', () => {
    const list = [1, 2, 3, 4, 5, 6].map((d) => act('food', addDays(TODAY, -d), '12:00'));
    expect(findPatterns(toMap(list), pet, 1, ['12:00'], TODAY, [])).toEqual([]);
  });

  it('also when the server wrote the noon stamp as +00:00', () => {
    const list = [1, 2, 3, 4, 5, 6].map((d) => {
      const a = act('food', addDays(TODAY, -d), '12:00');
      return { ...a, createdAt: new Date(noonOf(a.day)).toISOString().replace(/\.000Z$/, '+00:00') };
    });
    expect(list[0].createdAt).toMatch(/\+00:00$/);
    expect(findPatterns(toMap(list), pet, 1, ['12:00'], TODAY, [])).toEqual([]);
  });
});

describe('walk pattern', () => {
  it('finds the usual hour', () => {
    const list = [-1, -2, -3, -4, -5].map((d, i) => act('walk', addDays(TODAY, d), i % 2 ? '17:50' : '18:20'));
    const p = findPatterns(toMap(list), pet, 2, SAVED, TODAY, []);
    expect(p).toEqual([{ id: 'walk:18', text: 'Os passeios costumam ser por volta das 18h.' }]);
  });

  const walkAt = (time: string) =>
    findPatterns(toMap([1, 2, 3, 4, 5].map((d) => act('walk', addDays(TODAY, -d), time))), pet, 2, SAVED, TODAY, [])[0].text;

  it('says "da 1h", "da meia-noite" and "do meio-dia"', () => {
    expect(walkAt('01:00')).toBe('Os passeios costumam ser por volta da 1h.');
    expect(walkAt('00:10')).toBe('Os passeios costumam ser por volta da meia-noite.');
    expect(walkAt('12:10')).toBe('Os passeios costumam ser por volta do meio-dia.');
    expect(walkAt('02:00')).toBe('Os passeios costumam ser por volta das 2h.');
  });
});

describe('hard weekday', () => {
  const complete = (day: string) => [
    act('food', day, '07:30'),
    act('food', day, '19:00'),
    act('water', day, '08:00'),
    act('walk', day, '09:00'),
    act('play', day, '10:00'),
  ];

  it('names the weekday that keeps coming out incomplete', () => {
    const list: Activity[] = [];
    for (let i = 1; i <= 28; i++) {
      const day = addDays(TODAY, -i);
      const weekday = new Date(`${day}T12:00:00`).getDay();
      if (weekday === 0) list.push(act('water', day, '08:00'));
      else list.push(...complete(day));
    }
    const p = findPatterns(toMap(list), pet, 2, SAVED, TODAY, []);
    expect(p.find((x) => x.id === 'weekday:0')?.text).toBe(
      'Domingo costuma ser o dia mais corrido.',
    );
  });

  it('does not blame days before the pet had any activity', () => {
    const list = complete(addDays(TODAY, -1));
    expect(findPatterns(toMap(list), pet, 2, SAVED, TODAY, [])).toEqual([]);
  });
});
