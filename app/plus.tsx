import { router, useLocalSearchParams } from 'expo-router';

import { PlusOffer } from '@/components/PlusOffer';
import type { OfferReason } from '@/lib/paywall';

const REASONS: OfferReason[] = ['onboarding', 'scene', 'shield', 'reading', 'share'];

/** Modal opened from every locked Plus feature: /plus?reason=shield */
export default function Plus() {
  const { reason } = useLocalSearchParams<{ reason?: string }>();
  const r = REASONS.find((x) => x === reason) ?? 'scene';
  return <PlusOffer reason={r} onDone={() => (router.canGoBack() ? router.back() : router.replace('/'))} />;
}
