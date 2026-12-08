import OpenIcon from 'src/assets/icons/open.svg?react';
import EventDescription from 'src/components/MessageEvent/EventDescription';
import EventSkillsBubble from 'src/components/MessageEvent/EventSkillsBubble';
import EventSlide from 'src/components/MessageEvent/EventSlide';
import Modal from 'src/components/Modal';

import type { TimelineMonthEvent } from './utils';

/** The event shown, absent until the visitor opens one. */
interface EventModalProps extends Partial<TimelineMonthEvent> {
  isOpen: boolean;
  onClose: () => void;
}

function EventModal({
  captures = [],
  capturesOptions,
  end,
  isOpen,
  onClose,
  projectLink = '',
  skills = [],
  start,
  text = '',
  title = '',
  withSkillsDetails = false,
}: EventModalProps) {
  return (
    <Modal
      buttons={
        projectLink && (
          <Modal.Button as="a" href={projectLink} target="_blank">
            <OpenIcon />
          </Modal.Button>
        )
      }
      isOpen={isOpen}
      onClose={onClose}
      size="large"
      withPanelStyle={false}
    >
      <Modal.Card>
        <EventDescription
          end={end}
          skills={skills}
          start={start}
          text={text}
          title={title}
          titleAs={Modal.Title}
          withSkillsDetails={withSkillsDetails}
        />
      </Modal.Card>

      {/* SKILL DETAILS */}
      {withSkillsDetails && (
        <Modal.Card>
          <EventSkillsBubble skills={skills} />
        </Modal.Card>
      )}

      {/* PICTURE SLIDER */}
      <EventSlide captures={captures} capturesOptions={capturesOptions} title={title} />
    </Modal>
  );
}

export default EventModal;
