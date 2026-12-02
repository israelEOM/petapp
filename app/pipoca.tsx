import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Mascot } from '@/components/Mascot';
import { Screen } from '@/components/Screen';
import { dateKey } from '@/lib/dates';
import { reactMascot } from '@/lib/mascot';
import { findPatterns } from '@/lib/patterns';
import { de } from '@/lib/pet';
import { haptic } from '@/lib/platform';
import { useAccess } from '@/lib/useAccess';
import type { FactId } from '@/store/types';
import { usePetStore } from '@/store/usePetStore';
import { colors, fonts, radius } from '@/theme';

const FACTS: { id: FactId; label: string; placeholder: string }[] = [
  { id: 'toy', label: 'Brinquedo favorito', placeholder: 'Ex.: bolinha azul' },
  { id: 'food', label: 'Ração e petiscos', placeholder: 'Ex.: ração de frango, ama cenoura' },
  { id: 'allergies', label: 'Alergias e cuidados', placeholder: 'Ex.: não pode comer frango' },
  { id: 'vet', label: 'Veterinário', placeholder: 'Ex.: Dra. Paula, Clínica Patas' },
  { id: 'fears', label: 'Tem medo de', placeholder: 'Ex.: fogos e trovão' },
  { id: 'loves', label: 'Ama', placeholder: 'Ex.: carinho na barriga' },
];

/**
 * "O que o Pipoca sabe": facts about the pet the whole family can read and fix. If something is
 * wrong, editing it fixes it for everyone, and it stays fixed.
 */
export default function PipocaMemory() {
  const pet = usePetStore((s) => s.pet);
  const facts = usePetStore((s) => s.facts);
  const setFact = usePetStore((s) => s.setFact);
  const activities = usePetStore((s) => s.activities);
  const meals = usePetStore((s) => s.routine.meals);
  const reminders = usePetStore((s) => s.reminders);
  const hidden = usePetStore((s) => s.hiddenPatterns);
  const hidePattern = usePetStore((s) => s.hidePattern);
  const setReminders = usePetStore((s) => s.setReminders);
  const { canLog } = useAccess();
  const [draft, setDraft] = useState<Partial<Record<FactId, string>>>({});
  const [cheer, setCheer] = useState(0);
  const [synced, setSynced] = useState<string[]>([]);

  const patterns = useMemo(
    () => (pet ? findPatterns(activities, pet, meals, reminders.mealTimes, dateKey(), hidden) : []),
    [activities, pet, meals, reminders.mealTimes, hidden],
  );

  if (!pet) return null;

  const save = (id: FactId) => {
    const value = draft[id];
    if (value === undefined || value.trim() === (facts[id]?.value ?? '')) return;
    setFact(id, value);
    setDraft((d) => ({ ...d, [id]: undefined }));
    haptic.success();
    setCheer((c) => c + 1);
    reactMascot('perk', { bubble: value.trim() ? 'Anotado! Não esqueço mais.' : 'Tudo bem, apaguei.' });
  };

  return (
    <Screen scroll>
      <View style={styles.top}>
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Voltar"
          hitSlop={4}
          style={({ pressed }) => [styles.back, pressed && { opacity: 0.6 }]}
        >
          <Icon name="chevron-left" size={22} />
        </Pressable>
      </View>

      <View style={styles.head}>
        <Mascot size={96} mood="happy" action="perk" actionKey={cheer} />
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={styles.title} accessibilityRole="header">
            O que eu sei {de(pet)} {pet.name}
          </Text>
          <Text style={styles.subtitle}>Se algo estiver errado, corrija aqui. Fica certo para toda a família.</Text>
        </View>
      </View>

      {patterns.length > 0 && (
        <View style={{ gap: 10 }}>
          <Text style={styles.section} accessibilityRole="header">
            O que eu percebi
          </Text>
          {patterns.map((p) => {
            return (
              <View key={p.id} style={styles.pattern}>
                <Text style={styles.patternText}>{p.text}</Text>
                <View style={styles.patternActions}>
                  {canLog && (p.mealTimes || synced.includes(p.id)) && (
                    <Pressable
                      disabled={synced.includes(p.id)}
                      onPress={() => {
                        if (p.mealTimes) setReminders({ mealTimes: p.mealTimes });
                        setSynced((l) => [...l, p.id]);
                        haptic.success();
                      }}
                      accessibilityRole="button"
                      accessibilityState={{ disabled: synced.includes(p.id) }}
                      style={({ pressed }) => [styles.action, styles.actionPrimary, pressed && { opacity: 0.7 }]}
                    >
                      <Text style={styles.actionPrimaryText}>
                        {synced.includes(p.id) ? 'Lembretes atualizados' : 'Me lembrar nesses horários'}
                      </Text>
                    </Pressable>
                  )}
                  {canLog && (
                    <Pressable
                      onPress={() => {
                        hidePattern(p.id);
                        haptic.light();
                      }}
                      accessibilityRole="button"
                      style={({ pressed }) => [styles.action, pressed && { opacity: 0.7 }]}
                    >
                      <Text style={styles.actionText}>Não é bem assim</Text>
                    </Pressable>
                  )}
                </View>
              </View>
            );
          })}
        </View>
      )}

      <View style={styles.card}>
        {FACTS.map((f, i) => (
          <View key={f.id} style={[styles.row, i < FACTS.length - 1 && styles.rowBorder]}>
            <Text style={styles.label}>{f.label}</Text>
            <TextInput
              value={draft[f.id] ?? facts[f.id]?.value ?? ''}
              onChangeText={(v) => setDraft((d) => ({ ...d, [f.id]: v }))}
              onEndEditing={() => save(f.id)}
              onSubmitEditing={() => save(f.id)}
              placeholder={f.placeholder}
              placeholderTextColor={colors.muted}
              editable={canLog}
              maxLength={200}
              returnKeyType="done"
              accessibilityLabel={f.label}
              style={styles.input}
            />
          </View>
        ))}
      </View>

      {!canLog && <Text style={styles.note}>Você acompanha este pet, então só pode ler.</Text>}
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row' },
  back: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { fontFamily: fonts.display, fontSize: 24, color: colors.ink },
  subtitle: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: colors.muted },
  card: { backgroundColor: colors.card, borderRadius: radius.lg - 4, paddingHorizontal: 16 },
  row: { paddingVertical: 12, gap: 4 },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: '#EEEAF8' },
  label: { fontFamily: fonts.black, fontSize: 13, color: colors.primary },
  input: { fontFamily: fonts.bold, fontSize: 16, color: colors.ink, minHeight: 44, paddingVertical: 8 },
  section: { fontFamily: fonts.display, fontSize: 18, color: colors.ink },
  pattern: { backgroundColor: colors.card, borderRadius: radius.lg - 4, padding: 16, gap: 10 },
  patternText: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 22, color: colors.ink },
  patternActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  action: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EEEAF8',
  },
  actionPrimary: { backgroundColor: colors.primary },
  actionText: { fontFamily: fonts.black, fontSize: 14, color: colors.primary },
  actionPrimaryText: { fontFamily: fonts.black, fontSize: 14, color: '#FFFFFF' },
  note: { fontFamily: fonts.body, fontSize: 13, color: colors.muted, textAlign: 'center' },
});
