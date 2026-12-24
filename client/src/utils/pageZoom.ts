/** Whether the visitor zoomed the page with two fingers: one finger then moves around it. A hair over 1 is no zoom. */
export const isPageZoomed = (): boolean => (window.visualViewport?.scale ?? 1) > 1.01;
