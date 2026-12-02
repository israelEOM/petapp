import { shareAvailable } from '../shareNative';

const js = { viewShot: { captureRef: () => {} }, sharing: { shareAsync: () => {} } };

describe('shareAvailable', () => {
  it('is true with both packages and the native module', () => {
    expect(shareAvailable({ ...js, viewShotNative: {} })).toBe(true);
  });
  it('is false when the native module is missing (Expo Go, old dev build)', () => {
    expect(shareAvailable({ ...js, viewShotNative: null })).toBe(false);
    expect(shareAvailable({ ...js, viewShotNative: undefined })).toBe(false);
  });
  it('is false when a package failed to load', () => {
    expect(shareAvailable({ viewShot: null, sharing: js.sharing, viewShotNative: {} })).toBe(false);
    expect(shareAvailable({ viewShot: js.viewShot, sharing: null, viewShotNative: {} })).toBe(false);
  });
});
