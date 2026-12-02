import { useEffect } from 'react';

import { levelInfo } from '@/lib/gamification';
import { TASK_ACTION, leveledUp, reactMascot } from '@/lib/mascot';
import { describe, freshFromOthers, timeOf, whoName } from '@/lib/whoDid';
import { useFamily } from '@/store/useFamily';
import { usePetStore } from '@/store/usePetStore';
import { useSession } from '@/store/useSession';

/**
 * Store events that should make Pipoca react wherever the user is: crossing into a new level,
 * and a family member's log arriving through sync. Mounted once, in the tabs layout.
 */
export function useMascotEvents() {
  useEffect(
    () =>
      usePetStore.subscribe((s, prev) => {
        if (!s.onboarded || !prev.onboarded) return;

        if (leveledUp(prev.xp, s.xp)) {
          reactMascot('levelUp', { bubble: `Subimos para o nível ${levelInfo(s.xp).level}!` });
          return;
        }

        if (s.activities === prev.activities) return;
        const myId = useSession.getState().session?.user.id ?? null;
        const fresh = freshFromOthers(prev.activities, s.activities, myId);
        if (fresh.length === 0) return;
        const a = fresh.sort((x, y) => y.createdAt.localeCompare(x.createdAt))[0];
        const who = whoName(a, useFamily.getState().members, myId);
        const text = `${describe(a, who, s.health)} às ${timeOf(a.createdAt)}`;
        const action = a.kind === 'health' ? 'health' : a.kind === 'shield' ? 'celebrate' : TASK_ACTION[a.kind];
        reactMascot(action, { bubble: text });
      }),
    [],
  );
}
