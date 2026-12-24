import type { ComponentPropsWithRef, KeyboardEvent } from 'react';

import { isComposing, isScreenKeyboardOpen } from 'src/utils/keyboard';

import * as Styled from './styles';

type TextAreaProps = {
  /** Called when Enter is pressed alone: with Shift, Ctrl or Alt, it makes a line. Without onEnter, it always does. */
  onEnter?: (() => void) | undefined;
} & Omit<ComponentPropsWithRef<'textarea'>, 'onKeyDown'>;

/** For Ctrl+Enter and Alt+Enter: no browser makes a line for them by itself. */
function insertLine(): void {
  // eslint-disable-next-line @typescript-eslint/no-deprecated -- nothing else writes in a field as a key does: the visitor can undo the line, and the field refuses it once full
  document.execCommand('insertText', false, '\n');
}

/** A field as high as its text, up to the `max-height` of its style. */
function TextArea({ onEnter, rows = 1, ...props }: TextAreaProps) {
  const interpretEnter = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (!onEnter || event.key !== 'Enter' || isComposing(event.nativeEvent)) return;
    // the keyboard of an iPhone turns Shift on by itself at the start of a sentence: on a screen, Shift does not count
    if (event.shiftKey && !isScreenKeyboardOpen()) return;
    event.preventDefault();
    if (event.ctrlKey || event.altKey) insertLine();
    else onEnter();
  };

  return <Styled.TextArea {...props} onKeyDown={interpretEnter} rows={rows} />;
}

export default TextArea;
