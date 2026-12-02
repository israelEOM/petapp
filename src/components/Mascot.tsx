import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Platform, View } from 'react-native';
import Svg, { Ellipse, Path } from 'react-native-svg';

import { ACTION_MS, isNight, type MascotAction, type MascotMood, useMascot } from '@/lib/mascot';
import { nativeDriver } from '@/lib/platform';

import { PipocaClip } from './PipocaClip';
import { CLIPS, IDLE_CLIP } from './pipocaClips';
import { POSES, type PoseId, poseFor } from './pipocaPoses';

export type { MascotAction, MascotMood } from '@/lib/mascot';

interface MascotProps {
  size?: number;
  mood?: MascotMood;
  /** waves a paw and winks (welcome screen) */
  wave?: boolean;
  /** change this number to make Pipoca hop once (kept for older call sites; prefer `action`) */
  pulse?: number;
  /** motion to play; it replays every time `actionKey` changes */
  action?: MascotAction | null;
  actionKey?: number;
  /** play the reactions sent through `useMascot` (any screen can call `reactMascot`) */
  follow?: boolean;
  /** idle sleepy at night when the mood is neutral */
  night?: boolean;
  /** draw the soft ground shadow */
  shadow?: boolean;
}

const INK = '#1F1B3A';
const PURPLE = '#5B3FD6';
const YELLOW = '#FFD25A';

type RiveMascotModule = typeof import('./RiveMascot');

/**
 * The Rive Pipoca (rive/pipoca2) is opt-in while it's being tested: set EXPO_PUBLIC_RIVE_MASCOT=1
 * in .env.local and run a dev build that includes @rive-app/react-native. Expo Go and web don't
 * have the native module, so the require below throws there and the painted poses are used.
 */
const riveModule: RiveMascotModule | null = (() => {
  if (Platform.OS === 'web' || process.env.EXPO_PUBLIC_RIVE_MASCOT !== '1') return null;
  try {
    return require('./RiveMascot') as RiveMascotModule;
  } catch (e) {
    console.warn('Rive is not available in this build; using the painted Pipoca.', e);
    return null;
  }
})();

export interface Play {
  action: MascotAction | null;
  key: number;
}

const LABEL: Partial<Record<MascotAction, string>> = {
  eat: 'Pipoca comendo',
  drink: 'Pipoca bebendo água',
  walk: 'Pipoca passeando',
  play: 'Pipoca brincando',
  health: 'Pipoca sendo corajoso',
  celebrate: 'Pipoca comemorando',
  levelUp: 'Pipoca subiu de nível',
  oops: 'Pipoca de orelhas baixas',
};

/** Turns the props (and, with `follow`, the shared reaction store) into one action + replay key. */
function usePlay({ action = null, actionKey = 0, pulse = 0, follow = false }: MascotProps): Play {
  const [play, setPlay] = useState<Play>({ action: null, key: 0 });
  const bump = (a: MascotAction | null) => setPlay((p) => ({ action: a, key: p.key + 1 }));

  const first = useRef({ pulse: true, key: true, store: true });
  useEffect(() => {
    if (first.current.pulse) return void (first.current.pulse = false);
    bump('hop');
  }, [pulse]);
  useEffect(() => {
    // A non-zero key on mount plays right away (e.g. a modal that mounts already celebrating).
    const mounting = first.current.key;
    first.current.key = false;
    if (mounting && !actionKey) return;
    if (action) bump(action);
  }, [actionKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const storeKey = useMascot((s) => s.key);
  useEffect(() => {
    if (first.current.store) return void (first.current.store = false);
    if (follow) bump(useMascot.getState().action);
  }, [storeKey, follow]);

  return play;
}

/** Pipoca, the app's puppy. */
export function Mascot(props: MascotProps) {
  const play = usePlay(props);
  const storeMood = useMascot((s) => (props.follow ? s.mood : null));
  let mood: MascotMood = storeMood ?? props.mood ?? 'neutral';
  if (mood === 'neutral' && props.night && isNight()) mood = 'sleepy';

  const painted = <PoseMascot {...props} mood={mood} play={play} />;
  const { size = 150, wave = false } = props;
  // Small avatars use the head-and-shoulders drawing, which the Rive file doesn't have.
  if (!riveModule || size < 56) return painted;
  const { RiveMascot } = riveModule;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label(mood, wave, play.action)}>
      <RiveMascot size={size} mood={mood} wave={wave} play={play} fallback={painted} />
    </View>
  );
}

function label(mood: MascotMood, wave: boolean, action: MascotAction | null) {
  if (action && LABEL[action]) return LABEL[action]!;
  if (mood === 'happy') return 'Pipoca feliz';
  if (mood === 'sleepy') return 'Pipoca com sono';
  if (mood === 'worried') return 'Pipoca preocupado';
  if (wave) return 'Pipoca acenando';
  return 'Pipoca, o mascote';
}

