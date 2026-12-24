import { useOverflow } from './useOverflow';

/**
 * What a box needs to scroll a content that can be larger than it: a ref for this content, its only child, and the
 * attributes of the box. While there is something to scroll to, it has a name and the focus: the keyboard scrolls what
 * has the focus.
 */
export function useScrollBox(name: string, role: 'group' | 'region') {
  const [contentRef, isScrollable] = useOverflow();
  return {
    boxProps: isScrollable && ({ 'aria-label': name, role, tabIndex: 0 } as const),
    contentRef,
  };
}
