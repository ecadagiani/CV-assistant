import { EffectCoverflow, Keyboard, Navigation, Pagination } from 'swiper/modules';
import { SwiperSlide } from 'swiper/react';

import type { TimelineEvent } from '@cv-assistant/contract/payloads.ts';

import * as Styled from './styles';

function EventSlide({
  captures = [],
  capturesOptions = {},
  title,
}: Pick<TimelineEvent, 'captures' | 'capturesOptions' | 'title'>) {
  if (captures.length === 0) return null;

  return (
    <Styled.SlideContainer>
      <Styled.Slide
        $width={capturesOptions.width}
        centeredSlides
        coverflowEffect={{
          depth: -200,
          modifier: 0.7,
          rotate: 30,
          slideShadows: true,
          stretch: 0,
        }}
        effect="coverflow"
        grabCursor
        initialSlide={1}
        keyboard={{
          enabled: true,
          onlyInViewport: true,
        }}
        modules={[Keyboard, Pagination, Navigation, EffectCoverflow]}
        navigation={{
          addIcons: false, // the buttons are invisible click zones
          enabled: true,
        }}
        pagination={{
          clickable: true,
          enabled: true,
        }}
        rewind={captures.length > 3}
        slidesPerView="auto"
      >
        {captures.map((capture) => (
          <SwiperSlide key={capture}>
            <img alt={title} src={capture} />
          </SwiperSlide>
        ))}
      </Styled.Slide>
    </Styled.SlideContainer>
  );
}

export default EventSlide;
