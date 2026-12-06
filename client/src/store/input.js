import { atom, atomFamily } from 'recoil';

import { INPUT_TYPE } from 'src/constants';

export const inputTypeState = atom({
  default: {
    data: {},
    type: INPUT_TYPE.DEFAULT,
  },
  key: 'inputTypeState',
});

export const inputValueStateFamily = atomFamily({
  default: {
    value: '',
  },
  key: 'inputValueStateFamily',
});
