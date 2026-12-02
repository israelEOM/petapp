import type { ImageSourcePropType } from 'react-native';

import type { SceneId } from '@/lib/scenes';

/* eslint-disable @typescript-eslint/no-require-imports */
export const SCENE_IMAGE: Record<SceneId, ImageSourcePropType> = {
  quintal: require('../../assets/scenes/quintal.jpg'),
  sala: require('../../assets/scenes/sala.jpg'),
  parque: require('../../assets/scenes/parque.jpg'),
  praia: require('../../assets/scenes/praia.jpg'),
  neve: require('../../assets/scenes/neve.jpg'),
};
