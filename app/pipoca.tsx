import { router } from "expo-router";
import { useMemo, useState } from "react";
import {
  ImageBackground,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { Icon } from "@/components/Icon";
import { Mascot } from "@/components/Mascot";
import { SCENE_IMAGE } from "@/components/sceneImages";
import { Screen } from "@/components/Screen";
import { dateKey } from "@/lib/dates";
import { levelInfo } from "@/lib/gamification";
import { type MascotAction } from "@/lib/mascot";
import { findPatterns } from "@/lib/patterns";
import { de } from "@/lib/pet";
import {
  SCENES,
  sceneUnlocked,
  visibleScene,
  type SceneId,
} from "@/lib/scenes";
import { haptic } from "@/lib/platform";
import { useAccess } from "@/lib/useAccess";
import type { FactId } from "@/store/types";
import { usePetStore } from "@/store/usePetStore";
import { useIsPlus } from "@/store/usePlus";
import { colors, fonts, radius } from "@/theme";

const FACTS: { id: FactId; label: string; placeholder: string }[] = [
  { id: "toy", label: "Brinquedo favorito", placeholder: "Ex.: bolinha azul" },
  {
    id: "food",
    label: "Ração e petiscos",
    placeholder: "Ex.: ração de frango, ama cenoura",
  },
  {
    id: "allergies",
    label: "Alergias e cuidados",
    placeholder: "Ex.: não pode comer frango",
  },
  {
    id: "vet",
    label: "Veterinário",
    placeholder: "Ex.: Dra. Paula, Clínica Patas",
  },
  { id: "fears", label: "Tem medo de", placeholder: "Ex.: fogos e trovão" },
  { id: "loves", label: "Ama", placeholder: "Ex.: carinho na barriga" },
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
  const plus = useIsPlus();
  const xp = usePetStore((s) => s.xp);
  const savedScene = usePetStore((s) => s.scene);
  const setScene = usePetStore((s) => s.setScene);
  const level = levelInfo(xp).level;
  const current = visibleScene(savedScene, level, plus);
  const [cheer, setCheer] = useState(0);
  const [act, setAct] = useState<MascotAction>("perk");
  const play = (a: MascotAction) => {
    setAct(a);
    setCheer((c) => c + 1);
  };
  const [hintLevel, setHintLevel] = useState<number | null>(null);
  const sceneHint =
    hintLevel !== null && level < hintLevel
      ? `Chega no nível ${hintLevel}!`
      : null;

  const pickScene = (id: SceneId) => {
    const info = SCENES.find((x) => x.id === id);
    if (!info) return;
    if (sceneUnlocked(id, level, plus)) {
      setScene(id);
      setHintLevel(null);
      haptic.light();
      play("hop");
    } else if (info.unlock === "plus") {
      setHintLevel(null);
      router.push("/plus?reason=scene");
    } else {
      setHintLevel(info.unlock.level);
      play("perk");
    }
  };
  const [draft, setDraft] = useState<Partial<Record<FactId, string>>>({});
  const [synced, setSynced] = useState<string[]>([]);

  const patterns = useMemo(
    () =>
      pet
        ? findPatterns(
            activities,
            pet,
            meals,
            reminders.mealTimes,
            dateKey(),
            hidden,
          )
        : [],
    [activities, pet, meals, reminders.mealTimes, hidden],
  );

  if (!pet) return null;

  const save = (id: FactId) => {
    const value = draft[id];
    if (value === undefined || value.trim() === (facts[id]?.value ?? ""))
      return;
    setFact(id, value);
    setDraft((d) => ({ ...d, [id]: undefined }));
    haptic.success();
    play("perk");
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
        <Mascot size={96} mood="happy" action={act} actionKey={cheer} />
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={styles.title} accessibilityRole="header">
            O que eu sei {de(pet)} {pet.name}
          </Text>
          <Text style={styles.subtitle}>
            Se algo estiver errado, corrija aqui. Fica certo para toda a
            família.
          </Text>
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
                        if (p.mealTimes)
                          setReminders({ mealTimes: p.mealTimes });
                        setSynced((l) => [...l, p.id]);
                        haptic.success();
                      }}
                      accessibilityRole="button"
                      accessibilityState={{ disabled: synced.includes(p.id) }}
                      style={({ pressed }) => [
                        styles.action,
                        styles.actionPrimary,
                        pressed && { opacity: 0.7 },
                      ]}
                    >
                      <Text style={styles.actionPrimaryText}>
                        {synced.includes(p.id)
                          ? "Lembretes atualizados"
                          : "Me lembrar nesses horários"}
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
                      style={({ pressed }) => [
                        styles.action,
                        pressed && { opacity: 0.7 },
                      ]}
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
          <View
            key={f.id}
            style={[styles.row, i < FACTS.length - 1 && styles.rowBorder]}
          >
            <Text style={styles.label}>{f.label}</Text>
            <TextInput
              value={draft[f.id] ?? facts[f.id]?.value ?? ""}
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

      <View style={{ gap: 10 }}>
        <Text style={styles.section} accessibilityRole="header">
          A casinha do Pipoca
        </Text>
        <View style={styles.sceneGrid}>
          {SCENES.map((sc) => {
            const open = sceneUnlocked(sc.id, level, plus);
            const lock =
              sc.unlock === "plus" ? "Plus" : `Nível ${sc.unlock.level}`;
            return (
              <Pressable
                key={sc.id}
                onPress={() => pickScene(sc.id)}
                accessibilityRole="button"
                accessibilityLabel={
                  open ? sc.name : `${sc.name}, bloqueado, ${lock}`
                }
                accessibilityState={{ selected: current === sc.id }}
                style={({ pressed }) => [
                  styles.sceneCell,
                  pressed && { opacity: 0.7 },
                ]}
              >
                <ImageBackground
                  source={SCENE_IMAGE[sc.id]}
                  style={[
                    styles.sceneThumb,
                    current === sc.id && styles.sceneThumbOn,
                  ]}
                  imageStyle={{ borderRadius: 18 }}
                >
                  {!open && (
                    <View style={styles.sceneLock}>
                      <Text style={styles.sceneLockText}>{lock}</Text>
                    </View>
                  )}
                </ImageBackground>
                <Text style={styles.sceneName}>{sc.name}</Text>
              </Pressable>
            );
          })}
        </View>
        {sceneHint && <Text style={styles.note}>{sceneHint}</Text>}
      </View>

      {!canLog && (
        <Text style={styles.note}>
          Você acompanha este pet, então só pode ler.
        </Text>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: "row" },
  back: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.card,
    alignItems: "center",
    justifyContent: "center",
  },
  head: { flexDirection: "row", alignItems: "center", gap: 12 },
  title: { fontFamily: fonts.display, fontSize: 24, color: colors.ink },
  subtitle: {
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 20,
    color: colors.muted,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg - 4,
    paddingHorizontal: 16,
  },
  row: { paddingVertical: 12, gap: 4 },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: "#EEEAF8" },
  label: { fontFamily: fonts.black, fontSize: 13, color: colors.primary },
  input: {
    fontFamily: fonts.bold,
    fontSize: 16,
    color: colors.ink,
    minHeight: 44,
    paddingVertical: 8,
  },
  section: { fontFamily: fonts.display, fontSize: 18, color: colors.ink },
  pattern: {
    backgroundColor: colors.card,
    borderRadius: radius.lg - 4,
    padding: 16,
    gap: 10,
  },
  patternText: {
    fontFamily: fonts.bold,
    fontSize: 16,
    lineHeight: 22,
    color: colors.ink,
  },
  patternActions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  action: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#EEEAF8",
  },
  actionPrimary: { backgroundColor: colors.primary },
  actionText: { fontFamily: fonts.black, fontSize: 14, color: colors.primary },
  actionPrimaryText: {
    fontFamily: fonts.black,
    fontSize: 14,
    color: "#FFFFFF",
  },
  sceneGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  sceneCell: { width: "47.5%", gap: 6 },
  sceneThumb: {
    height: 110,
    borderRadius: 18,
    overflow: "hidden",
    justifyContent: "flex-end",
    borderWidth: 3,
    borderColor: "transparent",
  },
  sceneThumbOn: { borderColor: colors.primary },
  sceneLock: {
    backgroundColor: "rgba(31,27,58,0.85)",
    paddingVertical: 6,
    alignItems: "center",
  },
  sceneLockText: { fontFamily: fonts.black, fontSize: 13, color: "#FFFFFF" },
  sceneName: { fontFamily: fonts.bold, fontSize: 14, color: colors.ink },
  note: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.muted,
    textAlign: "center",
  },
});
