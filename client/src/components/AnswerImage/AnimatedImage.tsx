import type { SyntheticEvent } from 'react';

import { useRef } from 'react';

import * as Styled from './styles';

type AnimatedImageProps = {
  isPlaying: boolean;
  onError: () => void;
  onLoad: () => void;
  src: string;
};

/** An animated picture that the visitor plays and stops. An `img` cannot stop: a canvas shows its first frame. */
function AnimatedImage({ isPlaying, onError, onLoad, src }: AnimatedImageProps) {
  const stillRef = useRef<HTMLCanvasElement>(null);

  const handleLoad = ({ currentTarget: image }: SyntheticEvent<HTMLImageElement>) => {
    const still = stillRef.current;
    if (still) {
      still.width = image.naturalWidth;
      still.height = image.naturalHeight;
      still.getContext('2d')?.drawImage(image, 0, 0);
    }
    onLoad();
  };

  return (
    <>
      <Styled.Picture $isHidden={!isPlaying} alt="" onError={onError} onLoad={handleLoad} src={src} />
      <Styled.Still $isHidden={isPlaying} ref={stillRef} />
    </>
  );
}

export default AnimatedImage;
