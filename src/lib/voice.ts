import type { FactId, Pet, PetFact } from '@/store/types';
import { art, de } from './pet';

/**
 * Reminder copy in Pipoca's first-person voice. Pure. The server mirrors the meal and
 * close-day strings in supabase/functions/due-reminders/index.ts; keep both in step.
 */

export interface Copy {
  title: string;
  body: string;
}

export const MORNING_TIME = '08:30';

export function mealCopy(pet: Pet, index: number, meals: number): Copy {
  const what = meals === 1 ? 'a comida' : `a ${index + 1}ª refeição`;
  return { title: 'Tô com fome!', body: `Já é hora d${what} ${de(pet)} ${pet.name}. Me avisa quando servir?` };
}

/** "a, b e c" */
export function joinPt(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} e ${items[items.length - 1]}`;
}

/** `missing` items carry their article ("o passeio", "as 2 refeições") or a count ("1 refeição"). */
export function closeDayCopy(_pet: Pet, missing: string[], streak: number): Copy {
  const title = streak >= 2 ? `Nossa sequência de ${streak} dias!` : 'Bora fechar o dia?';
  if (!missing.length) return { title, body: 'Vamos completar as 4 tarefas pra manter nossa sequência?' };
  const plural = missing.length > 1 || missing[0].startsWith('as ');
  return { title, body: `${plural ? 'Faltam' : 'Falta'} ${joinPt(missing)} pra gente completar o dia.` };
}

export const healthCopy = {
  late(pet: Pet, name: string, dueLabel: string | null): Copy {
    return {
      title: `Atrasado: ${name}`,
      body: dueLabel
        ? `Venceu em ${dueLabel}. Quando cuidar disso, me conta na aba Saúde.`
        : `Tá na hora de cuidar ${de(pet)} ${pet.name}. Quando fizer, me conta na aba Saúde.`,
    };
  },
  soon(_pet: Pet, name: string, days: number, dueLabel: string): Copy {
    return { title: `${name} em ${days} dias`, body: `Vence em ${dueLabel}. Que tal marcar com o veterinário?` };
  },
  due(pet: Pet, name: string): Copy {
    return {
      title: `${name}: vence hoje`,
      body: `Depois de cuidar ${de(pet)} ${pet.name}, toca em "Feito hoje" na aba Saúde pra eu saber.`,
    };
  },
};

interface MorningInput {
  pet: Pet;
  day: string;
  streak: number;
  facts: Partial<Record<FactId, PetFact>>;
}

function hash(s: string): number {
  let h = 7;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

/** A template returns null when it lacks what it needs, and the next one is tried. */
export function morningNote({ pet, day, streak, facts }: MorningInput): Copy {
  const toy = facts.toy?.value?.trim().replace(/\s+/g, ' ');
  const templates: (() => string | null)[] = [
    () => (toy ? `Hoje tem ${toy}?` : null),
    () => (streak >= 2 ? `${streak} dias seguidos cuidando ${de(pet)} ${pet.name}. Orgulho!` : null),
    () => 'Mais um dia juntos! Por onde a gente começa?',
    () => (toy ? `Tô com a pata coçando pra brincar de ${toy}.` : null),
    () => `Que tal um passeio com ${art(pet)} ${pet.name} hoje? Tô esperando!`,
    () => `Água fresca, comida e carinho: o dia ${de(pet)} ${pet.name} começa com você.`,
  ];
  const start = hash(day) % templates.length;
  for (let k = 0; k < templates.length; k++) {
    const body = templates[(start + k) % templates.length]();
    if (body) return { title: 'Bom dia!', body };
  }
  return { title: 'Bom dia!', body: 'Mais um dia juntos!' };
}
