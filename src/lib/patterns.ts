import type { Activity, Pet } from '@/store/types';
import { deriveLogs, isLive, noonOf } from './activities';
import { addDays } from './dates';
import { streakDay } from './gamification';
import { art } from './pet';
import { formatTime } from './reminders';

/** A routine habit Pipoca noticed. The id carries its value, so a changed habit gets a new id. */
export interface Pattern {
  id: string;
  text: string;
  /** meal patterns only: the times to offer as reminders, when they differ from the saved ones */
  mealTimes?: string[];
}

const MIN_SAMPLES = 5;
const WINDOW_DAYS = 14;
const WEEKDAYS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

const pad = (n: number) => String(n).padStart(2, '0');
const toHHMM = (min: number) => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
const toMin = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/** Minutes since local midnight of an ISO timestamp, in the phone's time zone. */
function minuteOfDay(iso: string): number {
  const d = new Date(iso);
  return d.getHours() * 60 + d.getMinutes();
}

/** Live routine activities (no undone ones, no shields, no health doses). */
const routine = (a: Activity) => isLive(a) && (a.kind === 'food' || a.kind === 'water' || a.kind === 'walk' || a.kind === 'play');

function mealPattern(recent: Activity[], pet: Pet, meals: number, saved: string[]): Pattern | null {
  const byDay: Record<string, Activity[]> = {};
  for (const a of recent) if (a.kind === 'food') (byDay[a.day] ??= []).push(a);
  const samples: number[][] = Array.from({ length: meals }, () => []);
  for (const list of Object.values(byDay)) {
    list.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    list.slice(0, meals).forEach((a, i) => samples[i].push(minuteOfDay(a.createdAt)));
  }
  if (meals < 1 || samples.some((s) => s.length < MIN_SAMPLES)) return null;

  const times = samples.map((s) => toHHMM(Math.min(23 * 60 + 50, Math.round(median(s) / 10) * 10)));
  const names = times.map(formatTime);
  const spoken = names.length === 1 ? `às ${names[0]}` : `${names.slice(0, -1).map((t) => `às ${t}`).join(', ')} e às ${names[names.length - 1]}`;
  const article = art(pet).toUpperCase();
  const differs = times.some((t, i) => saved[i] === undefined || Math.abs(toMin(t) - toMin(saved[i])) >= 30);
  return {
    id: `meals:${times.join(',')}`,
    text: `${article} ${pet.name} costuma comer ${spoken}.`,
    ...(differs ? { mealTimes: times } : {}),
  };
}

function walkPattern(recent: Activity[]): Pattern | null {
  const mins = recent.filter((a) => a.kind === 'walk').map((a) => minuteOfDay(a.createdAt));
  if (mins.length < MIN_SAMPLES) return null;
  const hour = Math.min(23, Math.round(median(mins) / 60));
  return { id: `walk:${hour}`, text: `Os passeios costumam ser por volta ${aroundHour(hour)}.` };
}

/** "da meia-noite", "da 1h", "do meio-dia", "das 18h". */
function aroundHour(hour: number): string {
  if (hour === 0) return 'da meia-noite';
  if (hour === 12) return 'do meio-dia';
  return `${hour === 1 ? 'da' : 'das'} ${formatTime(`${pad(hour)}:00`)}`;
}

/**
 * The weekday that was incomplete on at least 3 of its last 4 dates (yesterday back 28 days).
 * Dates before the first logged activity don't count, so a new pet isn't told every day is hard.
 * Only the worst one is returned (ties go to the earliest weekday), and nothing when most weekdays
 * qualify, which just means the routine isn't logged much.
 */
function weekdayPattern(activities: Record<string, Activity>, meals: number, today: string): Pattern | null {
  const live = Object.values(activities).filter(routine);
  if (!live.length) return null;
  const first = live.reduce((min, a) => (a.day < min ? a.day : min), live[0].day);
  const logs = deriveLogs(activities, meals);
  const missed = new Array<number>(7).fill(0);
  for (let i = 1; i <= 28; i++) {
    const day = addDays(today, -i);
    if (day < first) continue;
    if (!streakDay(logs[day], meals)) missed[new Date(`${day}T12:00:00`).getDay()] += 1;
  }
  const hard = missed.filter((m) => m >= 3).length;
  if (hard === 0 || hard > 3) return null;
  const worst = missed.indexOf(Math.max(...missed));
  return {
    id: `weekday:${worst}`,
    text: `${WEEKDAYS[worst]} costuma ser o dia mais corrido.`,
  };
}

/**
 * Habits seen in the last 14 days (meals, walks) and the 28-day hard weekday. Patterns whose id is
 * in `hidden` are dropped; since the id carries the value, a habit that changes comes back.
 */
export function findPatterns(
  activities: Record<string, Activity>,
  pet: Pet,
  meals: number,
  savedMealTimes: string[],
  today: string,
  hidden: string[],
): Pattern[] {
  const from = addDays(today, -(WINDOW_DAYS - 1));
  // Migrated or uploaded history is stamped at exactly noon of its day: not a real time, so skip it.
  const recent = Object.values(activities).filter(
    // Compare instants: the server writes "+00:00" where noonOf writes "Z".
    (a) => routine(a) && a.day >= from && a.day <= today && Date.parse(a.createdAt) !== Date.parse(noonOf(a.day)),
  );
  const found = [
    mealPattern(recent, pet, meals, savedMealTimes),
    walkPattern(recent),
    weekdayPattern(activities, meals, today),
  ];
  return found.filter((p): p is Pattern => !!p && !hidden.includes(p.id));
}
