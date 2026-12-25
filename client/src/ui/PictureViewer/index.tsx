import type { KeyboardEvent } from 'react';

import { useRef, useState } from 'react';

import Steps from './Steps';
import * as Styled from './styles';
import { useSwipe } from './useSwipe';
import ViewedPicture from './ViewedPicture';

type PictureViewerProps = {
  /** The picture shown first. */
  initialIndex: number;
  onClose: () => void;
  pictures: readonly { alt: string; src: string }[];
  title: string;
};

/** Pictures over the whole window, one at a time. The arrow keys and a swipe go through them, and stop at both ends. */
function PictureViewer({ initialIndex, onClose, pictures, title }: PictureViewerProps) {
  const [index, setIndex] = useState(initialIndex);
  const viewRef = useRef<HTMLDivElement>(null);
  const picture = pictures[index];

  const step = (by: -1 | 1) => {
    if (!pictures[index + by]) return;
    setIndex(index + by);
    const view = viewRef.current;
    if (!view) return;
    // a tall picture opens at its top, even when the visitor had scrolled the previous one
    view.scrollTop = 0;
    // the play button goes away with its picture: if it had the focus, the arrow keys would stop working
    if (view.contains(document.activeElement)) view.focus();
  };
  const swipeHandlers = useSwipe(step);

  const stepWithArrows = ({ key }: KeyboardEvent) => {
    if (key === 'ArrowLeft') step(-1);
    if (key === 'ArrowRight') step(1);
  };

  return (
    <Styled.Frame
      header={
        <>
          <Styled.Title>{title}</Styled.Title>
          {pictures.length > 1 && <Steps index={index} onStep={step} total={pictures.length} />}
        </>
      }
      label={title}
      onClose={onClose}
      onKeyDown={stepWithArrows}
    >
      {/* tabIndex: without it, Safari cannot scroll a tall picture with the keyboard */}
      <Styled.View {...swipeHandlers} ref={viewRef} tabIndex={0}>
        {picture && <ViewedPicture alt={picture.alt} key={index} src={picture.src} />}
      </Styled.View>
    </Styled.Frame>
  );
}

export default PictureViewer;
