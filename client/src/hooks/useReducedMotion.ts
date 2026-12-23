import { useMediaQuery } from './useMediaQuery';

/** Whether the system of the visitor asks for less motion. */
export const useReducedMotion = (): boolean => useMediaQuery('(prefers-reduced-motion: reduce)');
