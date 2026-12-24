import type { KeyboardEvent } from 'react';

import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useTranslation } from 'react-i18next';

import type { SkillCategory } from '@cv-assistant/contract/payloads.ts';

import HiddenText from 'src/components/HiddenText';

import SkillCard from './SkillCard';
import * as Styled from './styles';
import { useCardDrag } from './useCardDrag';

/** The last time the deck turned. */
type Turn = {
  /** How far the card was pulled when the visitor let it go, in px: its movement starts there. 0 without a pull. */
  distance: number;
  /** The front card. */
  index: number;
  /**
   * 1 to the next card, -1 to the previous one, and 0 once the movement is over: a card that comes has no transition, and
   * gets it back then, to return from a short pull.
   */
  step: -1 | 0 | 1;
};

/** The name of a card: its main skill. */
function getTitle({ skills }: SkillCategory): string {
  const items = Object.values(skills).map(({ item }) => item);
  return (items.find(({ highlight }) => highlight) ?? items[0])?.name ?? '';
}

/** A deck of cards, one for each category of skills. The cards go round. */
function Skills({ categories }: { categories: readonly SkillCategory[] }) {
  const { t } = useTranslation();
  const [{ distance: startDistance, index, step }, setTurn] = useState<Turn>({ distance: 0, index: 0, step: 0 });
  const stackRef = useRef<HTMLDivElement>(null);

  const total = categories.length;
  const titles = categories.map(getTitle);
  const indexAt = (by: number) => (index + by + total) % total;
  const canTurn = total > 1;

  const turn = (by: -1 | 1, distance = 0) => {
    if (canTurn) setTurn({ distance, index: indexAt(by), step: by });
  };
  const { distance, handlers } = useCardDrag(turn);
  const isPulling = canTurn && distance !== null;

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    // with another key, an arrow belongs to the browser: it goes back in the history, for example
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    const isInCard = stackRef.current?.contains(document.activeElement);
    const by = event.key === 'ArrowRight' ? 1 : -1;
    // the card that leaves cannot keep the focus: the one that comes takes it at once
    flushSync(() => {
      turn(by);
    });
    if (isInCard) stackRef.current?.children[indexAt(by)]?.querySelector('button')?.focus();
  };

  return (
    <Styled.Deck
      $isDragging={isPulling}
      aria-label={t('Skills')}
      aria-roledescription={t('set of cards')}
      onKeyDown={handleKeyDown}
    >
      {canTurn && (
        <Styled.Turns>
          <Styled.TurnButton
            glyph="previous"
            label={t('previous_card_x', { title: titles[indexAt(-1)] })}
            onClick={() => {
              turn(-1);
            }}
          />
          <Styled.Count aria-live="polite">
            <span aria-hidden="true">
              {index + 1}/{total}
            </span>
            <HiddenText>{t('card_x_of_x', { position: index + 1, title: titles[index], total })}</HiddenText>
          </Styled.Count>
          <Styled.TurnButton
            glyph="next"
            label={t('next_card_x', { title: titles[indexAt(1)] })}
            onClick={() => {
              turn(1);
            }}
          />
        </Styled.Turns>
      )}
      <Styled.Stack {...handlers} ref={stackRef}>
        {categories.map((category, cardIndex) => {
          const depth = (cardIndex - index + total) % total;
          const isPulled = isPulling && depth === 0;
          let motion: 'comes' | 'leaves' | 'none' = 'none';
          if (step === 1 && depth === total - 1) motion = 'leaves';
          if (step === -1 && depth === 0) motion = 'comes';
          return (
            <Styled.Card
              $depth={depth}
              $isPulled={isPulled}
              $motion={motion}
              $showsContent={depth === 0 || (isPulling && depth === 1)}
              aria-label={titles[cardIndex]}
              inert={depth !== 0}
              key={category.key}
              onAnimationEnd={() => {
                setTurn((lastTurn) => ({ ...lastTurn, step: 0 }));
              }}
              style={{ '--distance': `${isPulled ? distance : startDistance}px` }}
            >
              <SkillCard category={category} title={titles[cardIndex] ?? ''} />
            </Styled.Card>
          );
        })}
      </Styled.Stack>
    </Styled.Deck>
  );
}

export default Skills;
