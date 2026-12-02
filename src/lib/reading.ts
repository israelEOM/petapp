import type { MascotAction } from '@/lib/mascot';
import type { Sex, Species } from '@/store/types';

/** The answers the reading is built from (a subset of the onboarding draft). */
export interface ReadingInput {
  name: string;
  species: Species;
  sex: Sex;
  /** "mm/aaaa" or empty */
  birth: string;
  meals: number;
  walkMinutes: number;
}

export type ArchetypeId = 'filhote' | 'sabio' | 'explorador' | 'guloso' | 'dorminhoco' | 'companheiro' | 'independente' | 'original';

export interface Reading {
  id: ArchetypeId;
  /** "O Explorador" / "A Exploradora" */
  title: string;
  /** one open line about the pet */
  line: string;
  /** the part unlocked at level 2 */
  more: string;
  /** what Pipoca acts out on the card */
  action: MascotAction;
  tint: string;
}

/** Months since "mm/aaaa", or null when unknown or in the future. */
export function ageMonths(birth: string, now: Date = new Date()): number | null {
  const m = birth.trim().match(/^(\d{1,2})\/(\d{4})$/);
  if (!m) return null;
  const months = (now.getFullYear() - Number(m[2])) * 12 + (now.getMonth() + 1 - Number(m[1]));
  return months < 0 ? null : months;
}

const SENIOR_MONTHS: Record<Species, number> = { dog: 96, cat: 120, other: 96 };

/** Picks the archetype. Order matters: age first, then routine, then species. */
export function archetypeOf(input: ReadingInput, now: Date = new Date()): ArchetypeId {
  const months = ageMonths(input.birth, now);
  if (months !== null && months < 12) return 'filhote';
  if (months !== null && months >= SENIOR_MONTHS[input.species]) return 'sabio';
  if (input.species === 'dog' && input.walkMinutes >= 60) return 'explorador';
  if (input.meals >= 3) return 'guloso';
  if (input.species === 'dog' && input.walkMinutes <= 15) return 'dorminhoco';
  if (input.species === 'dog') return 'companheiro';
  if (input.species === 'cat') return 'independente';
  return 'original';
}

type Text = (n: string, f: boolean) => string;
const T: Record<ArchetypeId, { title: Text; line: Text; more: Text; action: MascotAction; tint: string }> = {
  filhote: {
    title: (_, f) => (f ? 'A Filhote Curiosa' : 'O Filhote Curioso'),
    line: (n) => `${n} está descobrindo o mundo, um cheirinho de cada vez. Rotina agora vira confiança para a vida toda.`,
    more: (n) => `Filhotes aprendem rápido com repetição: horários fixos de comida e passeio deixam ${n} mais calmo e seguro.`,
    action: 'play',
    tint: '#FFE7B8',
  },
  sabio: {
    title: (_, f) => (f ? 'A Sábia Tranquila' : 'O Sábio Tranquilo'),
    line: (n) => `${n} já viu de tudo e sabe aproveitar o que importa: uma soneca boa e companhia por perto.`,
    more: (_, f) => `Na idade ${f ? 'dela' : 'dele'}, o check-up anual vale ouro. A aba Saúde avisa antes de cada cuidado.`,
    action: 'health',
    tint: '#E4DFF7',
  },
  explorador: {
    title: (_, f) => (f ? 'A Exploradora' : 'O Explorador'),
    line: (n) => `${n} tem o mundo como quintal. Passeio longo é o ponto alto do dia, e todo poste tem uma história.`,
    more: (n) => `Energia alta pede saída: dias sem passeio costumam virar bagunça em casa. Mantenha a sequência e ${n} agradece.`,
    action: 'walk',
    tint: '#D7F5E3',
  },
  guloso: {
    title: (_, f) => (f ? 'A Gulosa de Carteirinha' : 'O Guloso de Carteirinha'),
    line: (n) => `${n} sabe a hora exata de cada refeição, às vezes melhor que você. Comida é carinho.`,
    more: () => 'Várias refeições pedem atenção à quantidade total do dia. Se mais de uma pessoa alimenta, o app avisa antes de repetir.',
    action: 'eat',
    tint: '#FFE1CC',
  },
  dorminhoco: {
    title: (_, f) => (f ? 'A Dorminhoca' : 'O Dorminhoco'),
    line: (n) => `${n} prefere o sofá ao parque, e tudo bem. Um passeio curto e muito cafuné já fazem o dia.`,
    more: () => 'Mesmo os mais calmos precisam de um pouco de movimento todo dia. Brincar 10 minutos já conta.',
    action: 'perk',
    tint: '#DCEBFF',
  },
  companheiro: {
    title: (_, f) => (f ? 'A Melhor Amiga' : 'O Melhor Amigo'),
    line: (n) => `${n} vive para estar junto: comida, passeio e brincadeira, contanto que seja com você.`,
    more: (n) => `Rotina dividida em família deixa ${n} ainda mais feliz. Convide quem cuida junto em Conquistas.`,
    action: 'celebrate',
    tint: '#FFE7B8',
  },
  independente: {
    title: (_, f) => (f ? 'A Independente' : 'O Independente'),
    line: (n) => `${n} faz as próprias regras e escolhe a hora do carinho. Quando escolhe você, vale o dia.`,
    more: () => 'Gatos escondem bem o desconforto: água fresca todo dia e as vacinas em dia fazem toda a diferença.',
    action: 'drink',
    tint: '#E4DFF7',
  },
  original: {
    title: (_, f) => (f ? 'A Original' : 'O Original'),
    line: (n) => `${n} não cabe em nenhuma caixinha. Cada cuidado aqui é feito sob medida.`,
    more: () => 'Anote o que é especial na rotina e o Pipoca lembra por você.',
    action: 'hop',
    tint: '#D7F5E3',
  },
};

/** The personality card shown in onboarding ("O jeito do Thor"). Deterministic, no AI. */
export function readingFor(input: ReadingInput, now: Date = new Date()): Reading {
  const id = archetypeOf(input, now);
  const t = T[id];
  const name = input.name.trim() || 'Seu pet';
  const female = input.sex === 'female';
  return { id, title: t.title(name, female), line: t.line(name, female), more: t.more(name, female), action: t.action, tint: t.tint };
}

/** The level that unlocks the rest of the reading. */
export const READING_UNLOCK_LEVEL = 2;
