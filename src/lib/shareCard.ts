import type { Pet } from '@/store/types';

export type CardTheme = 'roxo' | 'sol' | 'noite';

export interface CardColors {
  label: string;
  /** panel under the scene, behind the text */
  panel: string;
  text: string;
  footer: string;
  accent: string;
}

export const CARD_THEMES: Record<CardTheme, CardColors> = {
  roxo: { label: 'Roxo', panel: '#5B3FD6', text: '#FFFFFF', footer: '#E6E0FF', accent: '#FFD25A' },
  sol: { label: 'Sol', panel: '#FFD25A', text: '#1F1B3A', footer: '#1F1B3A', accent: '#5B3FD6' },
  noite: { label: 'Noite', panel: '#1F1B3A', text: '#FFFFFF', footer: '#D6D2EE', accent: '#FFD25A' },
};

export const THEME_ORDER: CardTheme[] = ['roxo', 'sol', 'noite'];

export const FOOTER = 'PetApp · o Duolingo do seu pet';

export const themeLocked = (t: CardTheme, plus: boolean) => t !== 'roxo' && !plus;

export interface ShareCardInput {
  pet: Pet;
  streak: number;
  levelName: string;
  archetypeTitle: string;
  badgeTitle?: string;
}

export function shareCardText({ pet, streak, levelName, archetypeTitle, badgeTitle }: ShareCardInput): { headline: string; lines: string[] } {
  const lines: string[] = [];
  if (streak >= 2) lines.push(`${streak} dias seguidos`);
  lines.push(`Nível: ${levelName}`, archetypeTitle);
  return { headline: badgeTitle ?? `${pet.name} e Pipoca`, lines };
}

function luminance(hex: string): number {
  const c = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

/** WCAG contrast ratio between two "#RRGGBB" colours. */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
