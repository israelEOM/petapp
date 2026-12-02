import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Mascot } from '@/components/Mascot';
import { SceneVignette } from '@/components/PipocaScene';
import { Screen } from '@/components/Screen';
import { PLANS, TRIAL_DAYS, type Plan } from '@/lib/paywall';
import { haptic } from '@/lib/platform';
import { usePetStore } from '@/store/usePetStore';
import { colors, fonts, radius } from '@/theme';

/**
 * Shown right after the pet is set up, before meeting it on Hoje: the moment of most attachment.
 * Behind EXPO_PUBLIC_PAYWALL; no purchase yet, so both buttons continue.
 */
export default function Paywall() {
  const pet = usePetStore((s) => s.pet);
  const [plan, setPlan] = useState<Plan['id']>('family');
  const [cheer, setCheer] = useState(1);
  const art = pet?.sex === 'female' ? 'a' : 'o';

  const go = () => router.replace('/onboarding/done');

  return (
    <Screen scroll contentStyle={styles.content}>
      <SceneVignette scene="jardim" height={160}>
        <Pressable onPress={() => setCheer((c) => c + 1)} accessibilityRole="button" accessibilityLabel="Pipoca">
          <Mascot size={132} mood="happy" action="celebrate" actionKey={cheer} shadow={false} />
        </Pressable>
      </SceneVignette>

      <View style={styles.copy}>
        <Text style={styles.kicker}>
          O PIPOCA JÁ ESTÁ PRONTO PARA {art.toUpperCase()} {pet?.name.toUpperCase()}
        </Text>
        <Text style={styles.title} accessibilityRole="header">
          Mas antes: a melhor versão do Pipoca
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
                  <Text style={styles.perkText}>{perk}</Text>
                </View>
              ))}
            </Pressable>
          );
        })}
      </View>

      <View style={{ flex: 1 }} />

      <View style={styles.actions}>
        <Button label={`Começar ${TRIAL_DAYS} dias grátis`} onPress={go} />
        <Pressable onPress={go} accessibilityRole="button" hitSlop={8} style={styles.skip}>
          <Text style={styles.skipText}>Agora não</Text>
        </Pressable>
        <Text style={styles.fine}>Cancele quando quiser. Nada é cobrado durante o teste.</Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { alignItems: 'center', paddingTop: 24, gap: 18 },
  copy: { alignItems: 'center', gap: 8 },
  kicker: { fontFamily: fonts.black, fontSize: 12, letterSpacing: 1, color: colors.primary, textAlign: 'center' },
  title: { fontFamily: fonts.display, fontSize: 28, lineHeight: 34, color: colors.ink, textAlign: 'center', maxWidth: 320 },
  plans: { alignSelf: 'stretch', gap: 12 },
  plan: { backgroundColor: colors.card, borderRadius: radius.lg - 6, padding: 16, gap: 8, borderWidth: 2, borderColor: colors.border },
  planOn: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  planHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 4 },
  planName: { fontFamily: fonts.display, fontSize: 20, color: colors.ink },
  planPrice: { fontFamily: fonts.black, fontSize: 15, color: colors.primary },
  perk: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  perkText: { fontFamily: fonts.body, fontSize: 14, color: colors.ink },
  actions: { alignSelf: 'stretch', gap: 8, alignItems: 'center' },
  skip: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 16 },
  skipText: { fontFamily: fonts.bold, fontSize: 15, color: colors.primary },
  fine: { fontFamily: fonts.body, fontSize: 12, color: colors.muted, textAlign: 'center' },
});
