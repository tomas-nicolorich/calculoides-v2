/**
 * Runs in `<head>` before the first paint, so that the wrong colours never
 * flash: the stored choice under `theme`, or the device's while there is none.
 */
export const THEME_SCRIPT = `(function () {
  try {
    var stored = localStorage.getItem("theme");
    var prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    if (stored === "dark" || (!stored && prefersDark)) {
      document.documentElement.classList.add("dark");
    }
  } catch (e) {}
})();`;
