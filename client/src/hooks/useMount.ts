import type { EffectCallback } from 'react';

import { useEffect } from 'react';

const useMount = (callback: EffectCallback): void => {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(callback, []);
};

export default useMount;
