import PropTypes from 'prop-types';
import React from 'react';
import { EffectCards, Keyboard, Navigation, Pagination } from 'swiper/modules';
import { Swiper, SwiperSlide } from 'swiper/react';

import MessageLine from 'src/components/MessageLine';

import SkillColumn from './SkillColumn';
import { SkillsContainer, SwiperContainer } from './styles';

function Skills({ date, skillsData }) {
  return (
    <MessageLine>
      <SkillsContainer>
        <SwiperContainer>
          <Swiper
            cardsEffect={{
              slideShadows: false,
            }}
            centeredSlides
            effect="cards"
            grabCursor
            keyboard={{
              enabled: true,
              onlyInViewport: true,
            }}
            modules={[Keyboard, Pagination, Navigation, EffectCards]}
            navigation={{
              addIcons: false, // the buttons are invisible click zones
              enabled: true,
            }}
            pagination={{
              clickable: true,
              enabled: true,
            }}
            rewind
          >
            {skillsData.map(({ key, links, skills }) => (
              <SwiperSlide key={key}>
                <SkillColumn skillLinks={links} skills={skills} />
              </SwiperSlide>
            ))}
          </Swiper>
        </SwiperContainer>
      </SkillsContainer>
    </MessageLine>
  );
}

Skills.propTypes = {
  date: PropTypes.instanceOf(Date).isRequired,
  skillsData: PropTypes.arrayOf(
    PropTypes.shape({
      key: PropTypes.string.isRequired,
      links: PropTypes.arrayOf(
        PropTypes.shape({
          from: PropTypes.string.isRequired,
          to: PropTypes.string.isRequired,
        }),
      ).isRequired,
      skills: PropTypes.objectOf(
        PropTypes.shape({
          item: PropTypes.shape({
            highlight: PropTypes.bool,
            image: PropTypes.string.isRequired,
            name: PropTypes.string.isRequired,
            score: PropTypes.number.isRequired,
            shrinkText: PropTypes.bool,
            tooltipText: PropTypes.string,
            transformImageSize: PropTypes.number,
          }),
          variant: PropTypes.shape({
            highlight: PropTypes.bool,
            image: PropTypes.string.isRequired,
            name: PropTypes.string.isRequired,
            score: PropTypes.number.isRequired,
            shrinkText: PropTypes.bool,
            tooltipText: PropTypes.string,
            transformImageSize: PropTypes.number,
          }),
        }),
      ).isRequired,
    }),
  ).isRequired,
};

const MemoizedSkills = React.memo(Skills);
export default MemoizedSkills;
