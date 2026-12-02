# Pipoca Plus: Engagement and Monetization Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn Tolan's formula (a character, a place, a friend who texts first, a memory you can fix, the character as content) into things a PetApp owner uses every day and a "Pipoca Plus" worth paying for.

**Architecture:** Every new rule is a pure function in `src/lib/` with Jest tests. Screens only read those functions and the stores. A small persisted `usePlus` store holds the entitlement, so RevenueCat can later set it without touching any feature. Streak shields ride on the existing synced `activities` table as a new kind, so they reach the whole family.

**Tech Stack:** Expo SDK 58, expo-router, zustand + persist, Supabase (Postgres + Deno edge functions), Jest (jest-expo). New native deps only in Task 7 (`react-native-view-shot`, `expo-sharing`).

**Spec:** the "What the video shows" section below (from the Tolan teardown video and its Ollie build), plus `CLAUDE.md`.

## What the video shows (the spec)

| Tolan / Ollie does | PetApp today | This plan |
|---|---|---|
| Personality reading, rest locked until level 2 | Done (`reading`, level 2) | Plus unlocks it at once (Task 2) |
| Paywall at peak attachment: "upgrade to the BEST version of Sam" | Screen exists behind a flag, but there's nothing to buy | Real Plus perks, a trial, and paywalls opened from locked features (Tasks 1–2) |
| A place: the alien lives on a planet, you dress it | Pipoca stands on a white card | Pipoca's "casinha" scenes with time of day, some locked behind level or Plus (Task 6) |
| A friend who texts first; asks permission with a message preview | Preview done; reminders read like a to-do app | Pipoca speaks in first person, plus a daily good-morning note (Task 4) |
| Memory is Tolan's top complaint; Ollie's notebook "fix it and it stays fixed" | Editable facts done | Pipoca notices patterns from the logs; you hide wrong ones and they stay hidden (Task 5) |
| Character as content (fans post it; UGC) | Not built | Stories share card with Pipoca (Task 7) |
| Duolingo-style retention | Streak resets on one missed day | Streak shields: earned free, more with Plus (Task 3) |

## Global Constraints

- All UI copy in Portuguese (pt-BR), no emoji; code and comments in English.
- Touch targets ≥ 44 px, text contrast ≥ 4.5:1; cards white, radius 20–28; primary `#5B3FD6`, yellow `#FFD25A`.
- Nothing is charged. Without RevenueCat (it needs the paid Apple team), "Começar 7 dias grátis" starts a local 7-day trial, once per phone. The paywall still shows only with `EXPO_PUBLIC_PAYWALL=1`; with the flag off, every Plus perk is unlocked (`isPlus` returns true), so testers see everything.
- Prices stay as in `CLAUDE.md`: Plus R$ 14,90/mês, Família R$ 19,90/mês, 7-day trial.
- Store changes go through the `usePetStore` persist migration, currently version 4. Task 4 bumps it to 5 (`reminders.morning`), Task 5 to 6 (`hiddenPatterns`), Task 6 to 7 (`scene`). Each adds one `if (version < N)` step. Task 3 adds no stored field: shields are derived from activities.
- After changing files, Metro must be restarted (`npx expo start --dev-client --clear`): it doesn't watch files on this Mac.
- Higgsfield art (Task 6) is pay-per-use: run the job with `--estimate` and get the user's OK for the amount before generating.
- Supabase: migrations are applied in the dashboard SQL editor and recorded in `supabase_migrations.schema_migrations`; edge function deploys need the user's OK (see `CLAUDE.md`).

## Before starting

- The working tree holds another session's uncommitted mascot-clip work: `PipocaClip`, `pipocaClips.ts`, `Mascot.tsx`, `assets/pipoca/clips/`, and the bubble `zIndex` in `app/(tabs)/index.tsx`. Ask the user to commit it first. No task here changes the mascot rendering.
- **Open decision for the user (not code):** the launch audience. The video's advice is to "pick one audience and own it". Family care fits PetApp's features best. The choice shapes copy (Task 4) and the share card (Task 7), so record it in `CLAUDE.md` before Task 4.
- **Naming:** this plan calls the paid tier "Pipoca Plus" (like "Tolan Plus"). The `id` stays `premium`; only the display name changes. Confirm with the user in Task 2.

