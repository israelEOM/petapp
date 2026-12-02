import { isSceneNight, nextSceneBoundary, resolveScenePreferences } from '@/lib/scenes';

describe('Pipoca scene schedule', () => {
  test.each([
    [5, 59, true, 2, 6],
    [6, 0, false, 2, 19],
    [18, 59, false, 2, 19],
    [19, 0, true, 3, 6],
    [23, 59, true, 3, 6],
  ])('local time %i:%i', (hour, minute, night, nextDay, nextHour) => {
    const time = new Date(2026, 11, 2, hour, minute);
    expect(isSceneNight(true, time)).toBe(night);
    expect(nextSceneBoundary(time)).toEqual(new Date(2026, 11, nextDay, nextHour));
  });

  test('disabled automatic mode keeps the day version after dark', () => {
    expect(isSceneNight(false, new Date(2026, 11, 2, 21))).toBe(false);
  });
});

describe('saved scene preferences', () => {
  test('recovers from missing or unsupported values', () => {
    expect(resolveScenePreferences(undefined)).toEqual({ scene: 'varanda', autoNight: true });
    expect(resolveScenePreferences({ scene: 'old-scene', autoNight: 'false' })).toEqual({ scene: 'varanda', autoNight: true });
  });

  test('keeps each valid choice independently', () => {
    expect(resolveScenePreferences({ scene: 'jardim', autoNight: false })).toEqual({ scene: 'jardim', autoNight: false });
    expect(resolveScenePreferences({ autoNight: false })).toEqual({ scene: 'varanda', autoNight: false });
  });
});
