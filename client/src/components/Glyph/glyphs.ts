/** The signs that the interface draws: characters of the font of the page, named by what they mean. */
export const GLYPHS = {
  checked: '✓',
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
