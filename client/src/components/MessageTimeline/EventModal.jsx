import PropTypes from 'prop-types';

import OpenIcon from 'src/assets/icons/open.svg?react';
import EventDescription from 'src/components//MessageEvent/EventDescription';
import EventSkillsBubble from 'src/components/MessageEvent/EventSkillsBubble';
import EventSlide from 'src/components/MessageEvent/EventSlide';
import Modal from 'src/components/Modal';

function EventModal({
  captures = [],
  capturesOptions = undefined,
  end = undefined,
  isOpen,
  onClose,
  projectLink = '',
  skills = [],
  start = undefined,
  text = '',
  title = '',
  withSkillsDetails = false,
}) {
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
          DescriptionComponent="div"
          end={end}
          skills={skills}
          start={start}
          text={text}
          title={title}
          TitleComponent={Modal.Title}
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

EventModal.propTypes = {
  captures: PropTypes.arrayOf(PropTypes.string),
  capturesOptions: PropTypes.object,
  end: PropTypes.instanceOf(Date),
  isOpen: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  projectLink: PropTypes.string,
  skills: PropTypes.arrayOf(
    PropTypes.shape({
      color: PropTypes.string,
      icon: PropTypes.string.isRequired,
      iconOutlined: PropTypes.string,
      id: PropTypes.string.isRequired,
      name: PropTypes.string.isRequired,
      text: PropTypes.string,
      usageRatio: PropTypes.number,
    }),
  ),
  start: PropTypes.instanceOf(Date),
  text: PropTypes.string,
  title: PropTypes.string,
  withSkillsDetails: PropTypes.bool,
};

export default EventModal;
