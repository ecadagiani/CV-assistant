import type { ComponentPropsWithoutRef } from 'react';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import * as Styled from './captureStyles';

type ThumbnailProps = { src: string } & ComponentPropsWithoutRef<'button'>;

/** A button filled with a small version of a screenshot, under its children. */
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
