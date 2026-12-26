/** jsdom has no modal dialogs: these ones open and close, no more. The browser tests check the focus and Escape. */
import { act } from '@testing-library/react';

export function installModalDialogs(): void {
  Object.assign(HTMLDialogElement.prototype, {
    close(this: HTMLDialogElement) {
      if (!this.open) return;
      this.open = false;
      // later, as in a browser: the dialog can be open again when it is told that it was closed
      setTimeout(() => {
        act(() => {
          this.dispatchEvent(new Event('close'));
        });
      });
    },
    showModal(this: HTMLDialogElement) {
      this.open = true;
    },
  });
}
