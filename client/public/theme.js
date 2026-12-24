/**
 * Applies the theme that the visitor chose, saved by src/store/settings.ts, before the first paint. A file, because the
 * Content-Security-Policy refuses an inline script.
 */
{
  let theme;
  try {
    theme = JSON.parse(localStorage.getItem('theme'));
  } catch {
    // the browser blocks the storage, or the value is not ours: the page follows the system
  }

  if (theme === 'light' || theme === 'dark') {
    document.documentElement.dataset.theme = theme;
    for (const meta of document.querySelectorAll('meta[name="theme-color"]')) {
      meta.media = meta.dataset.scheme === theme ? 'all' : 'not all';
    }
  }
}
