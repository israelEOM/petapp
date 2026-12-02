/**
 * The onboarding paywall is designed but not charging yet: it shows only with
 * EXPO_PUBLIC_PAYWALL=1, and both buttons continue. RevenueCat purchases come once
 * the paid Apple Developer team exists.
 */
export const paywallEnabled = process.env.EXPO_PUBLIC_PAYWALL === '1';

export interface Plan {
  id: 'premium' | 'family';
  name: string;
  price: string;
  perks: string[];
}

export const TRIAL_DAYS = 7;

export const PLANS: Plan[] = [
  {
    id: 'premium',
    name: 'Pipoca Plus',
    price: 'R$ 14,90/mês',
    perks: [
      'Até 3 escudos para salvar a sequência',
      'Todas as casinhas do Pipoca',
      'O jeito completo {de} {pet} agora',
      'Cards dos Stories em todas as cores',
    ],
  },
  {
    id: 'family',
    name: 'Família',
    price: 'R$ 19,90/mês',
    perks: ['Tudo do Pipoca Plus', 'Família inteira cuidando junto', 'Escala de quem faz o quê'],
  },
];

export type OfferReason = 'onboarding' | 'scene' | 'shield' | 'reading' | 'share';

/** Perk copy with the pet's name and article filled in ("{de}" = do/da). */
export const perkText = (perk: string, petName: string, sex: 'male' | 'female' | string): string =>
  perk.replace('{de}', sex === 'female' ? 'da' : 'do').replace('{pet}', petName);

export function offerHeadline(reason: OfferReason, petName: string, sex: string = 'male'): { kicker: string; title: string } {
  const a = sex === 'female' ? 'a' : 'o';
  const name = petName.toUpperCase();
  switch (reason) {
    case 'onboarding':
      return {
        kicker: `O PIPOCA JÁ ESTÁ PRONTO PARA ${a.toUpperCase()} ${name}`,
        title: 'Mas antes: a melhor versão do Pipoca',
      };
    case 'scene':
      return { kicker: 'CASINHA DO PIPOCA', title: 'Leve o Pipoca para novos lugares' };
    case 'shield':
      return { kicker: 'SEQUÊNCIA PROTEGIDA', title: 'Até 3 escudos para dias corridos' };
    case 'reading':
      return { kicker: `O JEITO D${a.toUpperCase()} ${name}`, title: 'Veja tudo agora, sem esperar o nível 2' };
    case 'share':
      return { kicker: 'CARDS DOS STORIES', title: `Todas as cores para mostrar ${a} ${petName}` };
  }
}
