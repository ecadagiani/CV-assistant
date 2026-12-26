/** How far a pointer goes sideways, in px, to turn a picture or a card: less is a press that slipped. */
const TURN_DISTANCE = 56;

/** Where a drag leads: 1 to the next one, when it goes to the left, -1 to the previous one, 0 when it is too short. */
export function getDragStep(across: number): -1 | 0 | 1 {
  if (Math.abs(across) <= TURN_DISTANCE) return 0;
  return across < 0 ? 1 : -1;
}
