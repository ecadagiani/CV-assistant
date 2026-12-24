import type { ComponentProps, SyntheticEvent } from 'react';

import { useRef } from 'react';

import { isAnimated } from './isAnimated';
import * as Styled from './styles';

type PlayableImageProps = { alt: string; isPlaying: boolean; src: string } & ComponentProps<'img'>;

/** An image that moves only while the visitor plays it. An `img` cannot stop: a canvas shows its first frame instead. */
function PlayableImage({ alt, className, isPlaying, onLoad, src, style, ...props }: PlayableImageProps) {
  const firstFrameRef = useRef<HTMLCanvasElement>(null);

  if (!isAnimated(src)) {
    return <img {...props} alt={alt} className={className} onLoad={onLoad} src={src} style={style} />;
  }

  const drawFirstFrame = (event: SyntheticEvent<HTMLImageElement>) => {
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
        onLoad={drawFirstFrame}
        src={src}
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

export default PlayableImage;
