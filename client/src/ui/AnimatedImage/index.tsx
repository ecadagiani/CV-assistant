import type { ComponentProps, SyntheticEvent } from 'react';

import { useRef } from 'react';

import * as Styled from './styles';

type AnimatedImageProps = {
  alt: string;
  isPlaying: boolean;
} & ComponentProps<'img'>;

/**
 * An animated picture that the visitor plays and stops. An `img` cannot stop: a canvas shows its first frame in its
 * place, with the same style.
 */
function AnimatedImage({ alt, className, isPlaying, onLoad, style, ...props }: AnimatedImageProps) {
  const firstFrameRef = useRef<HTMLCanvasElement>(null);

  const handleLoad = (event: SyntheticEvent<HTMLImageElement>) => {
    const image = event.currentTarget;
    const firstFrame = firstFrameRef.current;
    if (firstFrame) {
      firstFrame.width = image.naturalWidth;
      firstFrame.height = image.naturalHeight;
      firstFrame.getContext('2d')?.drawImage(image, 0, 0);
    }
    onLoad?.(event);
  };

  return (
    <>
      <Styled.Image
        {...props}
        $isPlaying={isPlaying}
        alt={alt}
        className={className}
        onLoad={handleLoad}
        style={style}
      />
      <Styled.FirstFrame
        $isPlaying={isPlaying}
        aria-hidden="true"
        className={className}
        ref={firstFrameRef}
        style={style}
      />
    </>
  );
}

export default AnimatedImage;
