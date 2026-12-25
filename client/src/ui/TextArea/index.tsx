import type { ComponentPropsWithRef, KeyboardEvent } from 'react';

import { isComposing, isScreenKeyboardOpen } from 'src/utils/keyboard';

import * as Styled from './styles';

type TextAreaProps = {
  /** Called when Enter is pressed alone. With Shift, Ctrl or Alt, or without onEnter, Enter inserts a line break. */
  onEnter?: (() => void) | undefined;
} & Omit<ComponentPropsWithRef<'textarea'>, 'onKeyDown'>;

/** For Ctrl+Enter and Alt+Enter, for which no browser inserts a line break by itself. */
function insertLineBreak(): void {
  // eslint-disable-next-line @typescript-eslint/no-deprecated -- nothing else writes in a field as a key does: the visitor can undo the line break, and a full field refuses it
  document.execCommand('insertText', false, '\n');
}

/** A field as tall as its text, up to the `max-height` of its style. */
function TextArea({ onEnter, rows = 1, ...props }: TextAreaProps) {
  const interpretEnter = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (!onEnter || event.key !== 'Enter' || isComposing(event.nativeEvent)) return;
    // the keyboard of an iPhone turns Shift on by itself at the start of a sentence: Shift does not count there
    if (event.shiftKey && !isScreenKeyboardOpen()) return;
    event.preventDefault();
    if (event.ctrlKey || event.altKey) insertLineBreak();
    else onEnter();
  };

  return <Styled.TextArea {...props} onKeyDown={interpretEnter} rows={rows} />;
}

export default TextArea;
