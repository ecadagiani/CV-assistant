import React from 'react';
import { EffectCards, Keyboard, Navigation, Pagination } from 'swiper/modules';
import { Swiper, SwiperSlide } from 'swiper/react';

import type { SkillCategory } from 'contract/payloads';

import MessageLine from 'src/components/MessageLine';

import SkillColumn from './SkillColumn';
import { SkillsContainer, SwiperContainer } from './styles';

function Skills({ skillsData }: { skillsData: SkillCategory[] }) {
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

const MemoizedSkills = React.memo(Skills);
export default MemoizedSkills;
