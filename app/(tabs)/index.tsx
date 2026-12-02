import { router, useFocusEffect } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { Icon, type IconName } from '@/components/Icon';
import { Mascot } from '@/components/Mascot';
import { usePipocaScene } from '@/components/PipocaScene';
import { PetAvatar } from '@/components/PetAvatar';
import { ProgressBar } from '@/components/ProgressBar';
import { ScenePicker } from '@/components/ScenePicker';
import { Screen } from '@/components/Screen';
import { dateKey, formatShort } from '@/lib/dates';
import { XP, completedTasks, countRun, emptyLog, isComplete } from '@/lib/gamification';
import { dueLabel, healthIcon, healthStatus, sortByDue } from '@/lib/health';
import { TASK_ACTION, type MascotAction, useMascot } from '@/lib/mascot';
import { de, petSubtitle } from '@/lib/pet';
import { confirmAction, haptic, nativeDriver } from '@/lib/platform';
import { useAccess } from '@/lib/useAccess';
import { describe, lastOf, recentMealByOther, timeOf, todays, whoName } from '@/lib/whoDid';
import { assigneeFor } from '@/lib/schedule';
import { firstName, useFamily } from '@/store/useFamily';
import { useSession } from '@/store/useSession';
import type { DayLog, TaskId } from '@/store/types';
import { usePetStore } from '@/store/usePetStore';
import { colors, fonts, radius, sceneColors, type SceneColors } from '@/theme';

const TASKS: { id: TaskId; label: string; icon: IconName; tint: string }[] = [
  { id: 'food', label: 'Comida', icon: 'bowl', tint: colors.orangeSoft },
  { id: 'water', label: 'Água', icon: 'drop', tint: colors.blueSoft },
  { id: 'walk', label: 'Passeio', icon: 'paw', tint: colors.greenSoft },
  { id: 'play', label: 'Brincar', icon: 'ball', tint: colors.purpleSoft },
];

const REACTIONS: Record<TaskId, string> = {
  food: 'Nham! Que delícia.',
  water: 'Glub glub, valeu!',
  walk: 'Passeio é vida!',
  play: 'De novo! De novo!',
};

function isTaskDone(id: TaskId, log: DayLog, meals: number) {
  return id === 'food' ? log.food >= meals : log[id];
}

