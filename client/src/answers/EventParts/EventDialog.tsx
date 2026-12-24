import { useTranslation } from 'react-i18next';

import type { TimelineEvent } from '@cv-assistant/contract/payloads.ts';

import Dialog from 'src/ui/Dialog';
import Markdown from 'src/ui/Markdown';

import Captures from './Captures';
import { splitSkills } from './cardContent';
import * as Styled from './dialogStyles';
import ProjectLink from './ProjectLink';
import Shares from './Shares';

type EventDialogProps = {
  event: TimelineEvent;
  onClose: () => void;
  /** When it took place, in words. */
  periodText: string;
};

/** Everything about an event, over the page. */
function EventDialog({ event, onClose, periodText }: EventDialogProps) {
  const { t } = useTranslation();
  const { captures = [], projectLink, text, title } = event;
  const { detailed, otherNames } = splitSkills(event);

  return (
    <Dialog onClose={onClose} subtitle={periodText} title={title}>
      <Markdown text={text} />
      {projectLink && (
        <p>
          <ProjectLink href={projectLink} />
        </p>
      )}
      {detailed.length > 0 && (
        <Styled.Section>
          <Styled.Heading>{t('Share of the work')}</Styled.Heading>
          <Shares skills={detailed} />
        </Styled.Section>
      )}
      {otherNames && <Styled.OtherSkills>{otherNames}</Styled.OtherSkills>}
      {captures.length > 0 && (
        <Styled.Section>
          <Styled.Heading>{t('Captures')}</Styled.Heading>
          <Captures captures={captures} title={title} />
        </Styled.Section>
      )}
    </Dialog>
  );
}

export default EventDialog;
