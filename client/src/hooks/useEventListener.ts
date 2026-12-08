import { useEffect, useRef } from 'react';

function useEventListener(
  eventName: string,
  handler: (event: Event) => void,
  element: EventTarget = window,
  eventOptions: AddEventListenerOptions = {},
): void {
  const savedHandler = useRef(handler);

  useEffect(() => {
    savedHandler.current = handler;
  }, [handler]);

  useEffect(() => {
    const eventListener = (event: Event) => {
      savedHandler.current(event);
    };
    element.addEventListener(eventName, eventListener, eventOptions);

    return () => {
      element.removeEventListener(eventName, eventListener);
    };
  }, [eventName, element, eventOptions]);
}
export default useEventListener;
