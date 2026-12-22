import { useState } from 'react';

import * as Styled from './styles';

/** The picture that the visitor looks at. Its style needs its real size, known once it is loaded. */
function ViewedPicture({ alt, src }: { alt: string; src: string }) {
  const [size, setSize] = useState<{ height: number; width: number } | null>(null);

  return (
    <Styled.Picture
      alt={alt}
      onLoad={({ currentTarget }) => {
        setSize({ height: currentTarget.naturalHeight, width: currentTarget.naturalWidth });
      }}
      src={src}
      style={size ? { '--height': size.height, '--width': size.width } : undefined}
    />
  );
}

export default ViewedPicture;
