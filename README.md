# Firefox Auto Vertical Tab Toggle

<video src="https://github.com/user-attachments/assets/cc06ef4b-3996-448d-827a-85216857767d"  controls></video>

This is a Firefox ONLY extension built with [WXT](https://wxt.dev/).

Requires Firefox 142 or newer.

This extension does not collect any data nor send any data to any server.

## Logic

Every 0.1 second, check open normal Firefox windows (ignoring minimized windows and popups). By default, windows with width `<=` threshold (`1080px`) trigger **Compact Mode** (and `Reverse Behavior` flips it to `>` threshold):

- **Compact Mode: Horizontal Tabs (default)** — switches Firefox to horizontal tabs when the compact condition is met (checked via **Window Scope: Any Open** or **Focused Only**), and back to vertical tabs otherwise.
- **Compact Mode: Expand on Hover** — keeps vertical tabs enabled and collapses `#sidebar-main` to a compact icon strip that floats open on mouse hover:
  - **Hover Scope: Per Window (default)** — applies expand-on-hover independently to each window based on its own width.
  - **Hover Scope: All Windows** — applies expand-on-hover across all open windows together using **Window Scope**.

You can edit these settings in the extension's menu.

## Companion `userChrome.css` (Auto-Hide Sidebar & Expand on Hover)

When switching to horizontal tabs (`browserSettings.verticalTabs = false`), Firefox moves the tab strip to the top toolbar but leaves its revamped sidebar (`sidebar.revamp` / **"Show sidebar"**) and any open sidebar panel visible because WebExtensions do not have an API to toggle `sidebar.revamp` or `sidebar.visibility`.

To support both **Hide Sidebar (Horizontal)** and **Expand on Hover**, this repository includes a companion stylesheet in [userChrome/userChrome.css](userChrome/userChrome.css) scoped to invisible per-window `titlePreface` markers managed by the extension.

Both features can be toggled live from the extension popup without restarting Firefox. Disabling the extension clears all markers and restores normal sidebar behavior automatically.

> **Important:** For **Expand on Hover**, leave Firefox's built-in _"Expand sidebar on hover"_ checkbox unchecked in Firefox's sidebar settings so the extension can control expansion dynamically.

### Setup

1. Open `about:config` in Firefox, search for `toolkit.legacyUserProfileCustomizations.stylesheets`, and set it to `true`.
2. Install [userChrome/userChrome.css](userChrome/userChrome.css) into your Firefox profile:
   - **Windows (automated):**
     ```powershell
     .\scripts\install-userchrome.ps1
     ```
     (You can pass `-ProfilePath "<path>"` to target a specific profile, or `-Uninstall` to cleanly remove only the managed CSS blocks. The script installs both `userChrome.css` and `userContent.css`.)
   - **Linux / macOS (automated):**
     ```bash
     ./scripts/install-userchrome.sh
     ```
     (Supports `-p <profile-dir>` to target a specific profile and `-u` to cleanly remove only the managed CSS blocks. It finds standard, Snap, Flatpak and macOS profiles.)
   - **Manual (Windows / macOS / Linux):**
     1. Open `about:support` in Firefox and click **Open Folder** (or **Open Directory** / **Show in Finder**) next to **Profile Folder**.
     2. Create a `chrome` subfolder inside your profile directory if it does not already exist.
     3. Copy the contents of [userChrome/userChrome.css](userChrome/userChrome.css) into `<Firefox Profile>/chrome/userChrome.css`.
     4. Copy the contents of [userChrome/userContent.css](userChrome/userContent.css) into `<Firefox Profile>/chrome/userContent.css`. This tiny marker lets the extension popup detect that the setup is active.
3. Restart Firefox completely for the stylesheet changes to take effect.

If the popup shows a **Companion stylesheet not detected** warning, one of these steps is missing (files not installed, the `about:config` pref is off, or Firefox has not been restarted).

> **Note:** Because the CSS hides both `#sidebar-main` and `#sidebar-box` while horizontal tabs are active, any sidebar panel will remain hidden until the window switches back to vertical tabs (or the managed CSS block is removed).

## Why not use the `window.onresize` event listener?

The `window.onresize` event listener is indeed the most obvious solution to the problem.

However, it can only be used within content scripts, which do not work on _privileged_ domains (e.g. `about:config`, `about:newtab`, [Mozilla domains](https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/Content_scripts#restricted_domains)) and would require host permissions across all sites.

There **is** a `windows.onBoundsChanged` event listener ([MDN](https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/API/windows/onBoundsChanged)) that works in background scripts, but Firefox has not implemented it yet ([Bugzilla #1762975](https://bugzilla.mozilla.org/show_bug.cgi?id=1762975)).

To stay responsive with minimal overhead and zero host permissions, the background script uses a **hybrid event-driven + adaptive polling** approach:

- **Event-driven:** Window focus changes (`windows.onFocusChanged`), creations (`windows.onCreated`), and removals (`windows.onRemoved`) trigger an immediate layout check.
- **Adaptive polling:** Checks run every `100ms` for 5 seconds whenever a window width or state change is detected (smooth drag-resizing), back off to `350ms` while Firefox is focused and idle, and slow down to `1500ms` when Firefox is unfocused.
- **Forward-compatible:** If a future Firefox release adds `windows.onBoundsChanged`, the extension detects it at startup and switches to pure event-driven updates with no polling.

Please leave a comment in [Bugzilla #1762975](https://bugzilla.mozilla.org/show_bug.cgi?id=1762975) to nudge Mozilla to implement `windows.onBoundsChanged`. In the meantime, please also upvote this [per-window vertical tab setting feature request](https://connect.mozilla.org/t5/ideas/vertical-tabs-per-window/idi-p/94064).

## Build

### Environment

- Fedora 42 KDE
- Firefox Developer Edition (142.0b5)
- Node.js 22.17.1

### Instructions

```bash
npm install
npm run zip
```

## TODO

- Write Playwright tests

## Attribution

The app icon (created by Smashicons) is downloaded from [flaticon.com](https://www.flaticon.com/free-icon/network_660484) for free.