## Review Focus

1. A day protected by a shield on one phone while another family phone also wants to protect it: both must create the same activity id, so the day isn't doubled and the stock isn't spent twice (Task 3 test `same shield id on two phones`).
2. Two missed days in a row: the streak is lost and no shield is spent (Task 3 test `two missed days are not saved`).
3. A trial that has ended: Plus features lock again, and "Começar 7 dias grátis" doesn't start a second trial (Task 1 tests `trial expires` and `trial starts once`).
4. Patterns with too little data (a new user): no pattern appears rather than a wrong one (Task 5 test `needs five samples`).
5. A morning note when the pet has no facts and no streak: the copy still reads naturally, with no empty slots like "a bolinha  " (Task 4 test `morning note without facts`).

---

### Task 1: Plus entitlement store

**Files:**
- Create: `src/store/usePlus.ts`
- Create: `src/lib/plus.ts`
- Test: `src/lib/__tests__/plus.test.ts`
- Modify: `app/(tabs)/achievements.tsx` (dev section: a "Plus (teste)" switch next to "Apagar dados")

**Interfaces:**
- Produces: `interface PlusState { trialEndsAt: string | null; devPlus: boolean }`
- Produces: `isPlusActive(s: PlusState, now: Date, paywallOn: boolean): boolean`, true when `!paywallOn || s.devPlus || (s.trialEndsAt !== null && now < new Date(s.trialEndsAt))`
- Produces: `trialEnd(now: Date): string`, the ISO date `TRIAL_DAYS` (7, from `src/lib/paywall.ts`) after `now`
- Produces: `usePlus` (zustand persist, name `petapp-plus`) with `startTrial(now?: Date): void` (no-op when `trialEndsAt` is already set) and `setDevPlus(on: boolean): void`
- Produces: hook `useIsPlus(): boolean`, which calls `isPlusActive(state, new Date(), paywallEnabled)`

