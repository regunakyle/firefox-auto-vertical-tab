# Firefox Auto Vertical Tab Toggle

<video src="https://github.com/user-attachments/assets/cc06ef4b-3996-448d-827a-85216857767d"  controls></video>

This is a Firefox ONLY extension built with [WXT](https://wxt.dev/).

Requires Firefox 142 or newer.

This extension does not collect any data nor send any data to any server.

## Logic

Every 0.1 second, check open normal Firefox windows (ignoring minimized windows and popups):

- **Window Scope: Any Open (default)** — if **any** open window has width `<=` threshold, switch to horizontal tabs (freeing horizontal space); if **all** open windows have width `>` threshold, use vertical tabs.
- **Window Scope: Focused Only** — check only the currently focused window's width (`<=` threshold uses horizontal tabs, `>` threshold uses vertical tabs).

The user defined threshold is 1080 (in pixels) by default.

You may also choose to reverse this behavior (`Reverse Behavior`), so that horizontal tabs are used when windows are above the threshold (and vertical tabs when at or below).

You can edit these settings in the extension's menu.

## Auto-Hide Sidebar in Horizontal Tabs Mode

When the extension switches back to horizontal tabs (`browserSettings.verticalTabs = false`), Firefox moves the tab strip to the top toolbar but leaves its revamped sidebar (`sidebar.revamp` / **"Show sidebar"**) and any open sidebar panel visible because WebExtensions do not have an API to toggle `sidebar.revamp`.

To automatically hide the entire sidebar whenever horizontal tabs are active, this repository includes a companion stylesheet in [userChrome/userChrome.css](userChrome/userChrome.css) using Firefox's native `@media not -moz-pref("sidebar.verticalTabs")` rule scoped to an invisible window `titlePreface` marker managed by the extension.

You can toggle this behavior live from the extension popup (**Hide Sidebar (Horizontal)**) without restarting Firefox. Disabling the extension also restores the sidebar automatically.

### Setup

1. Open `about:config` in Firefox, search for `toolkit.legacyUserProfileCustomizations.stylesheets`, and set it to `true`.
2. Install [userChrome/userChrome.css](userChrome/userChrome.css) into your Firefox profile:
   - **Windows (automated):**
     ```powershell
     .\scripts\install-userchrome.ps1
     ```
     (You can pass `-ProfilePath "<path>"` to target a specific profile, or `-Uninstall` to cleanly remove only the managed CSS block.)
   - **Manual (Windows / macOS / Linux):**
     1. Open `about:support` in Firefox and click **Open Folder** (or **Open Directory** / **Show in Finder**) next to **Profile Folder**.
     2. Create a `chrome` subfolder inside your profile directory if it does not already exist.
     3. Copy the contents of [userChrome/userChrome.css](userChrome/userChrome.css) into `<Firefox Profile>/chrome/userChrome.css`.
3. Restart Firefox completely for `userChrome.css` changes to take effect.

> **Note:** Because the CSS hides both `#sidebar-main` and `#sidebar-box` while horizontal tabs are active, any sidebar panel will remain hidden until the window switches back to vertical tabs (or the managed CSS block is removed).

## Why use an interval instead of the window.onresize event listener?

The `window.onresize` event listener is indeed the most obvious solution to the problem.

However, I can only use it within content scripts, which do not work in _privileged_ domains (e.g. `about:config`, [Mozilla domains](https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/Content_scripts#restricted_domains)).

In addition, requiring a content script means the extension would need access to all domains. This might discourage some users from installing it.

Weighing these points, I decided to use an interval in a background script instead. Checking 10 times per second is not much of a burden for modern PCs anyway.

In fact, there **is** a `windows.onBoundsChanged` event listener ([MDN](https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/API/windows/onBoundsChanged)) that can work in background script. The problem is that Firefox hasn't implement it (lol).

Please leave a comment in this [Bugzilla](https://bugzilla.mozilla.org/show_bug.cgi?id=1762975) to nudge them to implement it. In the meantime, please also upvote this [per-window vertical tab setting feature request](https://connect.mozilla.org/t5/ideas/vertical-tabs-per-window/idi-p/94064).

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
