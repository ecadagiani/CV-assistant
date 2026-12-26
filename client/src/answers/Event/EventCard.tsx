import type { MouseEvent } from 'react';

import { useRef } from 'react';
import { useTranslation } from 'react-i18next';

import type { TimelineEvent } from '@cv-assistant/contract/payloads.ts';

import { useDialogState } from 'src/ui/Dialog/useDialogState';
import PlainMarkdown from 'src/ui/Markdown/PlainMarkdown';

import Captures from './Captures';
import { getCardSkills, hasMoreThanCard } from './cardContent';
import * as Styled from './cardStyles';
import EventDialog from './EventDialog';
import ProjectLink from './ProjectLink';
import { useIsCut } from './useIsCut';

type EventCardProps = {
  event: TimelineEvent;
  /** For a list, where all the cards are about as tall: the site and the screenshots are left to the dialog. */
  isCompact?: boolean;
  periodText: string;
};

/** An event in a few lines. A press anywhere on the card opens the dialog, when it has more to say. */
function EventCard({ event, isCompact = false, periodText }: EventCardProps) {
  const { t } = useTranslation();
  const dialog = useDialogState();
  const [textRef, isCut] = useIsCut();
  const readMoreRef = useRef<HTMLButtonElement>(null);

  const { captures = [], projectLink, summarizedText, text, title } = event;
  const skills = getCardSkills(event);
  const canOpen = isCut || hasMoreThanCard(event, { isCompact });

  const openFromButton = ({ currentTarget }: MouseEvent<HTMLElement>) => {
    dialog.open(currentTarget);
  };
  const openFromCard = ({ target }: MouseEvent<HTMLElement>) => {
    // React also bubbles the presses inside the screenshot viewer up to the card
    const isOnControl = target instanceof Element && target.closest('a, button, dialog');
    const isSelectingText = document.getSelection()?.isCollapsed === false;
    if (!isOnControl && !isSelectingText) dialog.open(readMoreRef.current);
  };

  return (
    <>
      <Styled.Card $canOpen={canOpen} onClick={canOpen ? openFromCard : undefined}>
        {/* data-date: the line of the timeline arrives at this date, measured by Timeline/useItemSizes.ts */}
        <Styled.Period data-date>{periodText}</Styled.Period>
        <Styled.Title>{title}</Styled.Title>
        <Styled.Text $isCompact={isCompact} ref={textRef}>
          <PlainMarkdown text={summarizedText ?? text} />
        </Styled.Text>
        {!isCompact && projectLink && (
          <Styled.Site>
            <ProjectLink href={projectLink} />
          </Styled.Site>
        )}
        {!isCompact && captures.length > 0 && (
          <Captures captures={captures} eventTitle={title} onShowAll={openFromButton} />
        )}
        {(skills || canOpen) && (
          <Styled.Footer>
            <Styled.Skills $isCompact={isCompact}>{skills}</Styled.Skills>
            {canOpen && (
              <Styled.ReadMore
                aria-haspopup="dialog"
                aria-label={t('read_more_about_x', { event: title })}
                onClick={openFromButton}
                ref={readMoreRef}
                type="button"
              >
                {t('read more')}
              </Styled.ReadMore>
            )}
          </Styled.Footer>
        )}
      </Styled.Card>
      {dialog.isOpen && <EventDialog event={event} onClose={dialog.close} periodText={periodText} />}
    </>
  );
}

export default EventCard;
