/** The signs of the interface, named after what they mean. Each one is a character of the font. */
export const GLYPHS = {
  close: '×',
  down: '↓',
  external: '↗',
  fold: '−',
  menu: '≡',
  next: '→',
  previous: '←',
  prompt: '>',
  restart: '↻',
  send: '↵',
  skip: '⋮',
  unfold: '+',
} as const;

export type GlyphName = keyof typeof GLYPHS;
