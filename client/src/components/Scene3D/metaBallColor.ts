import Color from 'color';

import { colors } from 'src/styles/colors';

export const getMetaBallColor = (index: number) => new Color(colors.teal).rotate(Math.cos(index) * 15).hex();
