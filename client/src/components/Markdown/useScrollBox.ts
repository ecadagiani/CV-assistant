import { useOverflow } from 'src/hooks/useOverflow';

/**
 * What a box needs to scroll sideways a content that can be wider than it: a ref for this content, its only child, and
 * the attributes of the box. While there is something to scroll to, it has a name and the focus, for the keyboard.
 */
export function useScrollBox(name: string) {
  const [contentRef, isScrollable] = useOverflow();
  return {
    boxProps: isScrollable && ({ 'aria-label': name, role: 'group', tabIndex: 0 } as const),
    contentRef,
  };
}
