import type { ColorScheme } from 'src/constants/theme';
import type { HeadPalette } from 'src/headEngine/types';

type Scene = Pick<HeadPalette, 'room' | 'roomShade'>;
type Drawing = Omit<HeadPalette, keyof Scene>;

// The wall is the one of tokens.css, which stands behind the text where no image is drawn. A head above the text shares
// its room with it: the wall is darker in dark, and the shade is lighter in light, for the ceiling to leave a contrast of
// 4.5 to the small letters of the top line.
const SCENES: Record<'side' | 'stacked', Record<ColorScheme, Scene>> = {
  side: { dark: { room: '#44464c', roomShade: '#15161a' }, light: { room: '#e4e5e7', roomShade: '#b4b7bb' } },
  stacked: { dark: { room: '#35363a', roomShade: '#101113' }, light: { room: '#e4e5e7', roomShade: '#bcbfc3' } },
};

const DRAWINGS: Record<ColorScheme, Drawing> = {
  dark: { accent: '#ff2a1f', head: '#ece9e2', headShade: '#1a1a1e', line: '#08080a' },
  light: { accent: '#c4140a', head: '#ffffff', headShade: '#3e4249', line: '#2b2e33' },
};

/** The head without a connection: halfway to the wall. In light, an even mix would flatten it: its shadows stay darker. */
const DIMMED_DRAWINGS: Record<ColorScheme, Drawing> = {
  dark: { accent: '#ff2a1f', head: '#989897', headShade: '#2f3035', line: '#26272b' },
  light: { accent: '#c4140a', head: '#f4f5f6', headShade: '#a3a6ac', line: '#8f9298' },
};

type Look = {
  /** The connection is lost. Nothing else dims the head: its colors never depend on what the visitor reads. */
  isDimmed: boolean;
  /** The head stands beside the text, not above it. */
  isSide: boolean;
  scheme: ColorScheme;
};

/** The colors of the head and of its room, for the renderer, which cannot read the ones of the page. */
export function headPalette({ isDimmed, isSide, scheme }: Look): HeadPalette {
  const drawings = isDimmed ? DIMMED_DRAWINGS : DRAWINGS;
  return { ...drawings[scheme], ...SCENES[isSide ? 'side' : 'stacked'][scheme] };
}
