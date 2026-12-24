import { useAtomValue } from 'jotai';
import { useState } from 'react';

import { connectionState } from 'src/store/connection';
import { currentExchangeState } from 'src/store/exchanges';
import { isReadOnlyState } from 'src/store/urlFlags';

/**
 * Whether the code of the head can load: the page has shown its first text, or has none to wait for, because it is late,
 * it failed to come, or nobody greets a visitor who only reads. It stays true: a restart empties the page, and the head
 * remains.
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