export default function Today() {
  const pet = usePetStore((s) => s.pet);
  const meals = usePetStore((s) => s.routine.meals);
  const walkMinutes = usePetStore((s) => s.routine.walkMinutes);
  const logs = usePetStore((s) => s.logs);
  const health = usePetStore((s) => s.health);
  const tapTask = usePetStore((s) => s.tapTask);
  const remindersOn = usePetStore((s) => s.reminders.enabled);
  const activities = usePetStore((s) => s.activities);
  const members = useFamily((s) => s.members);
  const schedule = useFamily((s) => s.schedule);
  const removed = useFamily((s) => s.removed);
  const myId = useSession((s) => s.session?.user.id ?? null);
  const access = useAccess();

  const bubble = useMascot((s) => s.bubble);
  const reactMascot = useMascot((s) => s.react);
  const [bursts, setBursts] = useState<Record<TaskId, number>>({ food: 0, water: 0, walk: 0, play: 0 });

  const [pickerOpen, setPickerOpen] = useState(false);
  const { night, refresh } = usePipocaScene();
  const { height, fontScale } = useWindowDimensions();
  const palette = night ? sceneColors.night : sceneColors.day;
  const stageHeight = Math.min(268, Math.max(185, height * 0.36 - 63));
  useFocusEffect(refresh);

  if (!pet) return null;

  const today = dateKey();
  const log = { ...emptyLog(), ...logs[today] };
  const count = completedTasks(log, meals);
  const allDone = count === 4;
  const streak = countRun(logs, today, (l) => isComplete(l, meals));
  const next = sortByDue(health, today)[0];
  const todayList = access.shared ? todays(activities, today) : [];
  const weekday = new Date().getDay();
  const readOnly = !access.canLog;
  const sitterEnd = access.me?.role === 'sitter' && access.me.expiresAt ? formatShort(dateKey(new Date(access.me.expiresAt))) : null;

  const defaultBubble =
    night ? `Boa noite, ${pet.name}!` : count === 0 ? `Oi! Bora cuidar ${de(pet)} ${pet.name} hoje?` : allDone ? 'Dia perfeito! Até amanhã.' : 'Tá ficando bom, continua!';

  const react = (action: MascotAction, text: string) => reactMascot(action, { bubble: text });
  const anyOverdue = health.some((h) => healthStatus(h, today).kind === 'overdue');
  const idleMood = allDone && !night ? 'happy' : anyOverdue ? 'worried' : night ? 'sleepy' : 'neutral';

  const onTap = (id: TaskId, confirmedFeed = false) => {
    if (readOnly) {
      haptic.light();
      react('perk', access.me?.role === 'viewer' ? 'Você só acompanha. Quem registra é a família.' : 'Seu período de pet sitter terminou.');
      return;
    }
    // Someone else fed the pet a moment ago: ask before logging another meal.
    if (id === 'food' && !confirmedFeed) {
      const current = { ...emptyLog(), ...usePetStore.getState().logs[today] };
      const other = current.food < meals ? recentMealByOther(usePetStore.getState().activities, myId) : undefined;
      if (other) {
        haptic.warning();
        reactMascot('perk', { mood: 'worried', bubble: 'Opa, já comi agora há pouco!' });
        confirmAction(
          `${whoName(other, members, myId)} já deu comida às ${timeOf(other.createdAt)}`,
          `Registrar outra refeição ${de(pet)} ${pet.name}?`,
          'Registrar mesmo assim',
          () => onTap(id, true),
        );
        return;
      }
    }
    const before = { ...emptyLog(), ...usePetStore.getState().logs[today] };
    tapTask(id);
    const after = { ...emptyLog(), ...usePetStore.getState().logs[today] };

    const progressed = id === 'food' ? after.food > before.food : after[id] && !before[id];
    if (!progressed) {
      haptic.light();
      react('oops', 'Ops, desfeito. Sem problema!');
      return;
    }

    setBursts((b) => ({ ...b, [id]: b[id] + 1 }));
    if (isComplete(after, meals) && !isComplete(before, meals)) {
      haptic.success();
      react('celebrate', `Dia perfeito! +${XP.dayBonus} XP`);
    } else if (id === 'food' && after.food < meals) {
      haptic.tap();
      react('eat', `Nham! ${after.food} de ${meals} refeições.`);
    } else {
      haptic.tap();
      const toy = usePetStore.getState().facts.toy?.value;
      react(TASK_ACTION[id], id === 'play' && toy ? `${toy[0].toUpperCase()}${toy.slice(1)}! De novo!` : REACTIONS[id]);
    }
  };

  /** "Hoje é sua vez" / "Vez de Ana hoje" from the weekly schedule. */
  const turnOf = (id: TaskId): string | null => {
    if (!access.shared) return null;
    const userId = assigneeFor(schedule, weekday, id);
    if (!userId) return null;
    if (userId === myId) return 'Hoje é sua vez';
    const m = members.find((x) => x.userId === userId);
    return m ? `Vez de ${firstName(m.name)} hoje` : null;
  };

  const taskSub = (id: TaskId): string => {
    const last = access.shared ? lastOf(todayList, id) : undefined;
    const by = last ? `${whoName(last, members, myId)} · ${timeOf(last.createdAt)}` : null;
    const turn = turnOf(id);
    if (id === 'food') {
      if (by) return log.food >= meals ? `Feito · ${by}` : `${log.food}/${meals} · ${by}`;
      if (log.food >= meals) return meals === 1 ? 'Refeição feita' : 'Todas as refeições';
      if (turn) return turn;
      return `${log.food}/${meals} ${meals === 1 ? 'refeição' : 'refeições'}`;
    }
    if (log[id]) return by ?? 'Feito hoje';
    if (turn) return turn;
    if (id === 'water') return 'Toque para registrar';
    if (id === 'walk') return `Meta: ${walkMinutes} min`;
    return 'Mantenha a sequência!';
  };

  return (
    <Screen scroll edges={['top']} background="transparent" statusBar={night ? 'light' : 'dark'} contentStyle={styles.content}>
      <View style={[styles.header, fontScale >= 1.5 && styles.wrappingHeader]}>
        <PetAvatar name={pet.name} />
        <View style={styles.petDetails}>
          <Text style={[styles.petName, { color: palette.ink }]} accessibilityRole="header">
            {pet.name}
          </Text>
          <Text style={[styles.petSub, { color: palette.ink }]}>{petSubtitle(pet)}</Text>
        </View>
        <View style={styles.streak} accessibilityLabel={`Sequência de ${streak} ${streak === 1 ? 'dia' : 'dias'}`}>
          <Icon name="flame" size={18} color="#C2570C" strokeWidth={2.2} />
          <Text style={styles.streakText}>
            {streak} {streak === 1 ? 'dia' : 'dias'}
          </Text>
        </View>
        <Pressable
          onPress={() => { haptic.light(); setPickerOpen(true); }}
          accessibilityRole="button"
          accessibilityLabel="Trocar fundo do Pipoca"
          accessibilityState={{ expanded: pickerOpen }}
          style={({ pressed }) => [styles.headerButton, { backgroundColor: palette.icon }, pressed && styles.pressed]}
        >
          <Icon name="picture" size={20} />
        </Pressable>
        <Pressable
          onPress={() => router.push('/reminders')}
          accessibilityRole="button"
          accessibilityLabel={remindersOn ? 'Lembretes' : 'Lembretes, desativados'}
          hitSlop={4}
          style={({ pressed }) => [styles.headerButton, { backgroundColor: palette.icon }, pressed && styles.pressed]}
        >
          <Icon name="bell" size={20} color={remindersOn ? colors.primary : colors.muted} strokeWidth={2.2} />
        </Pressable>
      </View>

      <View style={[styles.stage, { minHeight: stageHeight }]}>
        <View style={styles.bubble} accessibilityLiveRegion="polite">
          <Text style={styles.bubbleText}>{bubble ?? defaultBubble}</Text>
        </View>
        <Pressable onPress={() => router.push('/pipoca')} accessibilityRole="button" accessibilityLabel="Ver o que o Pipoca sabe" hitSlop={4}>
          <Mascot size={150} follow mood={idleMood} />
        </Pressable>
      </View>
      <View style={[styles.bond, { backgroundColor: palette.surface }]}>
        <View style={styles.bondRow}>
          <Text style={[styles.bondLabel, { color: palette.ink }]}>Vínculo de hoje</Text>
          <Text style={[styles.bondLabel, { color: palette.ink }]}>{count}/4</Text>
        </View>
        <ProgressBar progress={count / 4} height={7} trackColor={palette.track} fillColor={palette.progress} accessibilityLabel={`Vínculo de hoje: ${count} de 4`} />
      </View>

      {removed ? (
        <Pressable
          onPress={() => router.push('/family')}
          accessibilityRole="button"
          style={({ pressed }) => [styles.notice, pressed && { opacity: 0.8 }]}
        >
          <Text style={styles.noticeTitle}>Você não faz mais parte desta família</Text>
          <Text style={styles.noticeText}>Os registros não sincronizam mais. Toque para ver o que fazer.</Text>
        </Pressable>
      ) : readOnly ? (
        <View style={styles.notice}>
          <Text style={styles.noticeTitle}>
            {access.me?.role === 'viewer' ? `Você acompanha ${de(pet)} ${pet.name}` : `Seu período de pet sitter terminou${sitterEnd ? ` em ${sitterEnd}` : ''}`}
          </Text>
          <Text style={styles.noticeText}>Você vê tudo o que a família registra, mas não registra. Para mudar, fale com quem convidou você.</Text>
        </View>
      ) : null}

      <Text accessibilityRole="header" style={[styles.section, { color: palette.ink }, night && styles.nightHeading]}>Cuidados de hoje</Text>
      <View style={styles.grid}>
        {TASKS.map((t) => (
          <TaskCard
            key={t.id}
            label={t.label}
            icon={t.icon}
            tint={t.tint}
            palette={palette}
            wide={fontScale >= 1.6}
            sub={taskSub(t.id)}
            done={isTaskDone(t.id, log, meals)}
            partial={t.id === 'food' && log.food > 0 && log.food < meals}
            burst={bursts[t.id]}
            onPress={() => onTap(t.id)}
          />
        ))}
      </View>

      {access.shared && (
        <View style={[styles.dayCard, { backgroundColor: palette.surface }]}>
          <Text style={[styles.dayTitle, { color: palette.ink }]}>Hoje na família</Text>
          {todayList.length === 0 ? (
            <Text style={[styles.dayEmpty, { color: palette.muted }]}>Ninguém registrou nada ainda hoje.</Text>
          ) : (
            todayList.slice(0, 8).map((a) => (
              <View key={a.id} style={styles.dayRow}>
                <Text style={[styles.dayText, { color: palette.ink }]} numberOfLines={1}>
                  {describe(a, whoName(a, members, myId), health)}
                </Text>
                <Text style={[styles.dayTime, { color: palette.muted }]}>{timeOf(a.createdAt)}</Text>
              </View>
            ))
          )}
        </View>
      )}

      {next && (
        <Pressable
          onPress={() => router.push('/(tabs)/health')}
          accessibilityRole="button"
          accessibilityHint="Abre a aba Saúde"
          style={({ pressed }) => [styles.nextCard, { backgroundColor: palette.surface }, pressed && { opacity: 0.8 }]}
        >
          <View style={styles.nextIcon}>
            <Icon name={healthIcon(next.item.id)} size={20} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.nextTitle, { color: palette.ink }]}>{next.item.name}</Text>
            <Text style={[styles.nextSub, { color: next.status.kind === 'overdue' ? palette.warning : palette.muted }, next.status.kind === 'overdue' && styles.nextSubWarn]}>{dueLabel(next.status)}</Text>
          </View>
          <Icon name="chevron-right" size={20} color={palette.muted} />
        </Pressable>
      )}
      <ScenePicker visible={pickerOpen} onClose={() => setPickerOpen(false)} />
    </Screen>
  );
}

