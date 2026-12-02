export const SCENE_IDS = ['varanda', 'jardim'] as const;
export type SceneId = (typeof SCENE_IDS)[number];

export const DEFAULT_SCENE: SceneId = 'varanda';
export const NIGHT_START = 19;
export const DAY_START = 6;

export function isSceneId(value: unknown): value is SceneId {
  return SCENE_IDS.some((id) => id === value);
}

export function resolveScenePreferences(saved: unknown) {
  const value = saved as { scene?: unknown; autoNight?: unknown } | null | undefined;
  return {
    scene: isSceneId(value?.scene) ? value.scene : DEFAULT_SCENE,
    autoNight: typeof value?.autoNight === 'boolean' ? value.autoNight : true,
  };
}

export function isSceneNight(autoNight: boolean, now: Date) {
  const hour = now.getHours();
  return autoNight && (hour >= NIGHT_START || hour < DAY_START);
}

export function nextSceneBoundary(now: Date) {
  const hour = now.getHours();
  const boundary = new Date(now);
  boundary.setHours(hour >= DAY_START && hour < NIGHT_START ? NIGHT_START : DAY_START, 0, 0, 0);
  if (hour >= NIGHT_START) boundary.setDate(boundary.getDate() + 1);
  return boundary;
}
