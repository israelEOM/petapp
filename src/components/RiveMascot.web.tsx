import type { ReactNode } from 'react';

/** Web has no Rive native module; keeps @rive-app/react-native out of the web bundle. */
export function RiveMascot({ fallback }: { fallback: ReactNode }) {
  return <>{fallback}</>;
}
