/** The pixels of the page, as a visitor sees them. */
import type { Page, PageScreenshotOptions } from '@playwright/test';

export type Color = [red: number, green: number, blue: number];

/** Reads the color of any pixel of a screenshot, by its place in the pixels of the page. */
export async function readPixels(page: Page, options: PageScreenshotOptions = {}) {
  const screenshot = await page.screenshot({ ...options, scale: 'css' });
  const { bytes, height, width } = await page.evaluate(async (data) => {
    const picture = new Image();
    picture.src = `data:image/png;base64,${data}`;
    await picture.decode();
    const canvas = new OffscreenCanvas(picture.width, picture.height);
    const context = canvas.getContext('2d');
    if (!context) throw new TypeError('No canvas to read the page with');
    context.drawImage(picture, 0, 0);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    const reader = new FileReader();
    const isRead = new Promise((resolve) => {
      reader.onload = resolve;
    });
    reader.readAsDataURL(new Blob([pixels]));
    await isRead;
    const url = reader.result as string;
    return { bytes: url.slice(url.indexOf(',') + 1), height: canvas.height, width: canvas.width };
  }, screenshot.toString('base64'));
  const pixels = Buffer.from(bytes, 'base64');
  const colorAt = (x: number, y: number): Color => {
    const at = (y * width + x) * 4;
    return [pixels.readUInt8(at), pixels.readUInt8(at + 1), pixels.readUInt8(at + 2)];
  };
  return { colorAt, height, width };
}
