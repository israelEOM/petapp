import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Platform, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';

import { ACTION_MS, isNight, type MascotAction, type MascotMood, useMascot } from '@/lib/mascot';
import { nativeDriver } from '@/lib/platform';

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
const FUR = '#F4B77E';
const EAR = '#A8683F';
const MUZZLE = '#FFE8D1';
const CHEEK = '#FF8A8A';
const TONGUE = '#FF6F7D';
const PURPLE = '#5B3FD6';
const YELLOW = '#FFD25A';
const WATER = '#7CC4F5';

type RiveMascotModule = typeof import('./RiveMascot');

/**
 * The Rive Pipoca (rive/pipoca) is opt-in while it's being tested: set EXPO_PUBLIC_RIVE_MASCOT=1
 * in .env.local and run a dev build that includes @rive-app/react-native. Expo Go and web don't
 * have the native module, so the require below throws there and the SVG version is used.
 */
const riveModule: RiveMascotModule | null = (() => {
  if (Platform.OS === 'web' || process.env.EXPO_PUBLIC_RIVE_MASCOT !== '1') return null;
  try {
    return require('./RiveMascot') as RiveMascotModule;
  } catch (e) {
    console.warn('Rive is not available in this build; using the SVG Pipoca.', e);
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

  if (!riveModule) return <PoseMascot {...props} mood={mood} play={play} />;
  const svg = <SvgMascot {...props} mood={mood} play={play} />;
  const { RiveMascot } = riveModule;
  const { size = 150, wave = false } = props;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label(mood, wave, play.action)}>
      <RiveMascot size={size} mood={mood} wave={wave} play={play} fallback={svg} />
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

/**
 * Keyframes per action on a shared 0..1 timeline: x/y in grid units (×scale), r in degrees,
 * s as a scale factor. Every track starts and ends at rest.
 */
type Track = { at: number[]; x?: number[]; y?: number[]; r?: number[]; s?: number[] };
const MOTION: Record<MascotAction, Track> = {
  // three dips into the bowl
  eat: { at: [0, 0.12, 0.25, 0.38, 0.5, 0.63, 0.76, 1], y: [0, 14, 4, 14, 4, 14, 0, 0], r: [0, 4, 0, 4, 0, 4, 0, 0] },
  // quick laps
  drink: { at: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 1], y: [0, 12, 8, 12, 8, 12, 8, 0, 0] },
  // trot left and right with a bounce on every step
  walk: {
    at: [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1],
    x: [0, -10, -16, -10, 0, 10, 16, 10, 0],
    y: [0, -8, 0, -8, 0, -8, 0, -8, 0],
    r: [0, -5, 0, -5, 0, 5, 0, 5, 0],
  },
  // leap for the ball with a flip
  play: { at: [0, 0.15, 0.45, 0.7, 0.85, 1], y: [0, 6, -40, 0, -8, 0], r: [0, 0, 360, 360, 360, 360], s: [1, 0.9, 1.05, 0.95, 1, 1] },
  // brave squeeze, then a proud pop
  health: { at: [0, 0.2, 0.55, 0.7, 0.85, 1], s: [1, 0.88, 0.88, 1.12, 0.98, 1], y: [0, 6, 6, -10, 0, 0] },
  // two happy jumps
  celebrate: { at: [0, 0.1, 0.3, 0.45, 0.55, 0.75, 0.9, 1], y: [0, 6, -34, 0, 6, -34, 0, 0], r: [0, 0, -8, 0, 0, 8, 0, 0] },
  // big spin jump
  levelUp: { at: [0, 0.15, 0.5, 0.75, 0.9, 1], y: [0, 8, -46, 0, -6, 0], r: [0, 0, 360, 720, 720, 720], s: [1, 0.88, 1.1, 1, 1, 1] },
  // ears down, head shake
  oops: { at: [0, 0.15, 0.3, 0.45, 0.6, 0.75, 1], r: [0, -9, 9, -7, 7, 0, 0], y: [0, 6, 6, 6, 6, 4, 0] },
  hop: { at: [0, 0.2, 0.55, 0.8, 1], y: [0, 4, -18, 0, 0], s: [1, 0.92, 1.04, 0.98, 1] },
  // ears up, small bounce
  perk: { at: [0, 0.3, 0.6, 1], y: [0, -10, 0, 0], s: [1, 1.06, 1, 1] },
  wave: { at: [0, 0.5, 1], r: [0, -4, 0] },
};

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

  const pose: PoseId = small ? 'face' : poseFor(playing, mood, wave);
  // Poses stay mounted once shown, so swapping back is instant (no reload flash on web).
  const [shown, setShown] = useState<PoseId[]>([pose]);
  if (!shown.includes(pose)) setShown([...shown, pose]);

  const happy = mood === 'happy';
  const asleep = pose === 'sleep';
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

  const track = playing ? POSE_MOTION[playing] : null;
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
            style={{ position: 'absolute', width: size, height: size, opacity: id === pose ? 1 : 0 }}
            resizeMode="contain"
            accessibilityIgnoresInvertColors
          />
        ))}
      </Animated.View>

      {(playing === 'celebrate' || playing === 'levelUp') && (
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

/** The first SVG Pipoca (head only), kept as the fallback while the Rive test build loads. 200×200 grid. */
function SvgMascot({ size = 150, mood = 'neutral', wave = false, shadow = true, play }: MascotProps & { play: Play }) {
  const scale = size / 150;
  const action = play.action;
  const happy = mood === 'happy';
  const sleepy = mood === 'sleepy';

  const loop = useRef(new Animated.Value(0)).current;
  const act = useRef(new Animated.Value(1)).current;
  const paw = useRef(new Animated.Value(0)).current;
  const [playing, setPlaying] = useState<MascotAction | null>(null);

  // Idle loop: gentle bob, bouncy when happy, slow breathing when sleepy.
  useEffect(() => {
    loop.setValue(0);
    const anim = Animated.loop(
      Animated.timing(loop, {
        toValue: 1,
        duration: happy ? 900 : sleepy ? 3600 : 2600,
        easing: happy ? Easing.linear : Easing.inOut(Easing.sin),
        useNativeDriver: nativeDriver,
      }),
    );
    anim.start();
    return () => anim.stop();
  }, [happy, sleepy, loop]);

  // One-shot action whenever the play key changes.
  useEffect(() => {
    if (!action) return;
    setPlaying(action);
    act.setValue(0);
    const anim = Animated.timing(act, { toValue: 1, duration: ACTION_MS[action], easing: Easing.linear, useNativeDriver: nativeDriver });
    anim.start(({ finished }) => finished && setPlaying(null));
    return () => anim.stop();
  }, [play.key]); // eslint-disable-line react-hooks/exhaustive-deps

  const waving = wave || playing === 'wave';
  useEffect(() => {
    if (!waving) return;
    const anim = Animated.loop(
      Animated.timing(paw, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: nativeDriver }),
    );
    anim.start();
    return () => anim.stop();
  }, [waving, paw]);

  // While an action plays, the idle loop is replaced by the action's track.
  const track = playing ? MOTION[playing] : null;
  const kf = (values: number[] | undefined, unit: number) =>
    track && values ? act.interpolate({ inputRange: track.at, outputRange: values.map((v) => v * unit) }) : 0;

  const idleY = happy
    ? loop.interpolate({ inputRange: [0, 0.15, 0.3, 0.45, 0.6, 1], outputRange: [0, -14 * scale, -22 * scale, -10 * scale, 0, 0] })
    : loop.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, (sleepy ? -3 : -6) * scale, 0] });
  const idleR = happy
    ? loop.interpolate({ inputRange: [0, 0.3, 0.6, 0.8, 1], outputRange: ['0deg', '-6deg', '4deg', '0deg', '0deg'] })
    : '0deg';

  const translateX = track ? kf(track.x, scale) : 0;
  const translateY = track ? kf(track.y, scale) : idleY;
  const rotate = track?.r ? act.interpolate({ inputRange: track.at, outputRange: track.r.map((d) => `${d}deg`) }) : track ? '0deg' : idleR;
  const actScale = track?.s ? act.interpolate({ inputRange: track.at, outputRange: track.s }) : 1;

  const pawRotate = paw.interpolate({ inputRange: [0, 0.25, 0.75, 1], outputRange: ['0deg', '-18deg', '14deg', '0deg'] });
  // Props fade in at the start of an action and out at the end.
  const propOpacity = act.interpolate({ inputRange: [0, 0.1, 0.85, 1], outputRange: [0, 1, 1, 0] });

  const face: Face =
    playing === 'oops' || mood === 'sad'
      ? 'sad'
      : playing === 'health'
        ? 'brave'
        : playing && playing !== 'perk' && playing !== 'hop'
          ? 'happy'
          : mood === 'happy'
            ? 'happy'
            : mood === 'sleepy'
              ? 'sleepy'
              : mood === 'worried'
                ? 'worried'
                : 'neutral';
  const earTilt = face === 'sad' ? 2 : playing === 'perk' ? 40 : face === 'happy' ? 30 : face === 'sleepy' ? 8 : 18;
  const winkLeft = wave && face === 'neutral';

  return (
    <View style={{ width: size, height: size }} accessible accessibilityRole="image" accessibilityLabel={label(mood, wave, playing)}>
      {shadow && (
        <Svg width={size} height={size} viewBox="0 0 200 200" style={{ position: 'absolute' }}>
          <Ellipse cx={100} cy={188} rx={48} ry={7} fill={INK} opacity={0.08} />
        </Svg>
      )}

      {/* Ground props (bowl, water) sit behind the head so it dips into them. */}
      {(playing === 'eat' || playing === 'drink' || playing === 'walk') && (
        <Animated.View pointerEvents="none" style={{ position: 'absolute', width: size, height: size, opacity: propOpacity }}>
          <Svg width={size} height={size} viewBox="0 0 200 200">
            {playing === 'eat' && <Bowl food />}
            {playing === 'drink' && <Bowl />}
            {playing === 'walk' && <PawPrints />}
          </Svg>
        </Animated.View>
      )}

      <Animated.View
        style={{
          width: size,
          height: size,
          transform: [{ translateX }, { translateY }, { rotate }, { scale: actScale }],
        }}
      >
        <Svg width={size} height={size} viewBox="0 0 200 200">
          <Ellipse cx={50} cy={88} rx={22} ry={40} fill={EAR} transform={`rotate(${earTilt} 50 88)`} />
          <Ellipse cx={150} cy={88} rx={22} ry={40} fill={EAR} transform={`rotate(${-earTilt} 150 88)`} />
          <Circle cx={100} cy={105} r={62} fill={FUR} />
          <Ellipse cx={100} cy={134} rx={36} ry={26} fill={MUZZLE} />

          <Eyes face={face} winkLeft={winkLeft} />

          <Circle cx={64} cy={124} r={8} fill={CHEEK} opacity={face === 'sleepy' ? 0.25 : 0.45} />
          <Circle cx={136} cy={124} r={8} fill={CHEEK} opacity={face === 'sleepy' ? 0.25 : 0.45} />
          <Ellipse cx={100} cy={123} rx={10} ry={7} fill={INK} />

          <Mouth face={face} drinking={playing === 'drink'} />

          {playing === 'health' && <Bandage />}
        </Svg>

        {waving && (
          <Animated.View
            style={{
              position: 'absolute',
              width: size,
              height: size,
              transformOrigin: `${(150 / 200) * 100}% ${(176 / 200) * 100}%`,
              transform: [{ rotate: pawRotate }],
            }}
          >
            <Svg width={size} height={size} viewBox="0 0 200 200">
              <Ellipse cx={165} cy={160} rx={18} ry={22} fill={FUR} />
              <Circle cx={158} cy={148} r={4} fill="#E39A5C" />
              <Circle cx={168} cy={146} r={4} fill="#E39A5C" />
              <Circle cx={176} cy={152} r={4} fill="#E39A5C" />
            </Svg>
          </Animated.View>
        )}
      </Animated.View>

      {/* Air props: the ball, stars and z's float over Pipoca. */}
      {playing === 'play' && <Ball act={act} size={size} scale={scale} />}
      {(playing === 'celebrate' || playing === 'levelUp') && (
        <Animated.View pointerEvents="none" style={{ position: 'absolute', width: size, height: size, opacity: propOpacity }}>
          <Svg width={size} height={size} viewBox="0 0 200 200">
            <Star cx={28} cy={40} r={12} color={YELLOW} />
            <Star cx={172} cy={34} r={10} color={PURPLE} />
            <Star cx={178} cy={110} r={8} color={YELLOW} />
            <Star cx={20} cy={120} r={7} color={PURPLE} />
          </Svg>
        </Animated.View>
      )}
      {face === 'sleepy' && !playing && (
        <View pointerEvents="none" style={{ position: 'absolute', width: size, height: size }}>
          <Svg width={size} height={size} viewBox="0 0 200 200">
            <Path d="M150 34 h14 l-14 14 h14" stroke={PURPLE} strokeWidth={4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
            <Path d="M170 14 h9 l-9 9 h9" stroke={PURPLE} strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" opacity={0.7} />
          </Svg>
        </View>
      )}
    </View>
  );
}

