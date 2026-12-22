import i18next from 'i18next';
import { z } from 'zod';

import PHOTO_DATA from '#resources/constants/responsePhotoData.ts';

import { DEFAULT_LANGUAGE } from '../../../../config/index.ts';
import { RESPONSE_TYPE } from '../../../../constants.ts';
import { getImageUrl } from '../../../../utils/files/index.ts';
import { defineLayout } from '../types.ts';

export const photo = defineLayout({
  build(_parameters, language) {
    const alt = i18next.t(`message:${PHOTO_DATA.alt}`, { lng: language ?? DEFAULT_LANGUAGE });
    return [{ content: { ...PHOTO_DATA, alt, src: getImageUrl(PHOTO_DATA.src) }, type: RESPONSE_TYPE.IMAGE }];
  },
  description: 'Displays a photo of Eden. Call it when the visitor asks what he looks like.',
  marker: () => '<photo/>',
  name: 'photo',
  parameters: z.strictObject({}),
});
