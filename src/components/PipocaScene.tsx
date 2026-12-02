import { createContext, useContext, type ReactNode } from 'react';
import { Image, StyleSheet, View, type ImageSourcePropType, type ImageStyle } from 'react-native';

import type { SceneId } from '@/lib/scenes';
import { radius } from '@/theme';

interface SceneArt {
  image: ImageSourcePropType;
  height: ImageStyle['height'];
  color: string;
}

export const SCENE_ART: Record<SceneId, { label: string; day: SceneArt; night: SceneArt }> = {
  varanda: {
    label: 'Varanda',
    day: { image: require('../../assets/scenes/varanda-dia.jpg'), height: '130%', color: '#edc284' },
    night: { image: require('../../assets/scenes/varanda-noite.jpg'), height: '114%', color: '#24263b' },
  },
  jardim: {
    label: 'Jardim',
    day: { image: require('../../assets/scenes/jardim-dia.jpg'), height: '112%', color: '#bfc692' },
    night: { image: require('../../assets/scenes/jardim-noite.jpg'), height: '126%', color: '#25283c' },
  },
};

export const SceneNightContext = createContext({ night: false, refresh: () => {} });
export const usePipocaScene = () => useContext(SceneNightContext);

export function PipocaSceneBackground({ scene, night }: { scene: SceneId; night: boolean }) {
  const art = night ? SCENE_ART[scene].night : SCENE_ART[scene].day;
  return (
    <View pointerEvents="none" aria-hidden style={[StyleSheet.absoluteFill, styles.scene, { backgroundColor: art.color }]}>
      <Image source={art.image} resizeMode="stretch" fadeDuration={0} style={[styles.art, { height: art.height }]} />
    </View>
  );
}

export function SceneVignette({ scene = 'varanda', height = 180, children }: { scene?: SceneId; height?: number; children: ReactNode }) {
  const art = SCENE_ART[scene].day;
  return (
    <View style={[styles.vignette, { minHeight: height, backgroundColor: art.color }]}>
      <Image source={art.image} resizeMode="cover" aria-hidden pointerEvents="none" style={styles.vignetteArt} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  scene: { overflow: 'hidden' },
  art: { position: 'absolute', bottom: 0, width: '100%' },
  vignette: { alignSelf: 'stretch', overflow: 'hidden', borderRadius: radius.lg, justifyContent: 'flex-end', alignItems: 'center', paddingTop: 8, paddingBottom: 4 },
  vignetteArt: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
});
