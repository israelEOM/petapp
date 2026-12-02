import {
  AccessibilityInfo,
  findNodeHandle,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useRef, type ComponentRef } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SCENE_IDS } from '@/lib/scenes';
import { haptic } from '@/lib/platform';
import { useScenePreferences } from '@/store/useScenePreferences';
import { colors, fonts, radius, sceneColors } from '@/theme';
import { Icon } from './Icon';
import { SCENE_ART, usePipocaScene } from './PipocaScene';

export function ScenePicker({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { night, refresh } = usePipocaScene();
  const scene = useScenePreferences((s) => s.scene);
  const autoNight = useScenePreferences((s) => s.autoNight);
  const setScene = useScenePreferences((s) => s.setScene);
  const setAutoNight = useScenePreferences((s) => s.setAutoNight);
  const insets = useSafeAreaInsets();
  const closeButton = useRef<ComponentRef<typeof Pressable>>(null);
  const palette = night ? sceneColors.night : sceneColors.day;

  function focusClose() {
    if (Platform.OS === 'web') {
      closeButton.current?.focus();
      return;
    }
    const target = findNodeHandle(closeButton.current);
    if (target != null) AccessibilityInfo.setAccessibilityFocus(target);
  }

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose} onShow={focusClose}>
      <View style={styles.overlay}>
        <Pressable accessible={false} tabIndex={-1} style={StyleSheet.absoluteFill} onPress={onClose} />
        <View accessibilityViewIsModal role="dialog" aria-labelledby="scene-picker-title" style={[styles.sheet, { backgroundColor: night ? '#27283B' : colors.card }]}>
          <ScrollView contentContainerStyle={[styles.sheetContent, { paddingBottom: Math.max(22, insets.bottom + 12) }]} keyboardShouldPersistTaps="handled">
            <View style={styles.header}>
              <Text nativeID="scene-picker-title" accessibilityRole="header" style={[styles.title, { color: palette.ink }]}>
                Fundos do Pipoca
              </Text>
              <Pressable ref={closeButton} accessibilityRole="button" accessibilityLabel="Fechar seleção de fundo" onPress={onClose} style={[styles.close, { backgroundColor: palette.selected }]}>
                <Icon name="close" size={19} color={palette.selectedInk} />
              </Pressable>
            </View>
            <View style={styles.options}>
              {SCENE_IDS.map((id) => {
                const option = SCENE_ART[id];
                const selected = scene === id;
                return (
                  <Pressable
                    key={id}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => { haptic.light(); setScene(id); }}
                    style={[styles.option, { borderColor: selected ? palette.progress : palette.border }]}
                  >
                    <Image aria-hidden source={(night ? option.night : option.day).image} style={styles.thumbnail} />
                    <View style={styles.optionLabel}>
                      <Text style={[styles.label, { color: palette.ink }]}>{option.label}</Text>
                      {selected && <Icon name="check" size={18} color={palette.progress} strokeWidth={2.5} />}
                    </View>
                  </Pressable>
                );
              })}
            </View>
            <View style={[styles.setting, { borderColor: palette.border }]}>
              <View style={[styles.moon, { backgroundColor: colors.purpleSoft }]}>
                <Icon name="moon" size={20} />
              </View>
              <View style={styles.copy}>
                <Text style={[styles.label, { color: palette.ink }]}>Noite automática</Text>
                <Text style={[styles.hint, { color: palette.muted }]}>Das 19h às 6h, no horário local</Text>
              </View>
              <Switch
                accessibilityLabel="Noite automática"
                accessibilityHint="Ativa a versão noturna das 19h às 6h, no horário local"
                value={autoNight}
                trackColor={{ false: colors.border, true: palette.progress }}
                onValueChange={(value) => { refresh(); setAutoNight(value); }}
              />
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', backgroundColor: '#17182770' },
  sheet: { width: '100%', maxWidth: 520, maxHeight: '85%', borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg },
  sheetContent: { padding: 18, gap: 12 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { flex: 1, fontFamily: fonts.display, fontSize: 25 },
  close: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  options: { flexDirection: 'row', gap: 10 },
  option: { flex: 1, minWidth: 0, gap: 5, borderWidth: 2, borderRadius: radius.sm, padding: 4 },
  thumbnail: { width: '100%', height: 84, borderRadius: 9 },
  optionLabel: { minHeight: 30, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 5, gap: 2 },
  setting: { borderTopWidth: 1, paddingTop: 12, minHeight: 49, flexDirection: 'row', alignItems: 'center', gap: 8 },
  moon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1 },
  label: { fontFamily: fonts.black, fontSize: 14 },
  hint: { fontFamily: fonts.body, fontSize: 12 },
});
