/** What the page and the head tell each other. Types only, so any part of the client may import them. */

export type Point = { x: number; y: number };

export type Rect = { height: number; width: number } & Point;

/** What the page is doing. Speaking is not listed: the engine decides when it speaks. */
export type PageActivity = 'idle' | 'listening' | 'off' | 'reading' | 'thinking';

export type Speech = {
  /** The same while a streamed answer grows: the head keeps talking, with the new letters. */
  id: string;
  /** The page welcomes the visitor: the head only says a short hello. */
  isGreeting: boolean;
  text: string;
};

/**
 * The space that the layout gives to the head, and the width of the canvas when it was measured: a phone that turns
 * resizes the canvas one frame before the page is measured again.
 */
export type Slot = { canvasWidth: number } & Rect;

/** In CSS pixels, from the top left corner of the canvas. */
export type HeadPlaces = {
  /** Where the visitor writes. */
  caret: Point;
  /** Null when the layout has no space for the head: it leaves, and the engine sleeps. */
  slot: null | Slot;
  /** What the visitor reads. */
  text: Point;
};

export type HeadPalette = Record<'accent' | 'head' | 'headShade' | 'line' | 'room' | 'roomShade', `#${string}`>;

export type HeadInput = {
  activity: PageActivity;
  /** No movement: the visitor froze the face, or asks for reduced motion. */
  isStill: boolean;
  palette: HeadPalette;
  places: HeadPlaces;
  speech: null | Speech;
};

export type HeadEngine = {
  destroy: () => void;
  update: (input: HeadInput) => void;
};

/** The `data-activity` that the engine gives to its host with each image. `flat` is the head without WebGL2. */
export type HeadActivity = 'flat' | 'speaking' | PageActivity;
