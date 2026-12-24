/** What the page and the engine of the head say to each other. Types only: any part of the client may import them. */

export type Point = { x: number; y: number };

export type Rect = { height: number; width: number } & Point;

/** What the page is doing, as the head understands it. Speaking is not in the list: the engine knows when it speaks. */
export type PageActivity = 'idle' | 'listening' | 'off' | 'reading' | 'thinking';

/** A text to say. A streamed answer keeps its id while its text grows: the engine goes on with the new letters. */
export type Speech = {
  id: string;
  /** The text that welcomes the visitor: the head says hello in its place. */
  isGreeting: boolean;
  /** As the visitor reads it. */
  text: string;
};

/**
 * The place that the page gives to the head, and the width of the canvas that it belongs to. The page measures it again a
 * frame after the canvas has changed, when a phone turns for example.
 */
export type Slot = { canvasWidth: number } & Rect;

/** Where things are, in CSS pixels from the top left corner of the canvas. */
export type HeadPlaces = {
  /** Where the visitor writes. */
  caret: Point;
  /** The place given to the head; null when the layout gives it none, and the engine sleeps. */
  slot: null | Slot;
  /** The answer that the visitor reads. */
  text: Point;
};

export type HeadPalette = Record<'accent' | 'head' | 'headShade' | 'line' | 'room' | 'roomShade', `#${string}`>;

export type HeadInput = {
  activity: PageActivity;
  /** No movement: the visitor froze the face or asks for reduced motion. */
  isCalm: boolean;
  palette: HeadPalette;
  places: HeadPlaces;
  speech: null | Speech;
};

/** What the head gives to the element that hosts it. */
export type HeadEngine = {
  /** Stops the loop, removes the listeners and the canvases, releases the graphics context. */
  destroy: () => void;
  /** Says what the page is doing. An equal value changes nothing. */
  update: (input: HeadInput) => void;
};

/** What the host shows, written by the engine in its `data-activity` once an image is drawn. */
export type HeadActivity = 'speaking' | 'still' | PageActivity;
