import React from 'react';
import { useTranslation } from 'react-i18next';

import type { FileContent } from 'contract/payloads';

import DownloadIcon from 'src/assets/icons/download.svg?react';
import PdfIcon from 'src/assets/icons/file_pdf.svg?react';
import DateMessagePopover from 'src/components/DateMessagePopover';
import { Bubble, BubbleContainer } from 'src/components/MessageBubble/styles';
import useMessageDate from 'src/hooks/useMessageDate';

import MessageLine from '../MessageLine';
import { DownloadLink, FileContainer, FileIconContainer, FileName, FileTextContainer } from './styles';

function MessageFile({ data, date, isOwn = false }: { data: FileContent; date: Date; isOwn?: boolean | undefined }) {
  const { t } = useTranslation();
  const { displayDate, toggleDate } = useMessageDate();

  return (
    <MessageLine>
      <BubbleContainer $isOwn={isOwn}>
        <Bubble onClick={toggleDate}>
          <FileContainer>
            <FileIconContainer href={data.url} target="_blank">
              {data.fileType === 'application/pdf' && <PdfIcon />}
            </FileIconContainer>
            <FileTextContainer>
              <FileName>{data.name}</FileName>
              <DownloadLink download href={data.url} target="_blank">
                {t('download')}
                <DownloadIcon />
              </DownloadLink>
            </FileTextContainer>
          </FileContainer>
        </Bubble>
        {displayDate && <DateMessagePopover date={date} />}
      </BubbleContainer>
    </MessageLine>
  );
}

const MemoizedMessageFile = React.memo(MessageFile);
export default MemoizedMessageFile;
