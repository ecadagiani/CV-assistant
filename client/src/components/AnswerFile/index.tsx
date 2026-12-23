import { useTranslation } from 'react-i18next';

import type { FileContent } from '@cv-assistant/contract/payloads.ts';

import Glyph from 'src/components/Glyph';

import * as Styled from './styles';

/** A file to download. The server sends no size: the page says the type alone. */
function AnswerFile({ file: { fileType, name, url } }: { file: FileContent }) {
  const { t } = useTranslation();
  // "pdf", or "application/pdf"
  const type = fileType.slice(fileType.lastIndexOf('/') + 1).toUpperCase();

  return (
    // target: a browser opens the file of another site instead of saving it
    <Styled.File aria-label={t('download_x', { name, type })} download href={url} rel="noopener" target="_blank">
      <Styled.Name>{name}</Styled.Name>
      <Styled.Type>{type}</Styled.Type>
      <Glyph name="down" />
    </Styled.File>
  );
}

export default AnswerFile;
