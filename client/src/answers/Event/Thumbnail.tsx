import type { ComponentPropsWithoutRef } from 'react';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import * as Styled from './styles';

type ThumbnailProps = {
  /** The address of the capture. */
  src: string;
} & ComponentPropsWithoutRef<'button'>;

/** The button of a capture, which it shows in small under its children. */
function Thumbnail({ children, src, ...props }: ThumbnailProps) {
  const { t } = useTranslation();
  const [hasFailed, setHasFailed] = useState(false);

  return (
    <Styled.Thumbnail {...props} type="button">
      {!hasFailed && (
        <img
          alt=""
          loading="lazy"
          onError={() => {
            setHasFailed(true);
          }}
          src={src}
        />
      )}
      {children ?? (hasFailed && <Styled.Failure>{t('The picture could not be loaded')}</Styled.Failure>)}
    </Styled.Thumbnail>
  );
}

export default Thumbnail;
