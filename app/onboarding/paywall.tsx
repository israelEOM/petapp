import { router } from 'expo-router';

import { PlusOffer } from '@/components/PlusOffer';

/** Shown right after the pet is set up, before meeting it on Hoje: the moment of most attachment. */
export default function Paywall() {
  return <PlusOffer reason="onboarding" onDone={() => router.replace('/onboarding/done')} />;
}
