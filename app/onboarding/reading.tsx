import { router } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { OnboardingHeader } from '@/components/OnboardingHeader';
import { ReadingCard } from '@/components/ReadingCard';
import { Screen } from '@/components/Screen';
import { de } from '@/lib/pet';
import { haptic } from '@/lib/platform';
import { READING_UNLOCK_LEVEL, readingFor } from '@/lib/reading';
import { useOnboardingDraft } from '@/store/useOnboardingDraft';
import { colors, fonts } from '@/theme';

/** Step 5: a personality card built from the answers so far, before any ask. */
export default function ReadingStep() {
  const draft = useOnboardingDraft();
  const name = draft.name.trim();
  const reading = readingFor(draft);

  useEffect(() => {
    haptic.success();
  }, []);

  return (
    <Screen scroll>
      <OnboardingHeader step={5} />

      <View style={{ gap: 6 }}>
        <Text style={styles.title} accessibilityRole="header">
          Já conheço {draft.sex === 'female' ? 'a' : 'o'} {name}!
        </Text>
        <Text style={styles.subtitle}>Pelo que você contou, este é o jeito {de({ sex: draft.sex })} {name}.</Text>
      </View>

      <ReadingCard
        reading={reading}
        petName={`${de({ sex: draft.sex })} ${name}`}
        unlocked={false}
        lockLabel={`Mais detalhes no nível ${READING_UNLOCK_LEVEL}`}
      />

      <View style={{ flex: 1 }} />

      <Button label="Continuar" onPress={() => router.push('/onboarding/reminders')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: fonts.display, fontSize: 28, color: colors.ink },
  subtitle: { fontFamily: fonts.body, fontSize: 15, lineHeight: 21, color: colors.muted },
});
