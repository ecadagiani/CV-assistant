import type { ComponentPropsWithRef, KeyboardEvent } from 'react';

import { isComposing, isScreenKeyboardOpen } from 'src/utils/keyboard';

import * as Styled from './styles';

type TextAreaProps = {
  /**
   * Enter alone calls it: with Shift, Ctrl or Alt, it makes a line. The key of a touch screen always calls it.
   * Without onEnter, the browser has every Enter.
   */
  onEnter?: (() => void) | undefined;
} & Omit<ComponentPropsWithRef<'textarea'>, 'onKeyDown'>;

/** Only Shift and Enter makes a line by itself in every browser. */
function insertLine(): void {
  // eslint-disable-next-line @typescript-eslint/no-deprecated -- nothing else writes in a field as a key does: the visitor can undo the line, and the field refuses it once full
  document.execCommand('insertText', false, '\n');
}

/** A field as high as its text, up to the `max-height` of its style. */
function TextArea({ onEnter, rows = 1, ...props }: TextAreaProps) {
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (!onEnter || event.key !== 'Enter' || isComposing(event.nativeEvent)) return;
    // at the start of a sentence, an iPhone turns the Shift of its screen on by itself: its Enter comes as if it were held
    if (event.shiftKey && !isScreenKeyboardOpen()) return;
    event.preventDefault();
    if (event.ctrlKey || event.altKey) insertLine();
    else onEnter();
  };

  return <Styled.TextArea {...props} onKeyDown={onKeyDown} rows={rows} />;
}

export default TextArea;