type Face = 'neutral' | 'happy' | 'sad' | 'brave' | 'sleepy' | 'worried';

function Eyes({ face, winkLeft }: { face: Face; winkLeft: boolean }) {
  if (face === 'happy') return <><ArcEye cx={78} /><ArcEye cx={122} /></>;
  if (face === 'sleepy' || face === 'brave') {
    // closed: a flat line (sleepy) or squeezed shut (brave)
    const d = (cx: number) => (face === 'sleepy' ? `M${cx - 9} 104 Q${cx} 109 ${cx + 9} 104` : `M${cx - 9} 98 L${cx + 7} 103 L${cx - 9} 108`);
    return (
      <G>
        <Path d={d(78)} stroke={INK} strokeWidth={4.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <Path d={face === 'brave' ? `M131 98 L115 103 L131 108` : d(122)} stroke={INK} strokeWidth={4.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </G>
    );
  }
  return (
    <G>
      {winkLeft ? <ArcEye cx={78} /> : <DotEye cx={78} />}
      <DotEye cx={122} />
      {(face === 'sad' || face === 'worried') && (
        <G>
          <Path d="M66 86 L88 80" stroke={INK} strokeWidth={4} strokeLinecap="round" />
          <Path d="M134 86 L112 80" stroke={INK} strokeWidth={4} strokeLinecap="round" />
        </G>
      )}
    </G>
  );
}

const ArcEye = ({ cx }: { cx: number }) => (
  <Path d={`M${cx - 8} 102 Q${cx} 92 ${cx + 8} 102`} stroke={INK} strokeWidth={5} fill="none" strokeLinecap="round" />
);

const DotEye = ({ cx }: { cx: number }) => (
  <G>
    <Circle cx={cx} cy={102} r={9} fill={INK} />
    <Circle cx={cx + 3} cy={99} r={3} fill="#FFFFFF" />
  </G>
);

function Mouth({ face, drinking }: { face: Face; drinking: boolean }) {
  if (drinking) {
    // tongue out, lapping
    return (
      <G>
        <Path d="M88 136 Q100 146 112 136" stroke={INK} strokeWidth={3.5} fill="none" strokeLinecap="round" />
        <Path d="M92 140 Q100 166 108 140Z" fill={TONGUE} />
      </G>
    );
  }
  if (face === 'happy') {
    return (
      <G>
        <Path d="M84 134 Q100 158 116 134Z" fill={INK} />
        <Path d="M92 144 Q100 156 108 144Z" fill={TONGUE} />
      </G>
    );
  }
  if (face === 'sad' || face === 'worried') {
    return <Path d="M90 146 Q100 138 110 146" stroke={INK} strokeWidth={3.5} fill="none" strokeLinecap="round" />;
  }
  if (face === 'brave') return <Path d="M88 141 L112 141" stroke={INK} strokeWidth={3.5} strokeLinecap="round" />;
  if (face === 'sleepy') return <Ellipse cx={100} cy={142} rx={5} ry={4} fill={INK} />;
  return (
    <G>
      <Path d="M88 138 Q100 148 112 138" stroke={INK} strokeWidth={3.5} fill="none" strokeLinecap="round" />
      <Path d="M95 143 Q100 157 105 143Z" fill={TONGUE} />
    </G>
  );
}

function Bowl({ food = false }: { food?: boolean }) {
  return (
    <G>
      {food ? (
        <G>
          <Circle cx={88} cy={170} r={6} fill="#B5713F" />
          <Circle cx={100} cy={167} r={6} fill="#C98350" />
          <Circle cx={112} cy={170} r={6} fill="#B5713F" />
        </G>
      ) : (
        <Ellipse cx={100} cy={172} rx={30} ry={6} fill={WATER} />
      )}
      <Path d="M64 172 L136 172 L128 192 L72 192 Z" fill={PURPLE} />
      <Rect x={62} y={168} width={76} height={7} rx={3.5} fill="#7A62E8" />
    </G>
  );
}

const PawPrints = () => (
  <G fill={EAR} opacity={0.5}>
    {[
      [40, 192],
      [70, 184],
      [130, 192],
      [160, 184],
    ].map(([x, y]) => (
      <G key={x}>
        <Ellipse cx={x} cy={y} rx={6} ry={5} />
        <Circle cx={x - 6} cy={y - 7} r={2.5} />
        <Circle cx={x} cy={y - 9} r={2.5} />
        <Circle cx={x + 6} cy={y - 7} r={2.5} />
      </G>
    ))}
  </G>
);

function Bandage() {
  return (
    <G transform="rotate(-30 70 60)">
      <Rect x={52} y={52} width={36} height={16} rx={8} fill="#FFFFFF" stroke="#E8D9C8" strokeWidth={2} />
      <Rect x={64} y={52} width={12} height={16} fill="#F3E6D6" />
    </G>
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

/** The ball arcs in from the right, bounces off Pipoca's nose and drops. */
function Ball({ act, size, scale }: { act: Animated.Value; size: number; scale: number }) {
  const at = [0, 0.15, 0.45, 0.7, 0.85, 1];
  const x = act.interpolate({ inputRange: at, outputRange: [70, 50, 0, -10, -20, -20].map((v) => v * scale) });
  const y = act.interpolate({ inputRange: at, outputRange: [-20, -40, -70, -10, -30, 0].map((v) => v * scale) });
  const opacity = act.interpolate({ inputRange: [0, 0.08, 0.85, 1], outputRange: [0, 1, 1, 0] });
  const r = 16 * scale;
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: size / 2 - r,
        top: size / 2 - r,
        width: r * 2,
        height: r * 2,
        opacity,
        transform: [{ translateX: x }, { translateY: y }],
      }}
    >
      <Svg width={r * 2} height={r * 2} viewBox="0 0 32 32">
        <Circle cx={16} cy={16} r={15} fill={YELLOW} />
        <Path d="M3 12 Q16 20 29 12" stroke="#E0A92E" strokeWidth={2.5} fill="none" />
        <Path d="M3 21 Q16 13 29 21" stroke="#E0A92E" strokeWidth={2.5} fill="none" />
      </Svg>
    </Animated.View>
  );
}
