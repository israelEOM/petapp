import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Mascot } from '@/components/Mascot';
import { Screen } from '@/components/Screen';
import { PLANS, TRIAL_DAYS, offerHeadline, perkText, type OfferReason, type Plan } from '@/lib/paywall';
import { haptic } from '@/lib/platform';
import { usePetStore } from '@/store/usePetStore';
import { usePlus } from '@/store/usePlus';
import { colors, fonts, radius } from '@/theme';

interface PlusOfferProps {
  reason: OfferReason;
  /** called after the trial starts or the owner skips */
  onDone: () => void;
}

/**
 * The Plus offer: shown after onboarding and from every locked feature. Behind EXPO_PUBLIC_PAYWALL;
 * nothing is charged yet, "Começar 7 dias grátis" starts a local trial (once per phone).
 */
export function PlusOffer({ reason, onDone }: PlusOfferProps) {
  const pet = usePetStore((s) => s.pet);
  const trialUsed = usePlus((s) => s.trialEndsAt !== null);
  const startTrial = usePlus((s) => s.startTrial);
  const [plan, setPlan] = useState<Plan['id']>('family');
  const [cheer, setCheer] = useState(1);
  const name = pet?.name ?? 'seu pet';
  const sex = pet?.sex ?? 'male';
  const { kicker, title } = offerHeadline(reason, name, sex);

  const start = () => {
    startTrial();
    onDone();
  };

  return (
    <Screen scroll background={colors.primary} statusBar="light" contentStyle={styles.content}>
      <Pressable onPress={() => setCheer((c) => c + 1)} accessibilityRole="button" accessibilityLabel="Pipoca">
        <Mascot size={150} mood="happy" action="celebrate" actionKey={cheer} shadow={false} />
      </Pressable>

      <View style={styles.copy}>
        <Text style={styles.kicker}>{kicker}</Text>
        <Text style={styles.title} accessibilityRole="header">
          {title}
        </Text>
      </View>

      <View style={styles.plans} accessibilityRole="radiogroup">
        {PLANS.map((p) => {
          const on = plan === p.id;
          return (
            <Pressable
              key={p.id}
              onPress={() => {
                haptic.light();
                setPlan(p.id);
              }}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              accessibilityLabel={`${p.name}, ${p.price}`}
              style={[styles.plan, on && styles.planOn]}
            >
              <View style={styles.planHead}>
                <Text style={styles.planName}>{p.name}</Text>
                <Text style={styles.planPrice}>{p.price}</Text>
              </View>
              {p.perks.map((perk) => (
                <View key={perk} style={styles.perk}>
                  <Icon name="check" size={16} color={colors.primary} strokeWidth={3} />
                  <Text style={styles.perkText}>{perkText(perk, name, sex)}</Text>
                </View>
              ))}
            </Pressable>
          );
        })}
      </View>

      <View style={{ flex: 1 }} />

      <View style={styles.actions}>
        {trialUsed ? (
          <Button label="Assinar (em breve)" variant="yellow" disabled onPress={() => {}} />
        ) : (
          <Button label={`Começar ${TRIAL_DAYS} dias grátis`} variant="yellow" onPress={start} />
        )}
        <Pressable onPress={onDone} accessibilityRole="button" hitSlop={8} style={styles.skip}>
          <Text style={styles.skipText}>Agora não</Text>
        </Pressable>
        <Text style={styles.fine}>
          {trialUsed ? 'As assinaturas chegam em breve.' : 'Cancele quando quiser. Nada é cobrado durante o teste.'}
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { alignItems: 'center', paddingTop: 24, gap: 18 },
  copy: { alignItems: 'center', gap: 8 },
  kicker: { fontFamily: fonts.black, fontSize: 12, letterSpacing: 1, color: colors.yellow, textAlign: 'center' },
  title: { fontFamily: fonts.display, fontSize: 28, lineHeight: 34, color: '#FFFFFF', textAlign: 'center', maxWidth: 320 },
  plans: { alignSelf: 'stretch', gap: 12 },
  plan: { backgroundColor: '#FFFFFF', borderRadius: radius.lg - 6, padding: 16, gap: 8, borderWidth: 3, borderColor: 'transparent' },
  planOn: { borderColor: colors.yellow },
  planHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  planName: { fontFamily: fonts.display, fontSize: 20, color: colors.ink },
  planPrice: { fontFamily: fonts.black, fontSize: 15, color: colors.primary },
  perk: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  perkText: { fontFamily: fonts.body, fontSize: 14, color: colors.ink },
  actions: { alignSelf: 'stretch', gap: 8, alignItems: 'center' },
  skip: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 16 },
  skipText: { fontFamily: fonts.bold, fontSize: 15, color: '#FFFFFF' },
  fine: { fontFamily: fonts.body, fontSize: 12, color: '#DCD4FF', textAlign: 'center' },
});
