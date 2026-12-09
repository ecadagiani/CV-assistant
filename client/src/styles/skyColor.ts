import Color from 'color';

/** The color of the sky behind the lava lamp at a time of the day, as a hex string. */
export function getSkyBackgroundColor(date = new Date()) {
  const hours = date.getHours();
  const minutes = date.getMinutes();
  const time = hours + minutes / 60;

  // Define color stops for different times of day
  const colorStops = [
    { color: new Color('hsla(20, 90%, 96%, 1)'), time: 0 }, // Night: very light red
    { color: new Color('hsla(200, 90%, 97%, 1)'), time: 6 }, // Morning: very light warm white
    { color: new Color('hsla(200, 100%, 99%, 1)'), time: 12 }, // Noon: very light blue-white
    { color: new Color('hsla(25, 100%, 97%, 1)'), time: 20 }, // Dusk: very light peach
    { color: new Color('hsla(20, 90%, 96%, 1)'), time: 24 }, // Night: (same as 0)
  ];

  // Find the two color stops to interpolate between
  const lowerIndex = colorStops.findIndex((stop) => stop.time > time) - 1;

  const lowerStop = colorStops[lowerIndex];
  const upperStop = colorStops[lowerIndex + 1];
  if (!lowerStop || !upperStop) throw new TypeError(`No sky color for ${date.toISOString()}`);

  // Calculate the interpolation factor
  const factor = (time - lowerStop.time) / (upperStop.time - lowerStop.time);

  // Interpolate between the two colors
  const resultColor = lowerStop.color.mix(upperStop.color, factor);

  // Return the color as an rgba string
  return resultColor.hex();
}
