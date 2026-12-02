/** Whether the native pieces of the share flow exist in this build (pure, so it can be tested). */
export interface NativeProbe {
  viewShot: { captureRef?: unknown } | null;
  sharing: { shareAsync?: unknown } | null;
  /** the native RNViewShot module; the JS package loads even when this is missing */
  viewShotNative: unknown;
}

export function shareAvailable({ viewShot, sharing, viewShotNative }: NativeProbe): boolean {
  return !!viewShotNative && typeof viewShot?.captureRef === 'function' && typeof sharing?.shareAsync === 'function';
}
