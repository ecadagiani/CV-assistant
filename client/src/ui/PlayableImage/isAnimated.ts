/** Whether an image can move, by its address: nothing else tells before it is loaded. */
export const isAnimated = (src: string): boolean => /\.gif(?:$|\?)/i.test(src);
