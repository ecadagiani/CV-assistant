/** Whether the visitor zoomed in with two fingers: one finger then moves around the page. A hair over 1 is no zoom. */
export const isPageZoomed = (): boolean => (window.visualViewport?.scale ?? 1) > 1.01;
