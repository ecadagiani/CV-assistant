import type { RefObject } from 'react';

import { useLayoutEffect, useRef, useState } from 'react';

import { observeSizes } from 'src/utils/observeSizes';

import type { CardSize } from './placeCards';

const isSame = (a: ReadonlyMap<string, CardSize>, b: ReadonlyMap<string, CardSize>) =>
  a.size === b.size &&
  [...a].every(([id, { dateMiddle, height }]) => {
    const other = b.get(id);
    return other?.height === height && other.dateMiddle === dateMiddle;
  });

/** The date is the first line of a card. */
function measure(card: HTMLElement): CardSize {
  const date = card.querySelector('p');
  const lineHeight = date ? parseFloat(getComputedStyle(date).lineHeight) || 0 : 0;
  return { dateMiddle: Math.round((date?.offsetTop ?? 0) + lineHeight / 2), height: card.offsetHeight };
}

/**
 * The sizes of the cards of a list, by the `data-id` of its children: known before the first paint, then kept up to date
 * while the page or its font changes on the screen. `cardsKey` changes with the cards.
 */
export function useCardSizes(cardsKey: string): [RefObject<HTMLOListElement | null>, ReadonlyMap<string, CardSize>] {
  const listRef = useRef<HTMLOListElement>(null);
  const [sizes, setSizes] = useState<ReadonlyMap<string, CardSize>>(new Map());

  useLayoutEffect(
    function followCardSizes() {
      const cards = [...(listRef.current?.children ?? [])].filter((card) => card instanceof HTMLElement);
      const update = () => {
        // on paper the cards follow each other without a place, and their order stays the one of the screen
        if (window.matchMedia('print').matches) return;
        const measured = new Map(cards.map((card) => [card.dataset['id'] ?? '', measure(card)]));
        setSizes((current) => (isSame(current, measured) ? current : measured));
      };
      update();
      return observeSizes(cards, update);
    },
    [cardsKey],
  );

  return [listRef, sizes];
}
