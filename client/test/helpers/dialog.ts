/**
 * The modal dialogs, which jsdom does not have: enough of them for a dialog to open and to close. test/setup.ts installs
 * them. The focus, Escape and the page behind the dialog belong to the browser: the browser tests check them.
 */
import { act } from '@testing-library/react';

export function installModalDialogs(): void {
  Object.assign(HTMLDialogElement.prototype, {
    close(this: HTMLDialogElement) {
      if (!this.open) return;
      this.open = false;
      // later, as in a browser: the dialog may be open again when its listeners learn that it was closed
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
