import type { RefObject } from 'react';

import { useLayoutEffect, useRef, useState } from 'react';

import { observeSizes } from 'src/utils/observeSizes';

import type { ItemSize } from './placeItems';

const isSame = (a: ReadonlyMap<string, ItemSize>, b: ReadonlyMap<string, ItemSize>) =>
  a.size === b.size &&
  [...a].every(([id, { dateMiddle, height }]) => {
    const other = b.get(id);
    return other?.height === height && other.dateMiddle === dateMiddle;
  });

/** The date of a card is its first line, and the one of a list stands in its first step. */
function measure(item: HTMLElement): ItemSize {
  const date = item.querySelector('p, [data-date]');
  if (!date) return { dateMiddle: 0, height: item.offsetHeight };
  const lineHeight = parseFloat(getComputedStyle(date).lineHeight) || 0;
  const dateTop = date.getBoundingClientRect().top - item.getBoundingClientRect().top;
  return { dateMiddle: Math.round(dateTop + lineHeight / 2), height: item.offsetHeight };
}

/**
 * The sizes of the items of a list, by the `data-id` of its children: known before the first paint, then kept up to date
 * while the page or its font changes on the screen. `itemsKey` changes with the items.
 */
export function useItemSizes(itemsKey: string): [RefObject<HTMLOListElement | null>, ReadonlyMap<string, ItemSize>] {
  const listRef = useRef<HTMLOListElement>(null);
  const [sizes, setSizes] = useState<ReadonlyMap<string, ItemSize>>(new Map());

  useLayoutEffect(
    function followItemSizes() {
      const items = [...(listRef.current?.children ?? [])].filter((item) => item instanceof HTMLElement);
      const update = () => {
        // on paper the items follow each other without a place, and their order stays the one of the screen
        if (window.matchMedia('print').matches) return;
        const measured = new Map(items.map((item) => [item.dataset['id'] ?? '', measure(item)]));
        setSizes((current) => (isSame(current, measured) ? current : measured));
      };
      update();
      return observeSizes(items, update);
    },
    [itemsKey],
  );

  return [listRef, sizes];
}
