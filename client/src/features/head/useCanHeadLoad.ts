import { useAtomValue } from 'jotai';
import { useState } from 'react';

import { connectionState } from 'src/store/connection';
import { currentExchangeState } from 'src/store/exchanges';
import { isReadOnlyState } from 'src/store/urlFlags';

/**
 * Whether the code of the head can load: the page has shown its first text, or expects none. It stays true after that:
 * a restart empties the page, but keeps the head.
 */
export function useCanHeadLoad(): boolean {
  const connection = useAtomValue(connectionState);
  const hasText = useAtomValue(currentExchangeState) !== undefined;
  const isReadOnly = useAtomValue(isReadOnlyState);
  const [canLoad, setCanLoad] = useState(false);

  const isTextComing = connection === 'opening' || (connection === 'open' && !isReadOnly);
  if (!canLoad && (hasText || !isTextComing)) setCanLoad(true);
  return canLoad;
}
