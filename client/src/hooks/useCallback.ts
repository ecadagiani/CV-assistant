import type { DependencyList } from 'react';

import { useCallback, useEffect, useRef } from 'react';

export const useMemoizedCallback = <Args extends unknown[], Result>(
  callback: (...args: Args) => Result,
  dependencies: DependencyList,
): ((...args: Args) => Result) => {
  // avoid the use of this hook. Only for non important callbacks
  const ref = useRef(callback);
  useEffect(() => {
    ref.current = callback;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [callback, ...dependencies]);
  return useCallback((...args: Args) => ref.current(...args), [ref]);
};
