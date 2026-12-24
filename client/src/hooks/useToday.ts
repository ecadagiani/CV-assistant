import { useSyncExternalStore } from 'react';

const MINUTE = 60_000;

const subscribe = (onChange: () => void) => {
  const timer = setInterval(onChange, MINUTE);
  return () => {
    clearInterval(timer);
  };
};

/** Today, as `toDateString` writes it: a page can stay open overnight. */
export const useToday = (): string => useSyncExternalStore(subscribe, () => new Date().toDateString());
