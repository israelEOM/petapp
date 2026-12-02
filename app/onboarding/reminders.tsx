import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Mascot } from '@/components/Mascot';
import { SceneVignette } from '@/components/PipocaScene';
import { NotificationPreview } from '@/components/NotificationPreview';
import { OnboardingHeader } from '@/components/OnboardingHeader';
import { ReminderSettings } from '@/components/ReminderSettings';
import { Screen } from '@/components/Screen';
import { requestPermission } from '@/lib/notifications';
import { applyAnswer } from '@/lib/health';
import { de, defaultHealth } from '@/lib/pet';
import { haptic } from '@/lib/platform';
import { paywallEnabled } from '@/lib/paywall';
import { defaultReminders } from '@/lib/reminders';
import type { Reminders } from '@/store/types';
import { useOnboardingDraft } from '@/store/useOnboardingDraft';
import { usePetStore } from '@/store/usePetStore';
import { colors, fonts } from '@/theme';

export default function RemindersStep() {
  const draft = useOnboardingDraft();
  const completeOnboarding = usePetStore((s) => s.completeOnboarding);
  const [reminders, setReminders] = useState<Reminders>(() => defaultReminders(draft.meals));
  const [busy, setBusy] = useState(false);
  const name = draft.name.trim();

  const finish = (enabled: boolean) => {
    completeOnboarding(
      {
        name,
        species: draft.species,
        breed: draft.breed.trim(),
        birth: draft.birth,
        weightKg: draft.weightKg,
        sex: draft.sex,
      },
      { meals: draft.meals, walkMinutes: draft.walkMinutes },
      { ...reminders, enabled },
      defaultHealth(draft.species).map((item) => applyAnswer(item, draft.health[item.id])),
    );
    haptic.success();
    router.replace(paywallEnabled ? '/onboarding/paywall' : '/onboarding/done');
  };

  const enable = async () => {
    if (busy) return;
    setBusy(true);
    await requestPermission();
    setBusy(false);
    // Keep the choice even if the OS said no: the Lembretes screen explains how to allow it later.
    finish(true);
  };

  return (
    <Screen scroll>
      <OnboardingHeader step={6} />

      <View style={styles.heading}>
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={styles.title} accessibilityRole="header">
            Posso te mandar mensagens?
          </Text>
          <Text style={styles.subtitle}>Eu aviso na hora da comida e antes das vacinas. Dá para mudar depois.</Text>
        </View>
      </View>

      <SceneVignette height={132}>
        <Mascot size={108} mood="happy" wave />
      </SceneVignette>

      <NotificationPreview
        title="Pipoca"
        body={`Tô com fome! Já é hora da comida ${de({ sex: draft.sex })} ${name || 'seu pet'}.`}
      />

      <ReminderSettings value={reminders} meals={draft.meals} onChange={(patch) => setReminders((r) => ({ ...r, ...patch }))} />

      <View style={{ flex: 1 }} />

      <View style={styles.actions}>
        <Button label="Receber mensagens do Pipoca" onPress={enable} disabled={busy} />
        <Button label="Agora não" variant="ghost" onPress={() => finish(false)} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { fontFamily: fonts.display, fontSize: 26, color: colors.ink },
  subtitle: { fontFamily: fonts.body, fontSize: 15, lineHeight: 21, color: colors.muted },
  actions: { gap: 4 },
});
