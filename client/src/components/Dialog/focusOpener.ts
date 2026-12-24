/**
 * Gives the focus to the button that opens a dialog, just before it does: a dialog that closes gives the focus back to
 * what had it, and a press gives none to a button in Safari, nor in any browser to what is not a control, such as a card.
 */
export function focusOpener(opener: HTMLElement | null): void {
  opener?.focus({ preventScroll: true });
}
