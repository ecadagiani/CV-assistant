import type { MouseEvent, ReactNode } from 'react';

import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import Dialog from 'src/components/Dialog';

import Captures from './Captures';
import ProjectLink from './ProjectLink';
import * as Styled from './styles';
import { useIsCut } from './useIsCut';

type EventCardProps = {
  captures?: readonly string[] | undefined;
  /** What the dialog of the card holds. */
  detail: ReactNode;
  /** The detail says more than the card, apart from the end of its text. */
  hasMore: boolean;
  /** When it took place, in words. */
  period: string;
  projectLink?: string | undefined;
  skills?: readonly string[];
  /** Cut after a few lines. Without it, the title opens the detail. */
  text?: ReactNode;
  title: string;
};

/**
 * An event in a few lines, which a press anywhere opens in a dialog when there is more to read. Its list can set how many
 * lines the text takes, with --event-lines, and keep the skills on one line, with --event-skills: nowrap.
 */
function EventCard({ captures = [], detail, hasMore, period, projectLink, skills = [], text, title }: EventCardProps) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [textRef, isCut] = useIsCut();
  const openerRef = useRef<HTMLButtonElement>(null);
  const canOpen = hasMore || isCut;

  const open = (opener: HTMLElement | null) => {
    // the dialog gives the focus back to what had it: a press gives none to a button in Safari, nor to a card anywhere
    opener?.focus({ preventScroll: true });
    setIsOpen(true);
  };
  const openFromButton = ({ currentTarget }: MouseEvent<HTMLElement>) => {
    open(currentTarget);
  };
  const openFromCard = ({ target }: MouseEvent<HTMLElement>) => {
    // the viewer of the captures is in the card too, for the clicks that come up from it
    const isOnControl = target instanceof Element && target.closest('a, button, dialog');
    const isSelecting = document.getSelection()?.isCollapsed === false;
    if (!isOnControl && !isSelecting) open(openerRef.current);
  };

  const opener = { 'aria-haspopup': 'dialog', onClick: openFromButton, ref: openerRef, type: 'button' } as const;

  return (
    <>
      <Styled.Card $canOpen={canOpen} $isShort={!text} onClick={canOpen ? openFromCard : undefined}>
        <Styled.Period>{period}</Styled.Period>
        <Styled.Title>
          {!text && canOpen ? <Styled.TitleButton {...opener}>{title}</Styled.TitleButton> : title}
        </Styled.Title>
        {text && <Styled.Text ref={textRef}>{text}</Styled.Text>}
        {projectLink && (
          <Styled.Site>
            <ProjectLink href={projectLink} />
          </Styled.Site>
        )}
        {captures.length > 0 && <Captures captures={captures} onShowAll={openFromButton} title={title} />}
        {text && (skills.length > 0 || canOpen) && (
          <Styled.End>
            <Styled.CardSkills>{skills.join('\u00A0· ')}</Styled.CardSkills>
            {canOpen && (
              <Styled.ReadMore {...opener} aria-label={t('read_more_about_x', { event: title })}>
                {t('read more')}
              </Styled.ReadMore>
            )}
          </Styled.End>
        )}
      </Styled.Card>
      {isOpen && (
        <Dialog
          onClose={() => {
            setIsOpen(false);
          }}
          subtitle={period}
          title={title}
        >
          {detail}
        </Dialog>
      )}
    </>
  );
}

export default EventCard;
