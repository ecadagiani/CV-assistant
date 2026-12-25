/** What the network of a visitor does to the requests of the page. */
import type { Page } from '@playwright/test';

/** The pictures of the answers are all on this host, which does not exist. */
export const PICTURES = 'http://pictures.test/**';

/** Answers the requests for a picture with this one. */
export const servePictures = (page: Page, body: Buffer | string, contentType = 'image/svg+xml') =>
  page.route(PICTURES, (route) => route.fulfill({ body, contentType }));

/** Holds the requests to this URL. Gives the function that lets them through. */
export async function holdRequests(page: Page, url: string): Promise<() => void> {
  const { promise: isReleased, resolve: release } = Promise.withResolvers<undefined>();
  await page.route(url, async (route) => {
    await isReleased;
    await route.fallback(); // to the answer that the test gives, if any, else to the network
  });
  return () => {
    release(undefined);
  };
}
