export const colors = {
  bg: '#F6F3E9',
  card: '#FFFDF7',
  ink: '#242A21',
  muted: '#555B4E',
  subtle: '#4A5347',
  primary: '#385540',
  primaryDark: '#2C4534',
  primarySoft: '#E2EBDD',
  iconFill: '#CBDCC8',
  alert: '#E0522B',
  yellow: '#FFD25A',
  yellowSoft: '#F5E6BA',
  orangeSoft: '#F9E1D6',
  blueSoft: '#DFEBF2',
  greenSoft: '#DFEBD9',
  purpleSoft: '#EBE4F4',
  green: '#1E6B43',
  warn: '#8A4B00',
  border: '#E2DED0',
  line: '#EEEBE0',
  locked: '#ECEBE3',
};

export const sceneColors = {
  day: {
    surface: '#FFFDF4F5', border: '#E9E2CF', ink: colors.ink, muted: colors.muted,
    selected: colors.greenSoft, selectedInk: colors.primaryDark, progress: '#527454',
    track: '#DDE1D3', warning: '#A33A12', partial: '#99742E', icon: colors.card,
  },
  night: {
    surface: '#27283BF5', border: '#666277', ink: '#FFF8EB', muted: '#E5DDEB',
    selected: '#CCD5B7', selectedInk: '#253326', progress: '#BDCEA0',
    track: '#525569', warning: '#FFD4AF', partial: '#E8BA75', icon: '#FFF7E6',
  },
};

export type SceneColors = (typeof sceneColors)[keyof typeof sceneColors];

export const fonts = {
  display: 'Fredoka_600SemiBold',
  body: 'Nunito_400Regular',
  bold: 'Nunito_700Bold',
  black: 'Nunito_800ExtraBold',
};

export const radius = { sm: 14, md: 20, lg: 28 };
