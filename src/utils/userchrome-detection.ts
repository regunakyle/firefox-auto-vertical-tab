const MARKER_VARIABLE = "--avt-userchrome-installed";

/**
 * The companion userContent.css sets a CSS custom property on the popup root
 * (matched via the data-avt-extension attribute). Firefox only loads that file
 * when the stylesheets pref is enabled and after a restart, so reading it
 * confirms the full companion setup is active.
 */
export const isUserChromeInstalled = (): boolean =>
  window
    .getComputedStyle(document.documentElement)
    .getPropertyValue(MARKER_VARIABLE)
    .trim() === "1";
