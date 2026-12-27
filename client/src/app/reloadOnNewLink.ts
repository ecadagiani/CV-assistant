import { readUrlFlag } from 'src/store/urlFlags';

/**
 * Loads the page again when another read-only link opens in its tab. Two of these links differ only after the `#`, and a
 * browser keeps the page for that part: it would go on showing the conversations of the first one.
 */
export function reloadOnNewLink(): void {
  window.addEventListener('hashchange', () => {
    if (readUrlFlag(window.location.search, 'incognito')) window.location.reload();
  });
}
