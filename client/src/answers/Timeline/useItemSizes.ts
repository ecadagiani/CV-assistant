import type { RefObject } from 'react';

import { useLayoutEffect, useRef, useState } from 'react';

import { observeSizes } from 'src/utils/observeSizes';

import type { ItemSize } from './placeItems';

type ItemSizes = ReadonlyMap<string, ItemSize>;

const areSame = (a: ItemSizes, b: ItemSizes) =>
  a.size === b.size &&
  [...a].every(([id, { dateMiddle, height }]) => {
    const other = b.get(id);
    return other?.height === height && other.dateMiddle === dateMiddle;
  });

/** A list of steps has several dates: its line arrives at the first one. */
function measure(item: HTMLElement): ItemSize {
  const date = item.querySelector('[data-date]');
  if (!date) return { dateMiddle: 0, height: item.offsetHeight };
  const lineHeight = parseFloat(getComputedStyle(date).lineHeight) || 0;
  const dateTop = date.getBoundingClientRect().top - item.getBoundingClientRect().top;
  return { dateMiddle: Math.round(dateTop + lineHeight / 2), height: item.offsetHeight };
}

/** The sizes of the items of a list, by the `data-id` of its children: known before the first paint, then kept up to date. */
export function useItemSizes(items: readonly { id: string }[]): [RefObject<HTMLOListElement | null>, ItemSizes] {
  const listRef = useRef<HTMLOListElement>(null);
  const [sizes, setSizes] = useState<ItemSizes>(new Map());
  const itemsKey = items.map(({ id }) => id).join(' ');

  useLayoutEffect(
    function followItemSizes() {
      const elements = [...(listRef.current?.children ?? [])].filter((child) => child instanceof HTMLElement);
      const update = () => {
        // the printed list has no layout of its own: it keeps the order of the screen
        if (window.matchMedia('print').matches) return;
        const measured = new Map(elements.map((element) => [element.dataset['id'] ?? '', measure(element)]));
        setSizes((current) => (areSame(current, measured) ? current : measured));
      };
      update();
      return observeSizes(elements, update);
    },
    [itemsKey],
  );

  return [listRef, sizes];
}
