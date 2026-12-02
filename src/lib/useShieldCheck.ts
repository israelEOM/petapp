import { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { dateKey } from '@/lib/dates';
import { haptic } from '@/lib/platform';
import { reactMascot } from '@/lib/mascot';
import { shieldCheckReady } from '@/lib/shields';
import { useSyncStatus } from '@/lib/sync';
import { useAccess } from '@/lib/useAccess';
import { usePetStore } from '@/store/usePetStore';
import { useIsPlus } from '@/store/usePlus';
import { accountsEnabled, useSession } from '@/store/useSession';

/**
 * Uses a streak shield when yesterday broke the streak and one is in stock, and tells the owner
 * through Pipoca (the bubble shows on Hoje). Mounted once, in the tabs layout. Runs when ready (for a
 * pet synced with an account, after sync's first pull this session), when the app comes back to the
 * foreground (after the pull that follows, for a synced pet) and when the local day changes.
 */
export function useShieldCheck() {
  const plus = useIsPlus();
  const { canLog } = useAccess();
  const sessionReady = useSession((s) => s.ready);
  const sessionUserId = useSession((s) => s.session?.user.id ?? null);
  const linkedUserId = usePetStore((s) => s.linkedUserId);
  const cloudPetId = usePetStore((s) => s.cloudPetId);
  const pulledPetId = useSyncStatus((s) => s.pulledPetId);
  const pulls = useSyncStatus((s) => s.pulls);
  const ready = shieldCheckReady({ accounts: accountsEnabled, sessionReady, sessionUserId, linkedUserId, cloudPetId, pulledPetId });
  // A synced pet always waits for a pull: true when that pet is synced with this account right now.
  const synced = ready && pulledPetId !== null && pulledPetId === cloudPetId;

  const check = useCallback(() => {
    if (!ready || !canLog) return;
    usePetStore
      .getState()
      .applyShieldIfNeeded(plus)
      .then((n) => {
        if (n === null) return;
        haptic.success();
        reactMascot('celebrate', { bubble: `Usei um escudo e salvei nossa sequência de ${n} dias!` });
      });
  }, [ready, canLog, plus]);

  // On mount, once ready, and when Plus or access change.
  useEffect(() => check(), [check]);

  // Back in the foreground: a synced pet waits for the pull sync starts then; others check now.
  const waitingForPull = useRef(false);
  useEffect(() => {
    let day = dateKey();
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      if (synced) waitingForPull.current = true;
      else check();
    });
    const t = setInterval(() => {
      const now = dateKey();
      if (now === day) return;
      day = now;
      check();
    }, 60_000);
    return () => {
      sub.remove();
      clearInterval(t);
    };
  }, [check, synced]);

  const latest = useRef(check);
  latest.current = check;
  useEffect(() => {
    if (!waitingForPull.current) return;
    waitingForPull.current = false;
    latest.current();
  }, [pulls]);
}
