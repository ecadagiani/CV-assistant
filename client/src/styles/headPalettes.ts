import type { ColorScheme } from 'src/constants/theme';
import type { HeadPalette } from 'src/headEngine/types';

type Scene = Pick<HeadPalette, 'room' | 'roomShade'>;
type Drawing = Omit<HeadPalette, keyof Scene>;

// `room` is the --wall of tokens.css, which the page paints until the image is there: scripts/checkTokens.ts compares
// the two. When the page is stacked, the walls are also behind the text, whose small letters need a contrast of 4.5.
const SCENES: Record<'side' | 'stacked', Record<ColorScheme, Scene>> = {
  side: { dark: { room: '#44464c', roomShade: '#15161a' }, light: { room: '#e4e5e7', roomShade: '#b4b7bb' } },
  stacked: { dark: { room: '#35363a', roomShade: '#101113' }, light: { room: '#e4e5e7', roomShade: '#bcbfc3' } },
};

const DRAWINGS: Record<ColorScheme, Drawing> = {
  dark: { accent: '#ff2a1f', head: '#ece9e2', headShade: '#1a1a1e', line: '#08080a' },
  light: { accent: '#c4140a', head: '#ffffff', headShade: '#3e4249', line: '#2b2e33' },
};

/** Halfway to the wall. In light, the shadows stay darker than halfway: an even mix would flatten the head. */
const DIMMED_DRAWINGS: Record<ColorScheme, Drawing> = {
  dark: { accent: '#ff2a1f', head: '#989897', headShade: '#2f3035', line: '#26272b' },
  light: { accent: '#c4140a', head: '#f4f5f6', headShade: '#a3a6ac', line: '#8f9298' },
};

type Look = {
  /** The connection is lost. Nothing else dims the head, whatever the visitor reads. */
  isDimmed: boolean;
  /** Beside the text, not above it. */
  isSide: boolean;
  scheme: ColorScheme;
};

/** The colors of the head and of its room, for the renderer, which cannot read CSS. */
export function headPalette({ isDimmed, isSide, scheme }: Look): HeadPalette {
  const drawings = isDimmed ? DIMMED_DRAWINGS : DRAWINGS;
  return { ...drawings[scheme], ...SCENES[isSide ? 'side' : 'stacked'][scheme] };
}
