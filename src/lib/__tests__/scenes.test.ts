import { SCENES, sceneUnlocked, timeOfDay, visibleScene } from '../scenes';

describe('sceneUnlocked', () => {
  it('unlocks level scenes by level', () => {
    expect(sceneUnlocked('quintal', 1, false)).toBe(true);
    expect(sceneUnlocked('sala', 2, false)).toBe(false);
    expect(sceneUnlocked('sala', 3, false)).toBe(true);
    expect(sceneUnlocked('parque', 4, false)).toBe(false);
    expect(sceneUnlocked('parque', 5, false)).toBe(true);
  });
  it('keeps Plus scenes locked without Plus', () => {
    for (const lvl of [1, 3, 5, 99]) {
      expect(sceneUnlocked('praia', lvl, false)).toBe(false);
      expect(sceneUnlocked('neve', lvl, false)).toBe(false);
    }
  });
  it('unlocks everything with Plus', () => {
    for (const s of SCENES) expect(sceneUnlocked(s.id, 1, true)).toBe(true);
  });
});

describe('timeOfDay', () => {
  const at = (h: number, m: number) => new Date(2026, 11, 2, h, m);
  it('splits the day', () => {
    expect(timeOfDay(at(5, 59))).toBe('noite');
    expect(timeOfDay(at(6, 0))).toBe('manha');
    expect(timeOfDay(at(11, 59))).toBe('manha');
    expect(timeOfDay(at(12, 0))).toBe('tarde');
    expect(timeOfDay(at(17, 59))).toBe('tarde');
    expect(timeOfDay(at(18, 0))).toBe('noite');
  });
});

describe('visibleScene', () => {
  it('falls back to quintal when locked', () => {
    expect(visibleScene('praia', 1, false)).toBe('quintal');
    expect(visibleScene('praia', 1, true)).toBe('praia');
    expect(visibleScene('sala', 3, false)).toBe('sala');
  });
});