type Track = { at: number[]; x?: number[]; y?: number[]; r?: number[]; s?: number[] };

/** Whole-body motion for the painted poses; y in grid units, origin at the feet. */
const POSE_MOTION: Record<MascotAction, Track> = {
  // head dips into the bowl: three little squashes
  eat: { at: [0, 0.12, 0.25, 0.38, 0.5, 0.63, 0.76, 1], s: [1, 0.96, 1, 0.96, 1, 0.96, 1, 1], y: [0, 3, 0, 3, 0, 3, 0, 0] },
  // quick laps
  drink: { at: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 1], s: [1, 0.97, 1, 0.97, 1, 0.97, 1, 1, 1] },
  // trot across and back, a bounce on every step
  walk: {
    at: [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1],
    x: [0, 8, 14, 8, 0, -8, -14, -8, 0],
    y: [0, -6, 0, -6, 0, -6, 0, -6, 0],
    r: [0, 3, 0, 3, 0, -3, 0, -3, 0],
  },
  // pounce on the ball
  play: { at: [0, 0.15, 0.4, 0.6, 0.75, 0.9, 1], y: [0, 4, -24, 0, -8, 0, 0], r: [0, -4, 6, 0, -3, 0, 0], s: [1, 0.92, 1.04, 0.96, 1, 1, 1] },
  // brave squeeze, then a proud pop
  health: { at: [0, 0.2, 0.55, 0.7, 0.85, 1], s: [1, 0.92, 0.92, 1.08, 0.99, 1], y: [0, 2, 2, -10, 0, 0] },
  // two happy jumps
  celebrate: { at: [0, 0.1, 0.3, 0.45, 0.55, 0.75, 0.9, 1], y: [0, 4, -30, 0, 4, -30, 0, 0], r: [0, 0, -6, 0, 0, 6, 0, 0], s: [1, 0.92, 1.03, 0.97, 0.92, 1.03, 0.97, 1] },
  // one big jump with a wiggle
  levelUp: { at: [0, 0.15, 0.45, 0.7, 0.85, 1], y: [0, 6, -44, 0, -8, 0], r: [0, 0, -10, 10, 0, 0], s: [1, 0.88, 1.06, 0.96, 1, 1] },
  // head shake
  oops: { at: [0, 0.15, 0.3, 0.45, 0.6, 0.75, 1], r: [0, -5, 5, -4, 4, 0, 0], y: [0, 3, 3, 3, 3, 2, 0] },
  hop: { at: [0, 0.2, 0.55, 0.8, 1], y: [0, 3, -16, 0, 0], s: [1, 0.93, 1.03, 0.98, 1] },
  // ears up, small bounce
  perk: { at: [0, 0.3, 0.6, 1], y: [0, -8, 0, 0], s: [1, 1.04, 1, 1] },
  // paw raised: a lean and back
  wave: { at: [0, 0.25, 0.5, 0.75, 1], r: [0, -4, 0, -4, 0] },
};

/**
 * Pipoca as painted poses (assets/pipoca): each action swaps to its own drawing and moves the
 * whole body. Small sizes use the head-and-shoulders drawing.
 */
