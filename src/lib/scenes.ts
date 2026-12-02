export type SceneId = 'quintal' | 'sala' | 'parque' | 'praia' | 'neve';

export type SceneInfo = { id: SceneId; name: string; unlock: { level: number } | 'plus' };

export const SCENES: SceneInfo[] = [
  { id: 'quintal', name: 'Quintal', unlock: { level: 1 } },
  { id: 'sala', name: 'Sala', unlock: { level: 3 } },
  { id: 'parque', name: 'Parque', unlock: { level: 5 } },
  { id: 'praia', name: 'Praia', unlock: 'plus' },
  { id: 'neve', name: 'Neve', unlock: 'plus' },
];

export function sceneUnlocked(id: SceneId, level: number, plus: boolean): boolean {
  if (plus) return true;
  const s = SCENES.find((x) => x.id === id);
  if (!s) return false;
  return s.unlock !== 'plus' && level >= s.unlock.level;
}

export function timeOfDay(d: Date): 'manha' | 'tarde' | 'noite' {
  const h = d.getHours();
  if (h >= 6 && h < 12) return 'manha';
  if (h >= 12 && h < 18) return 'tarde';
  return 'noite';
}

/** The saved scene, or the yard when it is locked (e.g. an expired trial). */
export function visibleScene(saved: SceneId, level: number, plus: boolean): SceneId {
  return sceneUnlocked(saved, level, plus) ? saved : 'quintal';
}
