import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { ProgressBar } from '@/components/ProgressBar';
import { Screen } from '@/components/Screen';
import { addDays, dateKey } from '@/lib/dates';
import { reactMascot } from '@/lib/mascot';
import { Mascot } from '@/components/Mascot';
import { ReadingCard } from '@/components/ReadingCard';
import { READING_UNLOCK_LEVEL, readingFor } from '@/lib/reading';
import { BADGES, bestStreak, countRun, isComplete, levelInfo, streakDay } from '@/lib/gamification';
import { SHIELD_CAP, shieldStock } from '@/lib/shields';
import { signOut } from '@/lib/auth';
import { de } from '@/lib/pet';
import { confirmDestructive } from '@/lib/platform';
import { useAccess } from '@/lib/useAccess';
import { firstName, useFamily } from '@/store/useFamily';
import { useOnboardingDraft } from '@/store/useOnboardingDraft';
import { usePetStore } from '@/store/usePetStore';
import { useIsPlus, usePlus } from '@/store/usePlus';
import { accountsEnabled, useSession } from '@/store/useSession';
import { colors, fonts, radius } from '@/theme';

const WEEKDAY = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const BADGE_TINTS = [colors.purpleSoft, colors.greenSoft, colors.blueSoft, colors.orangeSoft, colors.yellowSoft];

const fmt = (n: number) => n.toLocaleString('pt-BR');

export default function Achievements() {
  const xp = usePetStore((s) => s.xp);
  const logs = usePetStore((s) => s.logs);
  const meals = usePetStore((s) => s.routine.meals);
  const walkMinutes = usePetStore((s) => s.routine.walkMinutes);
  const pet = usePetStore((s) => s.pet);
  const unlocked = usePetStore((s) => s.badges);
  const resetAll = usePetStore((s) => s.resetAll);
  const resetDraft = useOnboardingDraft((s) => s.reset);
  const devPlus = usePlus((s) => s.devPlus);
  const setDevPlus = usePlus((s) => s.setDevPlus);
  const isPlus = useIsPlus();

  const today = dateKey();
  const level = levelInfo(xp);
  const streak = countRun(logs, today, (l) => streakDay(l, meals));
  const shields = shieldStock(logs, meals, today, isPlus);
  const shieldCap = isPlus ? SHIELD_CAP.plus : SHIELD_CAP.free;
  const record = Math.max(streak, bestStreak(logs, meals));
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));

  const wipe = () =>
    confirmDestructive('Apagar dados?', 'Isso apaga o pet, a rotina e todo o progresso deste aparelho.', 'Apagar', () => {
      resetAll();
      resetDraft();
      router.replace('/onboarding');
    });

  return (
    <Screen scroll edges={['top']}>
      <Text style={styles.title} accessibilityRole="header">
        Conquistas
      </Text>

      <View style={styles.levelCard}>
        <View style={styles.levelRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.levelKicker}>Nível {level.level}</Text>
            <Text style={styles.levelName} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
              {level.name}
            </Text>
            <Text style={styles.levelXp}>
              {fmt(level.into)} / {fmt(level.needed)} XP
            </Text>
          </View>
          <Pressable onPress={() => reactMascot('hop')} accessibilityRole="button" accessibilityLabel="Pipoca" hitSlop={4}>
            <Mascot size={84} follow mood="happy" shadow={false} />
          </Pressable>
        </View>
        <ProgressBar
          progress={level.into / level.needed}
          trackColor="#4330A8"
          fillColor={colors.yellow}
          accessibilityLabel={`${level.into} de ${level.needed} XP para o próximo nível`}
        />
        <View style={styles.levelFooter}>
          <Text style={styles.levelTotal}>{fmt(xp)} XP no total</Text>
          <Pressable
            onPress={() => router.push('/share')}
            accessibilityRole="button"
            accessibilityLabel="Compartilhar card"
            style={({ pressed }) => [styles.shareBtn, pressed && { opacity: 0.8 }]}
          >
            <Icon name="share-up" size={18} color={colors.primary} />
            <Text style={styles.shareText}>Compartilhar</Text>
          </Pressable>
        </View>
      </View>

      {pet && (
        <ReadingCard
          reading={readingFor({ ...pet, meals, walkMinutes })}
          petName={`${de(pet)} ${pet.name}`}
          unlocked={isPlus || level.level >= READING_UNLOCK_LEVEL}
          lockLabel={`Desbloqueia no nível ${READING_UNLOCK_LEVEL} ou com o Plus`}
          onLockedPress={() => router.push({ pathname: '/plus', params: { reason: 'reading' } })}
        />
      )}

      <View style={styles.card}>
        <View style={styles.streakHead}>
          <Text style={styles.cardTitle}>
            Sequência: {streak} {streak === 1 ? 'dia' : 'dias'}
          </Text>
          <Text style={styles.record}>Recorde: {record}</Text>
        </View>
        <View style={styles.week}>
          {week.map((day) => {
            const complete = isComplete(logs[day], meals);
            const shielded = !complete && !!logs[day]?.shield;
            const isToday = day === today;
            const weekday = WEEKDAY[new Date(`${day}T12:00:00`).getDay()];
            return (
              <View
                key={day}
                style={styles.day}
                accessible
                accessibilityLabel={`${isToday ? 'Hoje' : day}: ${complete ? 'dia completo' : shielded ? 'salvo por um escudo' : 'incompleto'}`}
              >
                <View style={[styles.dot, complete && styles.dotOn, shielded && styles.dotShield, isToday && styles.dotToday]}>
                  {complete && <Icon name="check" size={16} color={colors.ink} strokeWidth={3} />}
                  {shielded && <Icon name="shield" size={16} color={colors.primary} strokeWidth={2.6} />}
                </View>
                <Text style={[styles.dayLabel, isToday && { color: colors.ink }]}>{weekday}</Text>
              </View>
            );
          })}
        </View>
      </View>

      <View style={[styles.card, styles.shieldCard]}>
        <View style={styles.shieldIcon} aria-hidden>
          <Icon name="shield" size={24} color={colors.primary} strokeWidth={2.4} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.shieldTitle}>
            Escudos: {shields} de {shieldCap}
          </Text>
          <Text style={styles.shieldHint}>Um escudo salva a sequência quando um dia fica para trás.</Text>
          {!isPlus && (
            <Pressable
              onPress={() => router.push({ pathname: '/plus', params: { reason: 'shield' } })}
              accessibilityRole="link"
              hitSlop={8}
              style={styles.shieldLink}
            >
              <Text style={styles.shieldLinkText}>Ganhe mais com o Pipoca Plus</Text>
            </Pressable>
          )}
        </View>
      </View>

      <Text style={styles.section} accessibilityRole="header">
        Medalhas
      </Text>
      <View style={styles.badges}>
        {BADGES.map((b, i) => {
          const on = unlocked.includes(b.id);
          return (
            <View
              key={b.id}
              style={[styles.badge, !on && styles.badgeLocked]}
              accessible
              accessibilityLabel={`${b.title}. ${on ? b.description : 'Bloqueada'}`}
            >
              <View style={[styles.badgeIcon, { backgroundColor: on ? BADGE_TINTS[i % BADGE_TINTS.length] : '#E0DDEA' }]}>
                <Icon name={on ? b.icon : 'lock'} size={on ? 30 : 26} color={on ? colors.primary : colors.muted} />
              </View>
              <Text style={[styles.badgeTitle, !on && { color: colors.muted }]}>{b.title}</Text>
            </View>
          );
        })}
      </View>

      {accountsEnabled && <FamilyCard />}
      {accountsEnabled && <AccountCard />}

      {__DEV__ && (
        <View style={styles.dev}>
          <Text style={styles.devLabel}>Desenvolvimento</Text>
          <Button label="Apagar dados" variant="secondary" onPress={wipe} />
          <View style={styles.devRow}>
            <Text style={styles.devRowLabel}>Plus (teste)</Text>
            <Switch value={devPlus} onValueChange={setDevPlus} accessibilityLabel="Plus (teste)" />
          </View>
        </View>
      )}
    </Screen>
  );
}

