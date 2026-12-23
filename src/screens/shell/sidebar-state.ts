// Whether the sidebar is collapsed is an attribute on <html>, like the theme, so
// that it is right from the first frame and the server needs to know nothing.

const STORAGE_KEY = 'calculoides.sidebarCollapsed';

/** Runs in `<head>` before the first paint. */
export const SIDEBAR_SCRIPT = `(function () {
  try {
    if (localStorage.getItem("${STORAGE_KEY}") === "true") {
      document.documentElement.setAttribute("data-sidebar", "collapsed");
    }
  } catch (e) {
    /* The browser blocks storage: the sidebar starts open. */
  }
})();`;

export function toggleSidebar(): void {
  const collapsed = document.documentElement.dataset.sidebar !== 'collapsed';
  if (collapsed) {
    document.documentElement.dataset.sidebar = 'collapsed';
  } else {
    delete document.documentElement.dataset.sidebar;
  }
  localStorage.setItem(STORAGE_KEY, String(collapsed));
}
