import { useEffect, useState } from 'react';
import { Image, View } from 'react-native';

import { type Clip, clipFrame } from './pipocaClips';

interface PipocaClipProps {
  clip: Clip;
  size: number;
  /** called once the sprite sheet has loaded and the first frame is on screen */
  onStart: () => void;
  /** called after the last frame (never, when looping) */
  onEnd?: () => void;
  /** start over after the last frame */
  loop?: boolean;
}

/**
 * Plays one of Pipoca's clips frame by frame from its sprite sheet. Hidden until the sheet loads,
 * so the painted pose underneath stays visible meanwhile.
 */
export function PipocaClip({ clip, size, onStart, onEnd, loop = false }: PipocaClipProps) {
  const { fps, frames, cols } = clip.meta;
  const rows = Math.ceil(frames / cols);
  const { d, left, top } = clipFrame(size, clip.meta.crop);
  const [loaded, setLoaded] = useState(false);
  const [frame, setFrame] = useState(0);

  useEffect(() => {
    if (!loaded) return;
    onStart();
    let t0 = Date.now();
    const id = setInterval(() => {
      let n = Math.floor(((Date.now() - t0) / 1000) * fps);
      if (n >= frames && loop) {
        t0 = Date.now();
        n = 0;
      }
      if (n >= frames) {
        clearInterval(id);
        onEnd?.();
      } else setFrame(n);
    }, 1000 / fps / 2);
    return () => clearInterval(id);
  }, [loaded]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <View
      pointerEvents="none"
      style={{ position: 'absolute', left, top, width: d, height: d, overflow: 'hidden', opacity: loaded ? 1 : 0 }}
    >
      <Image
        source={clip.source}
        onLoad={() => setLoaded(true)}
        fadeDuration={0}
        accessibilityIgnoresInvertColors
        style={{
          position: 'absolute',
          width: cols * d,
          height: rows * d,
          left: -(frame % cols) * d,
          top: -Math.floor(frame / cols) * d,
        }}
      />
    </View>
  );
}