interface TaskCardProps {
  label: string;
  icon: IconName;
  tint: string;
  palette: SceneColors;
  wide: boolean;
  sub: string;
  done: boolean;
  partial: boolean;
  /** increments on each positive tap to fire the "+XP" float */
  burst: number;
  onPress: () => void;
}

function TaskCard({ label, icon, tint, palette, wide, sub, done, partial, burst, onPress }: TaskCardProps) {
  const scale = useRef(new Animated.Value(1)).current;
  const float = useRef(new Animated.Value(1)).current;
  const check = useRef(new Animated.Value(done ? 1 : 0)).current;

  useEffect(() => {
    if (burst === 0) return;
    float.setValue(0);
    Animated.timing(float, { toValue: 1, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: nativeDriver }).start();
  }, [burst, float]);

  useEffect(() => {
    Animated.spring(check, { toValue: done ? 1 : 0, friction: 5, tension: 200, useNativeDriver: nativeDriver }).start();
  }, [done, check]);

  const springTo = (toValue: number) =>
    Animated.spring(scale, { toValue, friction: 5, tension: 300, useNativeDriver: nativeDriver }).start();

  return (
    <Animated.View style={[styles.taskWrap, wide && styles.taskFull, { transform: [{ scale }] }]}>
      <Pressable
        onPress={onPress}
        onPressIn={() => springTo(0.95)}
        onPressOut={() => springTo(1)}
        accessibilityRole="button"
        accessibilityLabel={`${label}. ${sub}`}
        accessibilityState={{ checked: done }}
        style={[
          styles.task,
          { backgroundColor: palette.surface, borderColor: done ? palette.progress : partial ? palette.partial : palette.border },
        ]}
      >
        <View style={styles.taskTop}>
          <View style={[styles.taskIcon, { backgroundColor: tint }]}>
            <Icon name={icon} size={19} />
          </View>
          <View style={[styles.taskState, { backgroundColor: done ? palette.selected : colors.locked }]}>
            {!done && <Icon name="plus" size={15} />}
            <Animated.View style={[styles.taskCheck, { opacity: check, transform: [{ scale: check }] }]}>
              <Icon name="check" size={16} color={palette.selectedInk} strokeWidth={3} />
            </Animated.View>
          </View>
        </View>
        <Text style={[styles.taskLabel, { color: palette.ink }]}>{label}</Text>
        <Text style={[styles.taskSub, { color: palette.muted }]}>{sub}</Text>
      </Pressable>

      <Animated.Text
        pointerEvents="none"
        aria-hidden
        style={[
          styles.xp,
          { color: palette.ink },
          {
            opacity: float.interpolate({ inputRange: [0, 0.15, 0.7, 1], outputRange: [0, 1, 1, 0] }),
            transform: [{ translateY: float.interpolate({ inputRange: [0, 1], outputRange: [0, -36] }) }],
          },
        ]}
      >
        +{XP.task} XP
      </Animated.Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8, gap: 9 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  wrappingHeader: { flexWrap: 'wrap' },
  petDetails: { flex: 1, minWidth: 60 },
  pressed: { opacity: 0.65 },
  petName: { fontFamily: fonts.display, fontSize: 22, color: colors.ink },
  petSub: { fontFamily: fonts.body, fontSize: 13, color: colors.muted },
  streak: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: colors.yellowSoft,
    paddingHorizontal: 7,
    paddingVertical: 8,
    borderRadius: 999,
    minHeight: 36,
  },
  headerButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  streakText: { fontFamily: fonts.black, fontSize: 14, color: colors.ink },
  stage: { alignItems: 'center', justifyContent: 'space-between', gap: 7, paddingTop: 15, paddingBottom: 6 },
  bubble: {
    // above Pipoca, whose jumps can rise past the top of his box
    zIndex: 2,
    elevation: 3,
    alignSelf: 'center',
    maxWidth: '92%',
    backgroundColor: colors.card,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    borderBottomRightRadius: 18,
    borderBottomLeftRadius: 18,
  },
  bubbleText: { fontFamily: fonts.bold, fontSize: 14, color: colors.ink, textAlign: 'center' },
  bond: { alignSelf: 'stretch', gap: 5, borderRadius: radius.sm, paddingHorizontal: 12, paddingVertical: 8 },
  section: { fontFamily: fonts.display, fontSize: 19 },
  nightHeading: { alignSelf: 'flex-start', backgroundColor: '#27283BF5', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 9 },
  bondRow: { flexDirection: 'row', justifyContent: 'space-between' },
  bondLabel: { fontFamily: fonts.bold, fontSize: 13, color: colors.ink },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  notice: { backgroundColor: colors.yellowSoft, borderRadius: radius.md, padding: 14, gap: 4 },
  noticeTitle: { fontFamily: fonts.black, fontSize: 15, color: colors.ink },
  noticeText: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: colors.ink },
  dayCard: { backgroundColor: colors.card, borderRadius: radius.md + 4, padding: 16, gap: 10 },
  dayTitle: { fontFamily: fonts.black, fontSize: 16, color: colors.ink },
  dayEmpty: { fontFamily: fonts.body, fontSize: 14, color: colors.muted },
  dayRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  dayText: { flex: 1, fontFamily: fonts.bold, fontSize: 14, color: colors.ink },
  dayTime: { fontFamily: fonts.body, fontSize: 13, color: colors.muted },
  taskWrap: { width: '47%', flexGrow: 1 },
  taskFull: { width: '100%' },
  task: { borderRadius: 16, borderWidth: 1, padding: 9, gap: 2, minHeight: 80 },
  taskTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  taskIcon: { width: 29, height: 29, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  taskState: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  taskCheck: { position: 'absolute' },
  taskLabel: { fontFamily: fonts.display, fontSize: 18, color: colors.ink },
  taskSub: { fontFamily: fonts.body, fontSize: 12, color: colors.subtle },
  xp: {
    position: 'absolute',
    top: 10,
    alignSelf: 'center',
    fontFamily: fonts.black,
    fontSize: 15,
    color: colors.primaryDark,
  },
  nextCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    paddingHorizontal: 16,
    paddingVertical: 14,
    minHeight: 64,
  },
  nextIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: colors.orangeSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextTitle: { fontFamily: fonts.black, fontSize: 14, color: colors.ink },
  nextSub: { fontFamily: fonts.body, fontSize: 12, color: colors.muted },
  nextSubWarn: { fontFamily: fonts.bold },
});
