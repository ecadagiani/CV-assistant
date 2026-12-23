import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import Waiting from 'src/components/Waiting';

import * as Styled from './styles';

/** The picture that the visitor looks at. Its style needs its real size, known once it is loaded. */
function ViewedPicture({ alt, src }: { alt: string; src: string }) {
  const { t } = useTranslation();
  const [hasFailed, setHasFailed] = useState(false);
  const [size, setSize] = useState<{ height: number; width: number } | null>(null);

  if (hasFailed) {
    return (
      <Styled.Failure>
        <p>{t('The picture could not be loaded')}</p>
        <p>{alt}</p>
      </Styled.Failure>
    );
  }
  return (
    <>
      {!size && (
        <Styled.Loading>
          <Waiting />
        </Styled.Loading>
      )}
      <Styled.Picture
        alt={alt}
        onError={() => {
          setHasFailed(true);
        }}
        onLoad={({ currentTarget }) => {
          setSize({ height: currentTarget.naturalHeight, width: currentTarget.naturalWidth });
        }}
        src={src}
        style={size ? { '--height': size.height, '--width': size.width } : undefined}
      />
    </>
  );
}

export default ViewedPicture;
