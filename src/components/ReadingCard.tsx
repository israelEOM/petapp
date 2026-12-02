import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ACTION_MS } from '@/lib/mascot';
import type { Reading } from '@/lib/reading';
import { colors, fonts, radius } from '@/theme';
import { Icon } from './Icon';
import { Mascot } from './Mascot';

interface ReadingCardProps {
  reading: Reading;
  petName: string;
  /** the second part shows only once unlocked */
  unlocked: boolean;
  lockLabel: string;
  /** makes the lock pill tappable (opens the Plus offer) */
  onLockedPress?: () => void;
}

/** "O jeito do Thor": the personality card from onboarding, also shown on Conquistas. */
export function ReadingCard({ reading, petName, unlocked, lockLabel, onLockedPress }: ReadingCardProps) {
  // Pipoca acts out the archetype, then pauses, on a loop.
  const [key, setKey] = useState(1);
  useEffect(() => {
    const t = setInterval(() => setKey((k) => k + 1), ACTION_MS[reading.action] + 1800);
    return () => clearInterval(t);
  }, [reading.action]);

  // A tappable lock pill must stay reachable by VoiceOver/TalkBack, so the card is only grouped as one
  // element when it has no button inside.
  const lockButton = !unlocked && !!onLockedPress;
  return (
    <View
      style={styles.card}
      accessible={!lockButton}
      accessibilityLabel={lockButton ? undefined : `O jeito ${petName}: ${reading.title}. ${reading.line}`}
    >
      <View style={[styles.art, { backgroundColor: reading.tint }]}>
        <Mascot size={150} mood="happy" action={reading.action} actionKey={key} />
      </View>
      <View style={styles.body}>
        <Text style={styles.kicker}>O JEITO {petName.toUpperCase()}</Text>
        <Text style={styles.title}>{reading.title}</Text>
        <Text style={styles.line}>{reading.line}</Text>

        {unlocked ? (
          <Text style={styles.more}>{reading.more}</Text>
        ) : (
          <View style={styles.locked}>
            <View style={styles.ghostLine} />
            <View style={[styles.ghostLine, { width: '80%' }]} />
            <View style={[styles.ghostLine, { width: '55%' }]} />
            <Pressable
              style={[styles.lockPill, onLockedPress && styles.lockTap]}
              disabled={!onLockedPress}
              onPress={onLockedPress}
              accessibilityRole={onLockedPress ? 'button' : undefined}
              accessibilityLabel={lockLabel}
            >
              <Icon name="lock" size={16} color={colors.ink} strokeWidth={2.4} />
              <Text style={styles.lockText}>{lockLabel}</Text>
            </Pressable>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.lg, overflow: 'hidden' },
  art: { alignItems: 'center', paddingTop: 18, paddingBottom: 6 },
  body: { padding: 20, gap: 8 },
  kicker: { fontFamily: fonts.black, fontSize: 12, letterSpacing: 1, color: colors.primary },
  title: { fontFamily: fonts.display, fontSize: 28, color: colors.ink },
  line: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23, color: colors.ink },
  more: { fontFamily: fonts.body, fontSize: 15, lineHeight: 21, color: colors.muted },
  lockTap: { minHeight: 44 },
  locked: { gap: 8, paddingTop: 6 },
  ghostLine: { height: 12, borderRadius: 6, backgroundColor: '#ECE8F8', width: '100%' },
  lockPill: {
    position: 'absolute',
    alignSelf: 'center',
    top: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.yellow,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  lockText: { fontFamily: fonts.black, fontSize: 13, color: colors.ink },
});
