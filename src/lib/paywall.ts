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
    name: 'Premium',
    price: 'R$ 14,90/mês',
    perks: ['Roupinhas e acessórios do Pipoca', 'O jeito completo do seu pet', 'Cards para os Stories'],
  },
  {
    id: 'family',
    name: 'Família',
    price: 'R$ 19,90/mês',
    perks: ['Tudo do Premium', 'Família inteira cuidando junto', 'Escala de quem faz o quê'],
  },
];
