import type { KeyboardEvent } from 'react';

import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useTranslation } from 'react-i18next';

import type { SkillCategory } from '@cv-assistant/contract/payloads.ts';

import SkillCard from './SkillCard';
import * as Styled from './styles';
import TurnButtons from './TurnButtons';
import { useCardDrag } from './useCardDrag';

/** The last time the deck turned. */
type Turn = {
  /** How far the visitor had dragged the card, in px: it leaves from there. */
  distance: number;
  /** The card that came to the front. */
  index: number;
  /** 1 to the next card, -1 to the previous one, 0 once the movement is over. */
  step: -1 | 0 | 1;
};

/** The name of a card: its main skill. */
function getTitle({ skills }: SkillCategory): string {
  const items = Object.values(skills).map(({ item }) => item);
  return (items.find(({ highlight }) => highlight) ?? items[0])?.name ?? '';
}

/** The front card leaves to the left, under all the others, and comes back from there. */
function getMotion({ depth, step, total }: { depth: number; step: Turn['step']; total: number }) {
  if (step === 1 && depth === total - 1) return 'leaves';
  if (step === -1 && depth === 0) return 'comes';
  return 'none';
}

/** A deck of cards, one for each category of skills. The cards go round. */
function Skills({ categories }: { categories: readonly SkillCategory[] }) {
  const { t } = useTranslation();
  const [lastTurn, setLastTurn] = useState<Turn>({ distance: 0, index: 0, step: 0 });
  const stackRef = useRef<HTMLDivElement>(null);

  const { index, step } = lastTurn;
  const total = categories.length;
  const canTurn = total > 1;

  const turn = (by: -1 | 1, distance = 0) => {
    if (canTurn) setLastTurn({ distance, index: (index + by + total) % total, step: by });
  };
  const { distance, handlers } = useCardDrag(turn);
  const isDragging = canTurn && distance !== null;

  const turnWithArrows = (event: KeyboardEvent) => {
    if (!canTurn || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return;
    // with another key, an arrow belongs to the browser: it goes back in the history, for example
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    const isInCard = stackRef.current?.contains(document.activeElement);
    // at once: the card that leaves becomes inert, and the one that comes takes its focus
    flushSync(() => {
      turn(event.key === 'ArrowRight' ? 1 : -1);
    });
    if (isInCard) stackRef.current?.querySelector<HTMLElement>('article:not([inert]) button')?.focus();
  };

  return (
    <Styled.Deck
      $isDragging={isDragging}
      aria-label={t('Skills')}
      aria-roledescription={t('set of cards')}
      onKeyDown={turnWithArrows}
    >
      {canTurn && <TurnButtons index={index} onTurn={turn} titles={categories.map(getTitle)} />}
      <Styled.Stack {...handlers} ref={stackRef}>
        {categories.map((category, cardIndex) => {
          const depth = (cardIndex - index + total) % total;
          const isDragged = isDragging && depth === 0;
          const title = getTitle(category);
          return (
            <Styled.Card
              $depth={depth}
              $isDragged={isDragged}
              $motion={getMotion({ depth, step, total })}
              $showsContent={depth === 0 || (isDragging && depth === 1)}
              aria-label={title}
              inert={depth !== 0}
              key={category.key}
              onAnimationEnd={({ currentTarget, target }) => {
                // a card that comes has no transition: it needs it again, to return from a short drag
                if (target === currentTarget) setLastTurn((turned) => ({ ...turned, step: 0 }));
              }}
              style={{ '--distance': `${isDragged ? distance : lastTurn.distance}px` }}
            >
              <SkillCard category={category} title={title} />
            </Styled.Card>
          );
        })}
      </Styled.Stack>
    </Styled.Deck>
  );
}

export default Skills;
