import { useEffect, useEffectEvent } from 'react';

// one object for every render: a new default object would attach the listener again at each render
const NO_OPTIONS: AddEventListenerOptions = {};

/**
 * Listens to an event of an element while the component is mounted. The listener always calls the latest handler,
 * and is attached again only when the event, the element or the options change.
 * @param eventName - the event to listen to
 * @param handler - called with the event
 * @param element - the target of the event, window by default
 * @param eventOptions - the options of addEventListener
 */
function useEventListener(
  eventName: string,
  handler: (event: Event) => void,
  element: EventTarget = window,
  eventOptions: AddEventListenerOptions = NO_OPTIONS,
): void {
  const onEvent = useEffectEvent(handler);

  useEffect(() => {
    const eventListener = (event: Event) => {
      onEvent(event);
    };
    element.addEventListener(eventName, eventListener, eventOptions);

    return () => {
      element.removeEventListener(eventName, eventListener, eventOptions);
    };
  }, [eventName, element, eventOptions]);
}
export default useEventListener;
