/** Whether a picture can move, by its address: nothing else tells it before the picture is loaded. */
export const isAnimated = (src: string): boolean => /\.gif(?:$|\?)/i.test(src);