- [ ] **Step 1: Write the failing tests** in `src/lib/__tests__/plus.test.ts`:
  - `free by default`: `isPlusActive({ trialEndsAt: null, devPlus: false }, now, true)` is `false`
  - `everything unlocked without the paywall flag`: the same state with `paywallOn = false` is `true`
  - `trial active`: `trialEndsAt = trialEnd(now)` gives `true` at `now + 6 days`
  - `trial expires`: the same `trialEndsAt` gives `false` at `now + 7 days + 1 minute`
  - `trial starts once`: after `startTrial(d1)` then `startTrial(d2)`, `trialEndsAt === trialEnd(d1)` (use the store's `getState()`)
- [ ] **Step 2:** Run `npx jest src/lib/__tests__/plus.test.ts`. Expected: FAIL (module not found).
- [ ] **Step 3:** Implement `src/lib/plus.ts` (the pure functions) and `src/store/usePlus.ts` (persist + AsyncStorage, like `useFamily`). Add the dev switch in Conquistas, visible only in `__DEV__`.
- [ ] **Step 4:** Run `npx jest src/lib/__tests__/plus.test.ts && npm run typecheck`. Expected: PASS.
- [ ] **Step 5:** Commit: `git commit -m "Plus entitlement store with a local trial"`.

### Task 2: The Plus offer, reachable from every locked feature

**Files:**
- Create: `src/components/PlusOffer.tsx` (the body of today's `app/onboarding/paywall.tsx`: mascot, headline, plan radio cards, trial button, "Agora não", fine print)
- Create: `app/plus.tsx` (modal route; reads `reason` from `useLocalSearchParams`; closes with `router.back()`)
- Modify: `app/onboarding/paywall.tsx` (renders `<PlusOffer reason="onboarding" onDone={() => router.replace('/onboarding/done')} />`)
- Modify: `app/_layout.tsx` (register `plus` as `presentation: 'modal'`)
- Modify: `src/lib/paywall.ts` (`PLANS[0].name = 'Pipoca Plus'`; perks rewritten to the real ones below; adds `offerHeadline`)
- Modify: `src/lib/reminders.ts` (trial-ending reminder)
- Modify: `app/(tabs)/achievements.tsx` (the reading card counts as unlocked when `useIsPlus()`; a locked tap opens `/plus?reason=reading`)
- Test: `src/lib/__tests__/paywall.test.ts`, plus additions to a new `src/lib/__tests__/reminders.test.ts`

**Interfaces:**
- Consumes: `useIsPlus`, `usePlus.startTrial` (Task 1)
- Produces: `type OfferReason = 'onboarding' | 'scene' | 'shield' | 'reading' | 'share'`
- Produces: `offerHeadline(reason: OfferReason, petName: string): { kicker: string; title: string }`
- Produces: route `/plus?reason=<OfferReason>`. Later tasks open it with `router.push({ pathname: '/plus', params: { reason } })`.
- Produces: `PlanInput.trialEndsAt?: string | null` in `planReminders`

Perks copy (exact):
- Pipoca Plus: `Até 3 escudos para salvar a sequência`, `Todas as casinhas do Pipoca`, `O jeito completo d{o/a} {pet} agora`, `Cards dos Stories em todas as cores`
- Família: `Tudo do Pipoca Plus`, `Família inteira cuidando junto`, `Escala de quem faz o quê`

Headlines (exact; `{pet}` is the pet's name):
- onboarding: kicker `O PIPOCA JÁ ESTÁ PRONTO PARA {O/A} {PET}`, title `Mas antes: a melhor versão do Pipoca`
- scene: `CASINHA DO PIPOCA` / `Leve o Pipoca para novos lugares`
- shield: `SEQUÊNCIA PROTEGIDA` / `Até 3 escudos para dias corridos`
- reading: `O JEITO D{O/A} {PET}` / `Veja tudo agora, sem esperar o nível 2`
- share: `CARDS DOS STORIES` / `Todas as cores para mostrar {o/a} {pet}`

- [ ] **Step 1: Write the failing tests**:
  - `paywall.test.ts`: `offerHeadline('shield', 'Thor').title === 'Até 3 escudos para dias corridos'`; `offerHeadline('onboarding', 'Thor').kicker` contains `THOR`
  - `reminders.test.ts`, `trial ending`: with `trialEndsAt = '2026-12-10T15:00:00.000Z'` and `now` on 2026-12-02, the plan includes id `trial-end` at 10:00 local on 2026-12-09, title `Seu teste do Pipoca Plus acaba amanhã`, body `Depois disso, os escudos extras e as casinhas ficam bloqueados.`
  - `reminders.test.ts`, `no trial reminder after it ended`: with `trialEndsAt` in the past, no `trial-end` entry
- [ ] **Step 2:** Run `npx jest src/lib/__tests__/paywall.test.ts src/lib/__tests__/reminders.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement `offerHeadline` and the perks; extract `PlusOffer`; add `app/plus.tsx`. In `PlusOffer`, the trial button calls `startTrial()` then `onDone`. When the trial was already used, the button reads `Assinar (em breve)` and is disabled, and the fine print says `As assinaturas chegam em breve.`. Pass `trialEndsAt` from `usePlus` into `planReminders` in `src/lib/useReminderSync.ts`.
- [ ] **Step 4:** Run the tests and `npm run typecheck`. Expected: PASS.
- [ ] **Step 5:** With `EXPO_PUBLIC_PAYWALL=1`, check on the simulator: onboarding paywall → "Começar 7 dias grátis" → done; Conquistas reading card unlocked; dev switch off plus expired trial → locked card opens the modal.
- [ ] **Step 6:** Commit: `git commit -m "Pipoca Plus offer with real perks, opened from locked features"`.

### Task 3: Streak shields

**Files:**
- Create: `supabase/migrations/20261203000000_shield_activity.sql` (widen the `activities.kind` check to include `'shield'`; `shield` rows have no `health_item_id`)
- Modify: `src/store/types.ts` (`Activity.kind: TaskId | 'health' | 'shield'`; `DayLog.shield?: boolean`)
- Modify: `src/lib/activities.ts` (`deriveLogs` sets `log.shield = true` for a live shield; `deriveXp` gives shields no XP)
- Create: `src/lib/shields.ts`
- Modify: `src/lib/gamification.ts` (`streakDay(log, meals) = isComplete(log, meals) || !!log?.shield`; `badgeContext` streak and `bestStreak` use it)
- Modify: `app/(tabs)/index.tsx`, `app/(tabs)/achievements.tsx` (streak counts use `streakDay`)
- Modify: `src/store/usePetStore.ts` (action `applyShieldIfNeeded(plus: boolean): Promise<number | null>`; no migration)
- Modify: `supabase/functions/notify-activity/index.ts` (return early for `kind = 'shield'`)
- Test: `src/lib/__tests__/shields.test.ts`, additions to `src/lib/__tests__/activities.test.ts`

**Interfaces:**
- Produces: `SHIELD_CAP = { free: 1, plus: 3 }`
- Produces: `shieldStock(logs: Record<string, DayLog>, meals: number, today: string, plus: boolean): number`. It walks the days from the earliest log up to, but not including, `today`. A run counts complete days. When a complete day makes the run a multiple of 7, stock +1 (capped). With Plus, every Monday also gives +1 (capped). A shielded day spends 1 and keeps the run without adding to it. An incomplete, unshielded day resets the run to 0.
- Produces: `shieldToUse(logs, meals, today, plus): string | null`. Returns yesterday's key when yesterday isn't a `streakDay`, the day before yesterday is one, and `shieldStock(logs, meals, yesterday, plus) > 0`. Otherwise `null`.
- Produces: shield activity id `stableUuid('petapp:' + (cloudPetId ?? 'local') + ':' + day + '|shield')` (from `src/lib/ids.ts`)
- Produces: `applyShieldIfNeeded` returns the streak length it saved (for the bubble), or `null`

- [ ] **Step 1: Write the failing tests** in `shields.test.ts` (build logs with a helper `days(start, pattern)` where `'x'` = complete, `'.'` = missed, `'s'` = shielded):
  - `earns one shield per 7 complete days`: 7 × `x` → stock 1 (free); 14 × `x` → still 1 (cap); with Plus → 2
  - `plus refills on Mondays`: a Plus history over two Mondays with no complete days → stock 2
  - `a used shield is spent`: 7 × `x`, then `s` → stock 0
  - `saves yesterday`: 7 × `x`, then yesterday `.` → `shieldToUse` returns yesterday
  - `two missed days are not saved`: 7 × `x` then `..` → `null`
  - `nothing to save`: yesterday `.`, the day before also `.` → `null`
  - `no stock, no save`: 3 × `x`, then `.` → `null`
  - `same shield id on two phones`: the same pet id and day give the same id from both calls
  - in `activities.test.ts`: a shield activity sets `log.shield` and adds 0 XP; `streakDay` counts a shielded day
- [ ] **Step 2:** Run `npx jest src/lib/__tests__/shields.test.ts src/lib/__tests__/activities.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement `shields.ts`, the type changes, `streakDay` and the store action (it queues the new id in `outbox` like `tapTask`). On Hoje, read `const plus = useIsPlus()` at the top of the screen and call `applyShieldIfNeeded(plus)` from a `useFocusEffect`. When it returns `n`, call `reactMascot('celebrate', { bubble: 'Usei um escudo e salvei nossa sequência de ' + n + ' dias!' })`.
- [ ] **Step 4:** On Conquistas, add a card under the streak showing `Escudos: {stock} de {cap}` with the shield icon. For free users, a `Ganhe mais com o Pipoca Plus` link opens `/plus?reason=shield`.
- [ ] **Step 5:** Run `npx jest && npm run typecheck`. Expected: PASS. Run `deno check supabase/functions/*/index.ts`. Expected: no errors.
- [ ] **Step 6:** Apply the migration in the SQL editor (with the user's go-ahead) and record it in `schema_migrations`. Deploy `notify-activity` after the user's OK.
- [ ] **Step 7:** On the simulator, seed a 7-day streak with yesterday missed (dev: Supabase rows or a temporary store edit). Expected: Hoje shows the bubble, the streak pill keeps the count, Conquistas shows `0 de 1`, and the shield row reaches Supabase.
- [ ] **Step 8:** Commit: `git commit -m "Streak shields: earned every 7 days, more with Plus, synced as activities"`.

### Task 4: Pipoca texts first, in his own voice

**Files:**
- Create: `src/lib/voice.ts` (all reminder copy, pure)
- Modify: `src/lib/reminders.ts` (meal, close-day and health titles and bodies come from `voice.ts`; new morning note)
- Modify: `src/store/types.ts` (`Reminders.morning: boolean`), `src/store/usePetStore.ts` (v5 migration: `morning = reminders.enabled`), `src/components/ReminderSettings.tsx` (switch `Bom dia do Pipoca`, caption `Uma mensagem por dia, às 8h30`)
- Modify: `supabase/functions/due-reminders/index.ts` (the same meal and close-day strings; the file comments that it mirrors `src/lib/voice.ts`)
- Test: `src/lib/__tests__/voice.test.ts`

**Interfaces:**
- Produces: `mealCopy(pet: Pet, index: number, meals: number): { title: string; body: string }`
  - title `Tô com fome!`
  - body `Já é hora da {n}ª refeição d{o/a} {pet}. Me avisa quando servir?` (with one meal: `Já é hora da comida d{o/a} {pet}. Me avisa quando servir?`)
- Produces: `closeDayCopy(pet: Pet, missing: string[], streak: number): { title: string; body: string }`
  - title `Bora fechar o dia?` when `streak < 2`, else `Nossa sequência de {streak} dias!`
  - body `Falta{m} {list} pra gente completar o dia.`
- Produces: `morningNote(input: { pet: Pet; day: string; streak: number; facts: Partial<Record<FactId, PetFact>> }): { title: string; body: string }`
  - title `Bom dia!`
  - body picked deterministically by a hash of `day` from 6 templates. 2 use the toy fact (`Hoje tem {toy}?`), 1 uses the streak (`{streak} dias seguidos cuidando d{o/a} {pet}. Orgulho!`), 3 need neither.
  - A template whose fact or streak is missing (streak < 2) falls back to the next template.
- Produces: `MORNING_TIME = '08:30'`; reminder id `morning-{day}`, `url: '/'`

- [ ] **Step 1: Write the failing tests**:
  - `meal copy`: Thor (male), index 0 of 2 → body `Já é hora da 1ª refeição do Thor. Me avisa quando servir?`
  - `meal copy female, one meal`: Mel (female), 1 meal → `Já é hora da comida da Mel. Me avisa quando servir?`
  - `close day with a streak`: streak 5, missing `['o passeio']` → title `Nossa sequência de 5 dias!`, body `Falta o passeio pra gente completar o dia.`
  - `morning note is stable per day`: two calls with the same day give equal output; across 14 consecutive days, at least 3 distinct bodies
  - `morning note without facts`: with no facts and streak 0, for 14 days no body contains `undefined`, `{` or a double space
  - `planReminders adds one morning note per day when morning is on` (7 entries over the 7-day window); none when off
- [ ] **Step 2:** Run `npx jest src/lib/__tests__/voice.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement `voice.ts`; switch `reminders.ts` over; add the switch and the migration. Pass `facts` and the current streak into `planReminders` from `useReminderSync`. Update the strings in `due-reminders`.
- [ ] **Step 4:** Run `npx jest && npm run typecheck && deno check supabase/functions/*/index.ts`. Expected: PASS.
- [ ] **Step 5:** On the simulator, check the queued notifications (dev log of `applyPlan`) for one morning note per day, then fire a test reminder and screenshot it.
- [ ] **Step 6:** Commit: `git commit -m "Reminders in Pipoca's voice and a daily good-morning note"`. Deploy `due-reminders` only after the user's OK.

### Task 5: Pipoca's notebook learns patterns, and wrong ones stay hidden

**Files:**
- Create: `src/lib/patterns.ts`
- Modify: `src/store/usePetStore.ts` (`hiddenPatterns: string[]` persisted, action `hidePattern(id)`, v6 migration sets `[]`)
- Modify: `app/pipoca.tsx` (section `O que eu percebi` above the facts: each pattern as a card with `Não é bem assim` (hides it) and, for meal times, `Me lembrar nesses horários` (calls `setReminders({ mealTimes })`))
- Test: `src/lib/__tests__/patterns.test.ts`

**Interfaces:**
- Produces: `interface Pattern { id: string; text: string; mealTimes?: string[] }`
- Produces: `findPatterns(activities: Record<string, Activity>, pet: Pet, meals: number, today: string, hidden: string[]): Pattern[]`. It uses live activities from the last 14 days, in the phone's local time:
  - **Meals:** for each meal index with ≥ 5 samples (the n-th food activity of a day by `createdAt`), take the median time rounded to 10 min. Id `meals:{HH:MM,...}`; text `{O/A} {pet} costuma comer às {7h40} e às {19h10}.` (uses `formatTime`). `mealTimes` is set only when a median differs from the saved reminder time by ≥ 30 min. This needs every meal index to qualify.
  - **Walk:** ≥ 5 walk samples → median hour. Id `walk:{H}`; text `Os passeios costumam ser por volta das {18h}.`
  - **Hard weekday:** over the last 28 days, a weekday that was incomplete on ≥ 3 of its 4 dates → id `weekday:{0-6}`; text `{Domingo} é o dia mais corrido: é quando o dia fica incompleto.` (weekday names in pt-BR, capitalised).
  - Ids in `hidden` are dropped. An id carries its value, so a pattern that changes shows up again.

- [ ] **Step 1: Write the failing tests**:
  - `needs five samples`: 4 days of breakfast at 7h40 → no meal pattern
  - `meal medians`: 6 days with 1st meals 7h35–7h45 and 2nd meals 19h05–19h15 → text `O Thor costuma comer às 7h40 e às 19h10.`
  - `suggests reminder times only when they differ`: saved `['07:30', '19:00']` → no `mealTimes`; saved `['08:30', '19:00']` → `mealTimes: ['07:40', '19:10']`
  - `walk hour`, `hard weekday`: one case each with the exact texts above
  - `hidden stays hidden`: passing the meal id in `hidden` drops it; shifting the medians by 30 min brings it back under a new id
- [ ] **Step 2:** Run `npx jest src/lib/__tests__/patterns.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement `patterns.ts`, the store field, and the section in `app/pipoca.tsx`.
- [ ] **Step 4:** Run `npx jest && npm run typecheck`. Expected: PASS.
- [ ] **Step 5:** On web (`npm run web`), with a dev seed of 7 days of activities, check the cards, hiding one, and the reminder button updating Lembretes.
- [ ] **Step 6:** Commit: `git commit -m "Pipoca notices routine patterns; hidden ones stay hidden"`.

### Task 6: The place: Pipoca's casinha with time of day

**Files:**
- Create: `src/lib/scenes.ts`
- Create: `scripts/higgsfield/pipoca-scenes.json` (5 image jobs, model `grok`, 1:1, ref `art/pipoca/pipoca-master.png` for palette only, prompt: "background only, no characters, soft painted children's book style, warm light, empty ground in the lower centre for a puppy to sit")
- Create: `assets/scenes/{quintal,sala,parque,praia,neve}.jpg` (picked, 1024 px, about 150 KB each)
- Modify: `src/store/usePetStore.ts` (`scene: SceneId`, default `'quintal'`, v7 migration; action `setScene`)
- Modify: `app/(tabs)/index.tsx` (the mascot card draws the scene behind Pipoca, plus a night overlay)
- Modify: `app/pipoca.tsx` (section `A casinha do Pipoca`: a 2-column grid of scene thumbnails; locked ones show `Nível {n}` or `Plus`)
- Test: `src/lib/__tests__/scenes.test.ts`

**Interfaces:**
- Consumes: `useIsPlus` (Task 1), `/plus?reason=scene` (Task 2), `levelInfo` (`gamification.ts`)
- Produces: `type SceneId = 'quintal' | 'sala' | 'parque' | 'praia' | 'neve'`
- Produces: `SCENES: { id: SceneId; name: string; unlock: { level: number } | 'plus' }[]` = quintal level 1 (`Quintal`), sala level 3 (`Sala`), parque level 5 (`Parque`), praia `'plus'` (`Praia`), neve `'plus'` (`Neve`)
- Produces: `sceneUnlocked(id: SceneId, level: number, plus: boolean): boolean` (Plus unlocks every scene, including level ones)
- Produces: `timeOfDay(d: Date): 'manha' | 'tarde' | 'noite'` (6:00–11:59 manhã, 12:00–17:59 tarde, otherwise noite)
- Produces: `visibleScene(saved: SceneId, level: number, plus: boolean): SceneId`, which falls back to `'quintal'` when the saved scene is locked (an expired trial)

- [ ] **Step 1: Write the failing tests**: unlock rules for each scene at levels 1, 3 and 5, with and without Plus; `timeOfDay` at 5:59, 6:00, 11:59, 12:00, 17:59 and 18:00; `visibleScene('praia', 1, false) === 'quintal'`.
- [ ] **Step 2:** Run `npx jest src/lib/__tests__/scenes.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement `scenes.ts` and the store field.
- [ ] **Step 4:** Art: run `node scripts/higgsfield/generate.mjs scripts/higgsfield/pipoca-scenes.json --estimate` and get the user's OK for the amount. Generate, have the user pick one per scene, and save it to `assets/scenes/` with `sips -Z 1024` + JPEG quality 80.
- [ ] **Step 5:** Hoje: the mascot card's top area becomes an `ImageBackground` (radius 24, height 220) with Pipoca on it. At `noite`, a `#1F1B3A` overlay at 0.35 opacity. The speech bubble stays above, so its text contrast is unchanged.
- [ ] **Step 6:** `app/pipoca.tsx` picker: tapping an unlocked scene calls `setScene` with a light haptic and a Pipoca `hop`. A locked `plus` scene opens `/plus?reason=scene`. A locked level scene shows the bubble `Chega no nível {n}!`.
- [ ] **Step 7:** Run `npx jest && npm run typecheck`. Expected: PASS. Screenshot Hoje on the simulator in the morning and at night (set the simulator clock, or a dev override of `timeOfDay`), and test the picker with Plus on and off.
- [ ] **Step 8:** Commit: `git commit -m "Pipoca's casinha: scenes behind Hoje, time of day, level and Plus unlocks"`.

### Task 7: Stories share card (the character as content)

**Files:**
- Modify: `package.json` via `npx expo install react-native-view-shot expo-sharing`. These are native, so they need a new EAS dev build (see `CLAUDE.md`). Load them lazily with `require` in a `try`, like `expo-camera` in `app/family/join.tsx`, so older builds still open the screens.
- Create: `src/lib/shareCard.ts`, `src/components/ShareCard.tsx`, `app/share.tsx` (modal: card preview, theme dots, `Compartilhar` button)
- Modify: `src/components/AchievementModal.tsx` (second button `Compartilhar` → `/share?badge={id}`), `app/(tabs)/achievements.tsx` (share icon on the level card → `/share`)
- Test: `src/lib/__tests__/shareCard.test.ts`

**Interfaces:**
- Consumes: `useIsPlus`, `/plus?reason=share`, `readingFor` (`reading.ts`), `levelInfo`, the current scene (Task 6)
- Produces: `type CardTheme = 'roxo' | 'sol' | 'noite'` (`roxo` is free; the others are Plus)
- Produces: `shareCardText(input: { pet: Pet; streak: number; levelName: string; archetypeTitle: string; badgeTitle?: string }): { headline: string; lines: string[] }`
  - headline: `{badgeTitle}` when a badge is given, else `{pet} e Pipoca`
  - lines: `{streak} dias seguidos` (only when streak ≥ 2), `Nível: {levelName}`, `{archetypeTitle}`
- The card is 360×640 points, captured at `pixelRatio` 3 (1080×1920). It shows the scene, the Pipoca idle pose, the pet's name, the lines, and footer `PetApp · o Duolingo do seu pet`.

- [ ] **Step 1: Write the failing tests**: `shareCardText` with streak 0 has no streak line; with a badge, the headline equals the badge title; with no badge and Thor, the headline is `Thor e Pipoca`.
- [ ] **Step 2:** Run `npx jest src/lib/__tests__/shareCard.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement `shareCard.ts`, `ShareCard`, and `app/share.tsx`. `Compartilhar` captures with `captureRef` and opens `Sharing.shareAsync(uri, { mimeType: 'image/png' })`. A locked theme dot opens `/plus?reason=share`. Without the native modules, the button shows `Atualize o app para compartilhar`.
- [ ] **Step 4:** Run `npx jest && npm run typecheck`. Expected: PASS.
- [ ] **Step 5:** Rebuild the EAS dev build (`PATH=/opt/homebrew/bin:$PATH npx eas-cli@latest build -p ios --profile development`; tell the user first, it's a cloud build). Install it, earn or trigger a badge, tap `Compartilhar`, and screenshot the share sheet with the card.
- [ ] **Step 6:** Commit: `git commit -m "Stories share card with Pipoca, from badges and the level card"`.

### Task 8: Document and check end to end

**Files:**
- Modify: `CLAUDE.md`: a new "Milestone 6: Pipoca Plus" section covering what each task built, what was checked and what wasn't. Also the audience decision, and the RevenueCat hand-off: purchases call `usePlus` (add `setEntitlement(active: boolean, source: 'store')` then), plus anything still open.

- [ ] **Step 1:** Run `npx jest && npm run typecheck`. Expected: all suites pass.
- [ ] **Step 2:** Full pass on the iOS simulator with `EXPO_PUBLIC_PAYWALL=1`: fresh onboarding → paywall → trial → Hoje (scene, morning-note toggle) → Conquistas (shields card, reading unlocked) → Pipoca screen (patterns, casinha) → share card. Then the dev switch off with an expired trial: locks appear and each opens the right headline.
- [ ] **Step 3:** Update `CLAUDE.md` and commit: `git commit -m "Document Milestone 6: Pipoca Plus"`.

## Out of scope (named so nobody builds them by accident)

- Real purchases (RevenueCat), which wait for the paid Apple Developer team.
- Dressing Pipoca: the animated clips are video frames, so clothes can't be layered on them. Scenes are the cosmetic instead.
- A video call with Pipoca, AI chat, and analytics events (worth adding before ads, as a separate plan).
- Marketing (Meta ads on feeling, UGC creators). The video's playbook applies once the audience is chosen.
