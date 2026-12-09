import Color from 'color';

import { colors } from './colors';

export const getMetaBallColor = (index: number) => new Color(colors.teal).rotate(Math.cos(index) * 15).hex();
