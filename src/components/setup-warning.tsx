import { useState } from "react";

const INSTALL_COMMAND = ".\\scripts\\install-userchrome.ps1";
const SETUP_URL =
  "https://github.com/carvalhopatrick/firefox-auto-vertical-tab#setup";

function SetupWarning() {
  const [copied, setCopied] = useState(false);

  const copyCommand = () => {
    navigator.clipboard
      .writeText(INSTALL_COMMAND)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      })
      .catch(() => {
        // Clipboard unavailable; the command remains visible to copy manually
      });
  };

  return (
    <div className="warning-banner" role="alert">
      <strong>Companion stylesheet not detected</strong>
      <span className="warning-text">
        Hide Sidebar and Expand on Hover need it. Install it, enable{" "}
        <code>toolkit.legacyUserProfileCustomizations.stylesheets</code> in{" "}
        <code>about:config</code>, then restart Firefox.
      </span>
      <div className="warning-command-row">
        <code className="warning-command">{INSTALL_COMMAND}</code>
        <button type="button" className="pill-btn" onClick={copyCommand}>
          {copied ? "Copied!" : "Copy"}
        </button>
      </div>
      <a href={SETUP_URL} target="_blank" rel="noreferrer">
        Setup instructions
      </a>
    </div>
  );
}

export default SetupWarning;