function PoseMascot({ size = 150, mood = 'neutral', wave = false, shadow = true, play }: MascotProps & { play: Play }) {
  const scale = size / 200;
  const small = size < 56;
  const action = play.action;

  const loop = useRef(new Animated.Value(0)).current;
  const act = useRef(new Animated.Value(1)).current;
  const pop = useRef(new Animated.Value(1)).current;
  const [playing, setPlaying] = useState<MascotAction | null>(null);
  // Every action plays its clip frame by frame; small sizes move the head drawing instead.
  const clip = playing && !small ? CLIPS[playing] : undefined;
  // Which clip has its first frame on screen; the drawing hides only while that clip is current.
  const [shownClip, setShownClip] = useState<string | null>(null);

  // Clips start and end on the idle pose, so the idle drawing waits underneath while one loads.
  const pose: PoseId = small ? 'face' : poseFor(clip ? null : playing, mood, wave);
  // Poses stay mounted once shown, so swapping back is instant (no reload flash on web).
  const [shown, setShown] = useState<PoseId[]>([pose]);
  if (!shown.includes(pose)) setShown([...shown, pose]);

  const happy = mood === 'happy';
  const asleep = pose === 'sleep';
  // While still: the idle loop when content, the wave clip on repeat while `wave` is held.
  const loopName = small || playing ? null : wave ? 'wave' : pose === 'idle' && !happy ? 'idle' : null;
  const loopClip = loopName === 'wave' ? CLIPS.wave : loopName === 'idle' ? IDLE_CLIP : undefined;
  const clipKey = clip ? `act${play.key}` : loopName;
  const clipOn = clipKey !== null && shownClip === clipKey;
  useEffect(() => {
    loop.setValue(0);
    const anim = Animated.loop(
      Animated.timing(loop, {
        toValue: 1,
        duration: happy ? 1100 : asleep ? 3600 : 2600,
        easing: happy ? Easing.linear : Easing.inOut(Easing.sin),
        useNativeDriver: nativeDriver,
      }),
    );
    anim.start();
    return () => anim.stop();
  }, [happy, asleep, loop]);

  useEffect(() => {
    if (!action) return;
    setPlaying(action);
    if (!small) return; // the clip (PipocaClip) ends it
    act.setValue(0);
    const anim = Animated.timing(act, { toValue: 1, duration: ACTION_MS[action], easing: Easing.linear, useNativeDriver: nativeDriver });
    anim.start(({ finished }) => finished && setPlaying(null));
    return () => anim.stop();
  }, [play.key]); // eslint-disable-line react-hooks/exhaustive-deps

  // A quick squash-and-stretch hides the swap between drawings.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) return void (first.current = false);
    pop.setValue(0.9);
    Animated.spring(pop, { toValue: 1, friction: 4, tension: 180, useNativeDriver: nativeDriver }).start();
  }, [pose, pop]);

  const track = playing && !clip ? POSE_MOTION[playing] : null;
  const kf = (values: number[] | undefined, unit: number) =>
    track && values ? act.interpolate({ inputRange: track.at, outputRange: values.map((v) => v * unit) }) : 0;

  // Idle: breathing at rest, a bouncy bob when happy.
  const idleY = happy
    ? loop.interpolate({ inputRange: [0, 0.2, 0.4, 0.6, 1], outputRange: [0, -10 * scale, -14 * scale, 0, 0] })
    : 0;
  const breathe = loop.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, asleep ? 1.03 : 1.018, 1] });

  const translateX = track ? kf(track.x, scale) : 0;
  const translateY = track ? kf(track.y, scale) : idleY;
  const rotate = track?.r ? act.interpolate({ inputRange: track.at, outputRange: track.r.map((d) => `${d}deg`) }) : '0deg';
  const actScale = track?.s ? act.interpolate({ inputRange: track.at, outputRange: track.s }) : 1;
  const propOpacity = act.interpolate({ inputRange: [0, 0.1, 0.85, 1], outputRange: [0, 1, 1, 0] });

  return (
    <View style={{ width: size, height: size }} accessible accessibilityRole="image" accessibilityLabel={label(mood, wave, playing)}>
      {shadow && !small && (
        <Svg width={size} height={size} viewBox="0 0 200 200" style={{ position: 'absolute' }}>
          <Ellipse cx={100} cy={191} rx={asleep ? 70 : 52} ry={7} fill={INK} opacity={0.1} />
        </Svg>
      )}

      <Animated.View
        style={{
          width: size,
          height: size,
          transformOrigin: '50% 96%',
          transform: [{ translateX }, { translateY }, { rotate }, { scale: actScale }, { scale: pop }, { scaleY: breathe }],
        }}
      >
        {shown.map((id) => (
          <Image
            key={id}
            source={POSES[id]}
            style={{ position: 'absolute', width: size, height: size, opacity: id === pose && !clipOn ? 1 : 0 }}
            resizeMode="contain"
            accessibilityIgnoresInvertColors
          />
        ))}
      </Animated.View>

      {clip ? (
        <PipocaClip
          key={play.key}
          clip={clip}
          size={size}
          onStart={() => setShownClip(`act${play.key}`)}
          onEnd={() => setPlaying(null)}
        />
      ) : (
        loopClip && <PipocaClip key={loopName!} clip={loopClip} size={size} loop onStart={() => setShownClip(loopName)} />
      )}

      {!clip && (playing === 'celebrate' || playing === 'levelUp') && (
        <Animated.View pointerEvents="none" style={{ position: 'absolute', width: size, height: size, opacity: propOpacity }}>
          <Svg width={size} height={size} viewBox="0 0 200 200">
            <Star cx={22} cy={30} r={11} color={YELLOW} />
            <Star cx={180} cy={24} r={9} color={PURPLE} />
            <Star cx={186} cy={100} r={7} color={YELLOW} />
            <Star cx={14} cy={112} r={6} color={PURPLE} />
          </Svg>
        </Animated.View>
      )}
      {asleep && !playing && (
        <View pointerEvents="none" style={{ position: 'absolute', width: size, height: size }}>
          <Svg width={size} height={size} viewBox="0 0 200 200">
            <Path d="M150 74 h14 l-14 14 h14" stroke={PURPLE} strokeWidth={4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
            <Path d="M170 50 h9 l-9 9 h9" stroke={PURPLE} strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" opacity={0.7} />
          </Svg>
        </View>
      )}
    </View>
  );
}

function Star({ cx, cy, r, color }: { cx: number; cy: number; r: number; color: string }) {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * 0.45;
    return `${cx + rr * Math.cos(a)},${cy + rr * Math.sin(a)}`;
  }).join(' ');
  return <Path d={`M${pts}Z`} fill={color} />;
}
