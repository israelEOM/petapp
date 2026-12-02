import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { NativeModules, PixelRatio, Platform, Pressable, StyleSheet, Text, TurboModuleRegistry, View, type LayoutChangeEvent } from 'react-native';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { CARD_H, CARD_W, ShareCard } from '@/components/ShareCard';
import { BADGES, countRun, levelInfo, streakDay } from '@/lib/gamification';
import { dateKey } from '@/lib/dates';
import { readingFor } from '@/lib/reading';
import { shareAvailable } from '@/lib/shareNative';
import { visibleScene } from '@/lib/scenes';
import { CARD_THEMES, THEME_ORDER, shareCardText, themeLocked, type CardTheme } from '@/lib/shareCard';
import { usePetStore } from '@/store/usePetStore';
import { useIsPlus } from '@/store/usePlus';
import { colors, fonts } from '@/theme';

type Capture = (ref: unknown, options: { format: 'jpg'; quality: number; result: 'tmpfile'; width: number; height: number }) => Promise<string>;
type Share = (uri: string, options: { mimeType: string }) => Promise<void>;

/** The native modules arrive with a new dev build; older builds still open the screen. */
function loadNative(): { capture: Capture; share: Share } | null {
  try {
    /* eslint-disable @typescript-eslint/no-require-imports */
    const shot = require('react-native-view-shot') as { captureRef: Capture };
    const sharing = require('expo-sharing') as { shareAsync: Share };
    /* eslint-enable @typescript-eslint/no-require-imports */
    const viewShotNative = NativeModules.RNViewShot ?? TurboModuleRegistry.get('RNViewShot');
    if (!shareAvailable({ viewShot: shot, sharing, viewShotNative })) return null;
    return { capture: shot.captureRef, share: sharing.shareAsync };
  } catch {
    return null;
  }
}

/** The web build can't save or share the card image. */
const isWeb = Platform.OS === 'web';

const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

/** Modal: /share or /share?badge=first_day */
export default function Share() {
  const { badge: badgeId } = useLocalSearchParams<{ badge?: string }>();
  const pet = usePetStore((s) => s.pet);
  const xp = usePetStore((s) => s.xp);
  const logs = usePetStore((s) => s.logs);
  const meals = usePetStore((s) => s.routine.meals);
  const walkMinutes = usePetStore((s) => s.routine.walkMinutes);
  const savedScene = usePetStore((s) => s.scene);
  const plus = useIsPlus();
  const cardRef = useRef<ComponentRef<typeof View>>(null);
  const [theme, setTheme] = useState<CardTheme>('roxo');
  const [notice, setNotice] = useState('');
  const [box, setBox] = useState({ w: 0, h: 0 });
  const onLayout = (e: LayoutChangeEvent) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });
  // Fit the 360x640 card in the measured area (never above 1); applied on the wrapper, not the captured node.
  const scale = box.w > 0 ? Math.min(1, box.w / CARD_W, box.h / CARD_H) : 0.8;

  if (!pet) return null;
  const level = levelInfo(xp);
  const streak = countRun(logs, dateKey(), (l) => streakDay(l, meals));
  const badge = BADGES.find((b) => b.id === badgeId);
  const text = shareCardText({
    pet,
    streak,
    levelName: level.name,
    archetypeTitle: readingFor({ ...pet, meals, walkMinutes }).title,
    badgeTitle: badge?.title,
  });

  const pick = (t: CardTheme) => {
    if (themeLocked(t, plus)) router.push({ pathname: '/plus', params: { reason: 'share' } });
    else setTheme(t);
  };

  const send = async () => {
    const native = loadNative();
    if (!native) return setNotice('Atualize o app para compartilhar');
    try {
      // view-shot multiplies width/height by the pixel ratio, so divide to get 1080x1920 (Stories) on every phone.
      const k = 3 / PixelRatio.get();
      const uri = await native.capture(cardRef.current, { format: 'jpg', quality: 0.9, result: 'tmpfile', width: CARD_W * k, height: CARD_H * k });
      await native.share(uri, { mimeType: 'image/jpeg' });
      setNotice('');
    } catch {
      setNotice('Não deu para compartilhar agora. Tente de novo.');
    }
  };

  return (
    <Screen background={colors.bg} contentStyle={styles.content}>
      <View style={styles.top}>
        <Text style={styles.title} accessibilityRole="header">
          Compartilhar
        </Text>
        <Pressable onPress={close} accessibilityRole="button" accessibilityLabel="Fechar" style={styles.close}>
          <Icon name="chevron-left" size={24} color={colors.ink} />
        </Pressable>
      </View>

      <View style={styles.preview} onLayout={onLayout}>
        <View style={[styles.scaled, { transform: [{ scale }] }]}>
          <View ref={cardRef} collapsable={false}>
            <ShareCard theme={theme} scene={visibleScene(savedScene, level.level, plus)} petName={pet.name} headline={text.headline} lines={text.lines} />
          </View>
        </View>
      </View>

      <View style={styles.themes} accessibilityRole="radiogroup">
        {THEME_ORDER.map((t) => {
          const locked = themeLocked(t, plus);
          const on = theme === t;
          return (
            <Pressable
              key={t}
              onPress={() => pick(t)}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`Cor ${CARD_THEMES[t].label}${locked ? ', exclusiva do Plus' : ''}`}
              style={styles.dotHit}
            >
              <View style={[styles.dot, { backgroundColor: CARD_THEMES[t].panel }, on && styles.dotOn]}>
                {locked && <Icon name="lock" size={14} color={t === 'sol' ? colors.ink : '#FFFFFF'} />}
              </View>
            </Pressable>
          );
        })}
      </View>

      {(isWeb || !!notice) && (
        <Text style={styles.notice} accessibilityLiveRegion="polite">
          {isWeb ? 'Compartilhe pelo app no celular' : notice}
        </Text>
      )}
      <Button label="Compartilhar" onPress={send} icon="share-up" disabled={isWeb} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { flex: 1, gap: 14, paddingBottom: 12 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontFamily: fonts.display, fontSize: 26, color: colors.ink },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  preview: { flex: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  scaled: { borderRadius: 24, overflow: 'hidden' },
  themes: { flexDirection: 'row', justifyContent: 'center', gap: 8 },
  dotHit: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.border },
  dotOn: { borderColor: colors.ink, borderWidth: 3 },
  notice: { fontFamily: fonts.bold, fontSize: 15, color: colors.warn, textAlign: 'center' },
});