function FamilyCard() {
  const members = useFamily((s) => s.members);
  const access = useAccess();
  const pet = usePetStore((s) => s.pet);
  const others = access.me ? members.filter((m) => m.userId !== access.me?.userId) : [];
  const hint = !access.me
    ? `Convide quem também cuida ${pet ? `${de(pet)} ${pet.name}` : 'do seu pet'}`
    : others.length === 0
      ? 'Só você por enquanto. Convide alguém!'
      : others.length === 1
        ? `Você e ${firstName(others[0].name)}`
        : `Você e mais ${others.length} pessoas`;
  return (
    <Pressable
      onPress={() => router.push('/family')}
      accessibilityRole="button"
      accessibilityLabel={`Família. ${hint}`}
      style={({ pressed }) => [styles.card, styles.accountRow, pressed && { opacity: 0.8 }]}
    >
      <View style={styles.accountIcon}>
        <Icon name="users" size={22} color={colors.primary} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.accountName}>Família</Text>
        <Text style={styles.accountHint}>{hint}</Text>
      </View>
      <Icon name="chevron-right" size={20} color={colors.muted} />
    </Pressable>
  );
}

function AccountCard() {
  const session = useSession((s) => s.session);
  const profile = useSession((s) => s.profile);
  const link = useSession((s) => s.link);
  const switchToCloudPet = useSession((s) => s.switchToCloudPet);
  const localName = usePetStore((s) => s.pet?.name ?? '');
  const [switching, setSwitching] = useState(false);
  const [switchFailed, setSwitchFailed] = useState(false);

  if (!session) {
    return (
      <View style={styles.card}>
        <View style={styles.accountRow}>
          <View style={styles.accountIcon}>
            <Icon name="shield" size={22} color={colors.primary} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.accountName}>Salve seu progresso</Text>
            <Text style={styles.accountHint}>Crie uma conta para não perder nada e cuidar junto com a família.</Text>
          </View>
        </View>
        <Button label="Criar conta ou entrar" onPress={() => router.push('/account/sign-in')} />
      </View>
    );
  }

  const name = profile?.displayName ?? session.user.email ?? 'Sua conta';
  const leave = () =>
    confirmDestructive('Sair da conta?', 'O progresso continua salvo neste celular.', 'Sair', () => {
      signOut().catch(() => {});
    });

  const status =
    link.status === 'working' ? 'Salvando na nuvem…' : link.status === 'error' ? link.message : 'Conta conectada';

  const useCloud = () => {
    if (link.status !== 'cloud') return;
    confirmDestructive(
      `Usar os dados ${link.name ? `do ${link.name}` : 'da nuvem'}?`,
      `O que está neste celular${localName ? ` sobre o ${localName}` : ''} será substituído pelos dados da sua conta.`,
      'Usar dados da nuvem',
      async () => {
        setSwitching(true);
        setSwitchFailed(false);
        const ok = await switchToCloudPet();
        setSwitching(false);
        setSwitchFailed(!ok);
      },
    );
  };

  return (
    <View style={styles.card}>
      <View style={styles.accountRow}>
      <View style={styles.accountIcon}>
        <Icon name="user" size={22} color={colors.primary} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.accountName} numberOfLines={1}>
          {name}
        </Text>
        <Text style={styles.accountHint}>{status}</Text>
      </View>
      <Button label="Sair" variant="ghost" onPress={leave} style={{ alignSelf: 'auto' }} />
      </View>
      {link.status === 'cloud' && (
        <View style={styles.cloudBox}>
          <Text style={styles.accountName}>Sua conta já tem {link.name ? `o ${link.name}` : 'um pet'}</Text>
          <Text style={styles.accountHint}>
            Para continuar de onde parou em outro celular, use os dados da nuvem. Enquanto isso, nada deste celular é enviado.
          </Text>
          {switchFailed && <Text style={styles.errorText}>Não deu para baixar agora. Tente de novo.</Text>}
          <Button label={switching ? 'Baixando…' : 'Usar dados da nuvem'} onPress={useCloud} disabled={switching} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  shareBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 16, borderRadius: 22, backgroundColor: colors.yellow },
  shareText: { fontFamily: fonts.black, fontSize: 14, color: colors.primary },
  accountRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  accountIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accountName: { fontFamily: fonts.black, fontSize: 16, color: colors.ink },
  accountHint: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: colors.muted },
  cloudBox: { gap: 8, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.line },
  errorText: { fontFamily: fonts.bold, fontSize: 13, color: colors.warn },
  title: { fontFamily: fonts.display, fontSize: 28, color: colors.ink },
  levelCard: { backgroundColor: colors.primary, borderRadius: radius.lg - 2, paddingVertical: 18, paddingHorizontal: 20, gap: 12 },
  levelRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  levelKicker: { fontFamily: fonts.bold, fontSize: 13, color: '#E4DEFF' },
  levelName: { fontFamily: fonts.display, fontSize: 24, color: '#FFFFFF' },
  levelXp: { fontFamily: fonts.black, fontSize: 14, color: '#FFFFFF' },
  levelTotal: { flex: 1, fontFamily: fonts.bold, fontSize: 12, color: '#E4DEFF' },
  levelFooter: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  card: { backgroundColor: colors.card, borderRadius: radius.md + 4, padding: 16, gap: 12 },
  streakHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontFamily: fonts.display, fontSize: 18, color: colors.ink },
  record: { fontFamily: fonts.bold, fontSize: 13, color: colors.muted },
  shieldCard: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  shieldIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.purpleSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shieldTitle: { fontFamily: fonts.display, fontSize: 18, color: colors.ink },
  shieldHint: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: colors.muted },
  shieldLink: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  shieldLinkText: { fontFamily: fonts.black, fontSize: 14, color: colors.primary, textDecorationLine: 'underline' },
  week: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { alignItems: 'center', gap: 6 },
  dot: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.locked,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotOn: { backgroundColor: colors.yellow },
  dotShield: { backgroundColor: colors.purpleSoft },
  dotToday: { borderWidth: 2, borderColor: colors.ink },
  dayLabel: { fontFamily: fonts.black, fontSize: 12, color: colors.muted },
  section: { fontFamily: fonts.display, fontSize: 19, color: colors.ink },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  badge: {
    width: '30.5%',
    backgroundColor: colors.card,
    borderRadius: radius.md,
    paddingVertical: 12,
    paddingHorizontal: 6,
    alignItems: 'center',
    gap: 8,
  },
  badgeLocked: { backgroundColor: colors.locked },
  badgeIcon: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center' },
  badgeTitle: { fontFamily: fonts.black, fontSize: 12, lineHeight: 15, textAlign: 'center', color: colors.ink },
  dev: { marginTop: 16, gap: 8 },
  devRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, minHeight: 44 },
  devRowLabel: { fontFamily: fonts.bold, fontSize: 14, color: colors.ink },
  devLabel: { fontFamily: fonts.bold, fontSize: 12, color: colors.muted, textAlign: 'center' },
});
