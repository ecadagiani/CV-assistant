import { z } from 'zod';

import PHOTO_DATA from '#resources/constants/responsePhotoData.ts';

import { RESPONSE_TYPE } from '../../../constants.ts';
import { getImageUrl } from '../../../utils/files.ts';
import { getMessageTranslation } from '../messageTranslation.ts';
import { defineLayout } from './types.ts';

export const photo = defineLayout({
  build(_parameters, language) {
    const alt = getMessageTranslation(PHOTO_DATA.alt, language);
    return [{ content: { ...PHOTO_DATA, alt, src: getImageUrl(PHOTO_DATA.src) }, type: RESPONSE_TYPE.IMAGE }];
  },
  description: 'Displays a photo of Eden. Call it when the visitor asks what he looks like.',
  marker: () => '<photo/>',
  name: 'photo',
  parametersSchema: z.strictObject({}),
});
