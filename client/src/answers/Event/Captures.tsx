import type { MouseEvent } from 'react';

import { useTranslation } from 'react-i18next';

import { useDialogState } from 'src/ui/Dialog/useDialogState';
import PictureViewer from 'src/ui/PictureViewer';

import * as Styled from './captureStyles';
import { MAX_CARD_CAPTURES } from './cardContent';
import Thumbnail from './Thumbnail';

type CaptureProps = {
  /** All the screenshots of the event, for the viewer. */
  captures: readonly string[];
  eventTitle: string;
  index: number;
  src: string;
};

function Capture({ captures, eventTitle, index, src }: CaptureProps) {
  const { t } = useTranslation();
  const viewer = useDialogState();

  return (
    <>
      <Thumbnail
        aria-label={t('enlarge_capture_x', { position: index + 1, total: captures.length })}
        onClick={({ currentTarget }) => {
          viewer.open(currentTarget);
        }}
        src={src}
      />
      {viewer.isOpen && (
        <PictureViewer
          initialIndex={index}
          onClose={viewer.close}
          pictures={captures.map((capture) => ({ alt: eventTitle, src: capture }))}
          title={t('captures_of_x', { event: eventTitle })}
        />
      )}
    </>
  );
}

type CapturesProps = {
  captures: readonly string[];
  eventTitle: string;
  /** Keeps the screenshots on one row: the last thumbnail calls it when some of them do not fit. */
  onShowAll?: (event: MouseEvent<HTMLElement>) => void;
};

function Captures({ captures, eventTitle, onShowAll }: CapturesProps) {
  const { t } = useTranslation();
  const total = captures.length;
  const shownCount = onShowAll && total > MAX_CARD_CAPTURES ? MAX_CARD_CAPTURES - 1 : total;
  const [firstLeftOut] = captures.slice(shownCount);

  return (
    <Styled.Captures $isAlone={total === 1}>
      {captures.slice(0, shownCount).map((capture, index) => (
        <Capture captures={captures} eventTitle={eventTitle} index={index} key={capture} src={capture} />
      ))}
      {firstLeftOut && (
        <Thumbnail
          aria-haspopup="dialog"
          aria-label={t('see_x_captures', { total })}
          onClick={onShowAll}
          src={firstLeftOut}
        >
          <Styled.LeftOutCount>+{total - shownCount}</Styled.LeftOutCount>
        </Thumbnail>
      )}
    </Styled.Captures>
  );
}

export default Captures;
