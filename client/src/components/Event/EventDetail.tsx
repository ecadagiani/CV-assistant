import { useTranslation } from 'react-i18next';

import type { TimelineEvent } from '@cv-assistant/contract/payloads.ts';

import Markdown from 'src/components/Markdown';

import Captures from './Captures';
import * as Styled from './detailStyles';
import { splitSkills } from './eventContent';
import ProjectLink from './ProjectLink';
import Shares from './Shares';

type EventDetailProps = {
  event: TimelineEvent;
  /** The level of its headings, under the title of the event. */
  headingAs?: 'h3' | 'h4';
};

/** All that is known of an event, except its title and its date. */
function EventDetail({ event, headingAs = 'h3' }: EventDetailProps) {
  const { t } = useTranslation();
  const { captures = [], projectLink, text, title } = event;
  const { names, shares } = splitSkills(event);

  return (
    <>
      <Markdown text={text} />
      {projectLink && (
        <p>
          <ProjectLink href={projectLink} />
        </p>
      )}
      {shares.length > 0 && (
        <Styled.Section>
          <Styled.Heading as={headingAs}>{t('Share of the work')}</Styled.Heading>
          <Shares skills={shares} />
        </Styled.Section>
      )}
      {names.length > 0 && <Styled.Skills>{names.join('\u00A0· ')}</Styled.Skills>}
      {captures.length > 0 && (
        <Styled.Section>
          <Styled.Heading as={headingAs}>{t('Captures')}</Styled.Heading>
          <Captures captures={captures} title={title} />
        </Styled.Section>
      )}
    </>
  );
}

export default EventDetail;
