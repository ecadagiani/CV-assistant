import type { KeyboardEvent } from 'react';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import GlyphButton from 'src/components/GlyphButton';

import * as Styled from './styles';
import { useSwipe } from './useSwipe';
import ViewedPicture from './ViewedPicture';

export type Picture = { alt: string; src: string };

type PictureViewerProps = {
  /** The picture shown first. */
  initialIndex: number;
  onClose: () => void;
  pictures: readonly Picture[];
  title: string;
};

/** Pictures over the whole window, one at a time, with the arrow keys and a swipe to go through them. */
function PictureViewer({ initialIndex, onClose, pictures, title }: PictureViewerProps) {
  const { t } = useTranslation();
  const [index, setIndex] = useState(initialIndex);
  const picture = pictures[index];

  const step = (by: -1 | 1) => {
    setIndex((current) => (pictures[current + by] ? current + by : current));
  };
  const swipe = useSwipe(step);
  const handleKeyDown = ({ key }: KeyboardEvent) => {
    if (key === 'ArrowLeft') step(-1);
    if (key === 'ArrowRight') step(1);
  };

  return (
    <Styled.Frame
      header={
        <>
          <Styled.Title>{title}</Styled.Title>
          {pictures.length > 1 && (
            <Styled.Steps>
              {/* aria-disabled at an end: a disabled button would lose the focus, and the arrow keys with it */}
              <GlyphButton
                aria-disabled={index === 0}
                glyph="previous"
                label={t('Previous picture')}
                onClick={() => {
                  step(-1);
                }}
              />
              <span aria-live="polite">
                {index + 1}/{pictures.length}
              </span>
              <GlyphButton
                aria-disabled={index === pictures.length - 1}
                glyph="next"
                label={t('Next picture')}
                onClick={() => {
                  step(1);
                }}
              />
            </Styled.Steps>
          )}
        </>
      }
      label={title}
      onClose={onClose}
      onKeyDown={handleKeyDown}
    >
      {}
      <Styled.View {...swipe} tabIndex={0}>
        {picture && <ViewedPicture alt={picture.alt} key={index} src={picture.src} />}
      </Styled.View>
    </Styled.Frame>
  );
}

export default PictureViewer;
