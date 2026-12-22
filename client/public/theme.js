/**
 * Gives the page the theme that the visitor chose, before the first paint: the script of the application comes after it.
 * A file, because the Content-Security-Policy refuses an inline script, and JavaScript, because this folder is served as
 * it is. The choice is the one that src/store/settings.ts saves.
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
