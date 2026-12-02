import { CARD_THEMES, FOOTER, contrast, shareCardText, themeLocked } from '../shareCard';
import type { Pet } from '@/store/types';

const thor: Pet = { name: 'Thor', species: 'dog', breed: '', birth: '', weightKg: '', sex: 'male' };
const base = { pet: thor, streak: 0, levelName: 'Filhote', archetypeTitle: 'O Explorador' };

describe('shareCardText', () => {
  it('has no streak line when the streak is under 2', () => {
    expect(shareCardText(base).lines).toEqual(['Nível: Filhote', 'O Explorador']);
    expect(shareCardText({ ...base, streak: 1 }).lines).toHaveLength(2);
  });

  it('adds the streak line first from 2 days', () => {
    expect(shareCardText({ ...base, streak: 5 }).lines[0]).toBe('5 dias seguidos');
  });

  it('uses the badge title as the headline', () => {
    expect(shareCardText({ ...base, badgeTitle: '3 dias seguidos' }).headline).toBe('3 dias seguidos');
  });

  it('defaults the headline to the pet and Pipoca', () => {
    expect(shareCardText(base).headline).toBe('Thor e Pipoca');
  });
});

describe('themes', () => {
  it('only roxo is free', () => {
    expect(themeLocked('roxo', false)).toBe(false);
    expect(themeLocked('sol', false)).toBe(true);
    expect(themeLocked('noite', false)).toBe(true);
    expect(themeLocked('noite', true)).toBe(false);
  });

  it('keeps the footer readable on every theme', () => {
    expect(FOOTER).toBe('PetApp · o Duolingo do seu pet');
    for (const t of Object.values(CARD_THEMES)) expect(contrast(t.footer, t.panel)).toBeGreaterThanOrEqual(4.5);
    for (const t of Object.values(CARD_THEMES)) expect(contrast(t.text, t.panel)).toBeGreaterThanOrEqual(4.5);
  });
});
