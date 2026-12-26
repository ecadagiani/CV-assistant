/** The colors that a visitor sees, read from a screenshot of the page. */
import type { Page, PageScreenshotOptions } from '@playwright/test';

export type Color = [red: number, green: number, blue: number];

/** The luminance of a color, from 0 to 1, as WCAG defines it. */
function luminance(color: Color): number {
  const [red, green, blue] = color.map((value) =>
    value <= 10 ? value / 3294.6 : ((value / 255 + 0.055) / 1.055) ** 2.4,
  ) as Color;
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

/** The contrast of two colors, from 1 to 21, as WCAG defines it. */
export function contrast(one: Color, other: Color): number {
  const [dark = 0, light = 0] = [luminance(one), luminance(other)].sort((a, b) => a - b);
  return (light + 0.05) / (dark + 0.05);
}

/** Takes a screenshot, and gives the color of any of its pixels by its place in the page. */
export async function readPixels(page: Page, options: PageScreenshotOptions = {}) {
  const screenshot = await page.screenshot({ ...options, scale: 'css' });
  const { bytes, height, width } = await page.evaluate(decodePng, screenshot.toString('base64'));
  const pixels = Buffer.from(bytes, 'base64');
  const colorAt = (x: number, y: number): Color => {
    const at = (y * width + x) * 4;
    return [pixels.readUInt8(at), pixels.readUInt8(at + 1), pixels.readUInt8(at + 2)];
  };
  return { colorAt, height, width };
}

/** Runs in the page, whose canvas decodes a PNG. In base64 both ways: `evaluate` passes nothing but JSON. */
async function decodePng(png: string) {
  const picture = new Image();
  picture.src = `data:image/png;base64,${png}`;
  await picture.decode();
  const canvas = new OffscreenCanvas(picture.width, picture.height);
  const context = canvas.getContext('2d');
  if (!context) throw new TypeError('No canvas to read the page with');
  context.drawImage(picture, 0, 0);
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);

  const reader = new FileReader();
  const isRead = new Promise((resolve) => {
    reader.onload = resolve;
  });
  reader.readAsDataURL(new Blob([data]));
  await isRead;
  const url = reader.result as string; // readAsDataURL gives a string
  return { bytes: url.slice(url.indexOf(',') + 1), height: canvas.height, width: canvas.width };
}
