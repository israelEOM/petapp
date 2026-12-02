import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Mascot } from '@/components/Mascot';
import { SceneVignette } from '@/components/PipocaScene';
import { Screen } from '@/components/Screen';
import { usePetStore } from '@/store/usePetStore';
import { accountsEnabled, useSession } from '@/store/useSession';
import { colors, fonts } from '@/theme';

export default function Welcome() {
  const onboarded = usePetStore((s) => s.onboarded);
  const signedIn = useSession((s) => s.session !== null);
  const link = useSession((s) => s.link);
  const switchToCloudPet = useSession((s) => s.switchToCloudPet);

  // Signing in on a new phone brings the account's pet down; then there's nothing to set up.
  // Only while this screen is in front: it stays mounted under the onboarding steps, and finishing
  // them must still show the paywall and "Tudo pronto!".
  useFocusEffect(
    useCallback(() => {
      if (onboarded) router.replace('/(tabs)');
    }, [onboarded]),
  );

  const accountNote =
    link.status === 'working'
      ? 'Buscando seus dados…'
      : link.status === 'cloud'
        ? 'Não deu para baixar seus dados agora.'
        : link.status === 'error'
          ? link.message
          : null;

  return (
    <Screen scroll contentStyle={styles.content}>
      <SceneVignette height={240}>
        <Mascot size={200} wave />
      </SceneVignette>

      <View style={styles.copy}>
        <Text style={styles.title} accessibilityRole="header">
          Oi! Eu sou o Pipoca
        </Text>
        <Text style={styles.body}>Registre a rotina e a saúde do seu pet, com o Pipoca por perto.</Text>
      </View>

      <View style={{ flex: 1 }} />

      {signedIn && accountNote && <Text style={styles.note}>{accountNote}</Text>}
      <Button label="Começar" onPress={() => router.push('/onboarding/species')} />
      {accountsEnabled && !signedIn && (
        <Pressable
          onPress={() => router.push('/account/sign-in')}
          accessibilityRole="button"
          hitSlop={8}
          style={({ pressed }) => [styles.link, pressed && { opacity: 0.6 }]}
        >
          <Text style={styles.linkText}>Já tenho conta</Text>
        </Pressable>
      )}
      {signedIn && link.status === 'cloud' && (
        <Pressable
          onPress={() => switchToCloudPet()}
          accessibilityRole="button"
          hitSlop={8}
          style={({ pressed }) => [styles.link, pressed && { opacity: 0.6 }]}
        >
          <Text style={styles.linkText}>Tentar de novo</Text>
        </Pressable>
      )}
      <Pressable
        onPress={() => router.push('/family/join')}
        accessibilityRole="button"
        style={({ pressed }) => [styles.link, pressed && { opacity: 0.65 }]}
      >
        <Text style={styles.linkText}>Tenho um convite</Text>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 24, gap: 12 },
  copy: { gap: 8 },
  title: { fontFamily: fonts.display, fontSize: 34, lineHeight: 38, color: colors.ink },
  body: { fontFamily: fonts.body, fontSize: 17, lineHeight: 24, color: colors.muted },
  note: { fontFamily: fonts.bold, fontSize: 14, color: colors.muted, textAlign: 'center' },
  link: { minHeight: 44, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 12 },
  linkText: { fontFamily: fonts.bold, fontSize: 16, color: colors.primary },
});
