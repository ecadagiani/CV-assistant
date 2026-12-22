import { z } from 'zod';

import CV_DATA from '#resources/constants/responseCvData.ts';

import { RESPONSE_TYPE } from '../../../../constants.ts';
import { getDocumentUrl } from '../../../../utils/files/index.ts';
import { defineLayout } from '../types.ts';

export const cv = defineLayout({
  /** @throws {TypeError} When the CV has no file in this language. */
  build(_parameters, language) {
    const { fileType, name, urlByLanguage } = CV_DATA;
    const url = urlByLanguage[String(language)];
    if (url === undefined) throw new TypeError(`The file ${name} has no URL in ${String(language)}`);
    return [{ content: { fileType, name, url: getDocumentUrl(url) }, type: RESPONSE_TYPE.FILE }];
  },
  description:
    "Displays Eden's CV as a PDF file to open or download. Call it when the visitor asks for his CV, his resume or a document to keep.",
  marker: () => '<cv_pdf/>',
  name: 'cv',
  parameters: z.strictObject({}),
});
