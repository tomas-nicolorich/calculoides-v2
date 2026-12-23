/** Where the User's choice is stored: the same key as in the old app. */
export const THEME_KEY = 'theme';

/**
 * Runs in `<head>` before the first paint, so that the wrong colours never
 * flash: the stored choice, or the device's while there is none.
 */
export const THEME_SCRIPT = `(function () {
  try {
    var stored = localStorage.getItem("${THEME_KEY}");
    var prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    if (stored === "dark" || (!stored && prefersDark)) {
      document.documentElement.classList.add("dark");
    }
  } catch (e) {
    /* The browser blocks storage: the page stays light, which beats no page. */
  }
})();`;
