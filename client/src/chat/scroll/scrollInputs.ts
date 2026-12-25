/** What a visitor can scroll with. A drag of the scrollbar starts with a pointerdown. */
const SCROLL_INPUTS = ['wheel', 'touchmove', 'pointerdown', 'keydown'];

/** Calls onInput when the visitor does something that can scroll the list. */
export function listenToScrollInputs(list: HTMLElement, onInput: () => void, signal: AbortSignal): void {
  const onEvent = (event: Event) => {
    const { target } = event;
    // the keys go to the body while nothing has the focus
    const isForList = target instanceof Node && (list.contains(target) || target.contains(list));
    // Tab can move the focus into the list from anywhere: the browser then scrolls to the focused element
    const isTab = event instanceof KeyboardEvent && event.key === 'Tab';
    if (isForList || isTab) onInput();
  };
  for (const input of SCROLL_INPUTS) document.addEventListener(input, onEvent, { passive: true, signal });
}
