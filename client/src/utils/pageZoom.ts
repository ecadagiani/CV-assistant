/** Whether the visitor zoomed the page with two fingers: one finger then moves around it. */
export const isPageZoomed = (): boolean => (window.visualViewport?.scale ?? 1) > 1;
