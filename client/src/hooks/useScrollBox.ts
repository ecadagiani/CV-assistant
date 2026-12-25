import { useOverflow } from './useOverflow';

/**
 * Lets the keyboard scroll a box: the keys only scroll what has the focus. `boxProps` give the box a name and make it
 * focusable, while there is something to scroll to. `contentRef` goes to its only child.
 */
export function useScrollBox(name: string, role: 'group' | 'region') {
  const [contentRef, isScrollable] = useOverflow();
  return {
    boxProps: isScrollable && ({ 'aria-label': name, role, tabIndex: 0 } as const),
    contentRef,
  };
}
