import type { MouseEvent } from 'react';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import PictureViewer from 'src/components/PictureViewer';

import { NB_CARD_CAPTURES } from './eventContent';
import * as Styled from './styles';

type CapturesProps = {
  captures: readonly string[];
  /** Given, the thumbnails stay on one row, and the last one opens all of them this way when some are left out. */
  onShowAll?: ((event: MouseEvent<HTMLElement>) => void) | undefined;
  /** The title of the event. */
  title: string;
};

/** The captures of an event: thumbnails that open a viewer. */
function Captures({ captures, onShowAll, title }: CapturesProps) {
  const { t } = useTranslation();
  const [viewedIndex, setViewedIndex] = useState<null | number>(null);
  const isShortened = !!onShowAll && captures.length > NB_CARD_CAPTURES;
  const nbLeftOut = captures.length - NB_CARD_CAPTURES + 1;

  const view = (event: MouseEvent<HTMLElement>, index: number) => {
    event.currentTarget.focus(); // Safari gives no focus to a pressed button, and the viewer gives it back to what had it
    setViewedIndex(index);
  };

  return (
    <>
      <Styled.Captures $isAlone={captures.length === 1}>
        {captures.slice(0, isShortened ? NB_CARD_CAPTURES - 1 : undefined).map((capture, index) => (
          <Styled.Thumbnail
            aria-label={t('enlarge_capture_x', { position: index + 1, total: captures.length })}
            key={capture}
            onClick={(event) => {
              view(event, index);
            }}
            type="button"
          >
            <img alt="" loading="lazy" src={capture} />
          </Styled.Thumbnail>
        ))}
        {isShortened && (
          <Styled.Thumbnail
            aria-haspopup="dialog"
            aria-label={t('see_x_captures', { total: captures.length })}
            onClick={onShowAll}
            type="button"
          >
            <img alt="" loading="lazy" src={captures[NB_CARD_CAPTURES - 1]} />
            <Styled.LeftOut>+{nbLeftOut}</Styled.LeftOut>
          </Styled.Thumbnail>
        )}
      </Styled.Captures>
      {viewedIndex !== null && (
        <PictureViewer
          initialIndex={viewedIndex}
          onClose={() => {
            setViewedIndex(null);
          }}
          pictures={captures.map((src) => ({ alt: title, src }))}
          title={t('captures_of_x', { event: title })}
        />
      )}
    </>
  );
}

export default Captures;
