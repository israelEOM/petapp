import { Image, ImageBackground, StyleSheet, Text, View } from 'react-native';

import { SCENE_IMAGE } from '@/components/sceneImages';
import { CARD_THEMES, FOOTER, type CardTheme } from '@/lib/shareCard';
import type { SceneId } from '@/lib/scenes';
import { fonts } from '@/theme';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const IDLE = require('../../assets/pipoca/idle.png');

export const CARD_W = 360;
export const CARD_H = 640;

interface Props {
  theme: CardTheme;
  scene: SceneId;
  petName: string;
  headline: string;
  lines: string[];
}

/** The 9:16 Stories card. Captured at pixelRatio 3 (1080x1920). */
export function ShareCard({ theme, scene, petName, headline, lines }: Props) {
  const c = CARD_THEMES[theme];
  return (
    <View style={[styles.card, { backgroundColor: c.panel }]}>
      <ImageBackground source={SCENE_IMAGE[scene]} style={styles.scene}>
        <Image source={IDLE} style={styles.pipoca} resizeMode="contain" accessibilityIgnoresInvertColors />
      </ImageBackground>
      <View style={styles.panel}>
        {/* the headline already names the pet when there's no badge */}
        {!headline.includes(petName) && (
          <Text style={[styles.pet, { color: c.accent }]} numberOfLines={1}>
            {petName}
          </Text>
        )}
        <Text style={[styles.headline, { color: c.text }]} numberOfLines={2}>
          {headline}
        </Text>
        <View style={styles.lines}>
          {lines.map((l) => (
            <Text key={l} style={[styles.line, { color: c.text }]} numberOfLines={1}>
              {l}
            </Text>
          ))}
        </View>
        <View style={{ flex: 1 }} />
        <Text style={[styles.footer, { color: c.footer }]}>{FOOTER}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { width: CARD_W, height: CARD_H, overflow: 'hidden' },
  scene: { width: CARD_W, height: 380, alignItems: 'center', justifyContent: 'flex-end' },
  pipoca: { width: 280, height: 280, marginBottom: -24 },
  panel: { flex: 1, paddingHorizontal: 24, paddingTop: 32, paddingBottom: 20, gap: 4 },
  pet: { fontFamily: fonts.black, fontSize: 15, letterSpacing: 1 },
  headline: { fontFamily: fonts.display, fontSize: 32, lineHeight: 37 },
  lines: { marginTop: 6, gap: 2 },
  line: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 22 },
  footer: { fontFamily: fonts.bold, fontSize: 13, textAlign: 'center' },
});
