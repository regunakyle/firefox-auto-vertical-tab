import { browser, storage } from "#imports";
import githubLogo from "@/assets/github-mark-white.svg";
import wxtLogo from "@/assets/wxt.svg";
import CompactModeToggle from "@/components/compact-mode-toggle";
import EnabledToggle from "@/components/enabled-toggle";
import HideSidebarToggle from "@/components/hide-sidebar-toggle";
import HoverScopeToggle from "@/components/hover-scope-toggle";
import ReverseToggle from "@/components/reverse-toggle";
import SetupWarning from "@/components/setup-warning";
import WidthThresholdInput from "@/components/width-threshold-input";
import WindowScopeToggle from "@/components/window-scope-toggle";
import { ConfigMessageType } from "@/types/message";
import { CompactModeType, StorageType } from "@/types/storage";
import { STORAGE_DEFAULT } from "@/utils/storage_defaults";
import { isUserChromeInstalled } from "@/utils/userchrome-detection";
import { Dispatch, SetStateAction, useEffect, useState } from "react";
import "./app.css";

const getStoredValue = async <T,>(
  key: keyof StorageType,
  fallback: T,
  setState: Dispatch<SetStateAction<T>>,
): Promise<void> => {
  const storedValue = await storage.getItem(`local:${key}`, {
    fallback: fallback,
  });
  setState(storedValue);
};

const setConfigStateFunction = <T extends StorageType[keyof StorageType]>(
  key: keyof StorageType,
  setState: Dispatch<SetStateAction<T>>,
) => {
  return (value: T) => {
    if (key === "widthThreshold" && Number.isNaN(value)) {
      return;
    }

    setState(value);

    const message: ConfigMessageType = {
      changedItem: key,
      newValue: value,
    };

    storage.setItem(`local:${key}`, value);

    browser.runtime.sendMessage(message);
  };
};

function App() {
  const [enabled, setEnabled] = useState<boolean>(STORAGE_DEFAULT.enabled);
  const [widthThreshold, setWidthThreshold] = useState<number>(
    STORAGE_DEFAULT.widthThreshold,
  );
  const [reverseBehavior, setReverseBehavior] = useState<boolean>(
    STORAGE_DEFAULT.reverseBehavior,
  );
  const [hideSidebarOnHorizontal, setHideSidebarOnHorizontal] =
    useState<boolean>(STORAGE_DEFAULT.hideSidebarOnHorizontal);
  const [checkAllWindows, setCheckAllWindows] = useState<boolean>(
    STORAGE_DEFAULT.checkAllWindows,
  );
  const [compactMode, setCompactMode] = useState<CompactModeType>(
    STORAGE_DEFAULT.compactMode,
  );
  const [expandOnHoverPerWindow, setExpandOnHoverPerWindow] = useState<boolean>(
    STORAGE_DEFAULT.expandOnHoverPerWindow,
  );
  const [userChromeInstalled] = useState<boolean>(isUserChromeInstalled);
  const [currentWindowWidth, setCurrentWindowWidth] = useState<number | null>(
    null,
  );

  // Initial state loading from local storage & current window width
  useEffect(() => {
    getStoredValue("enabled", STORAGE_DEFAULT.enabled, setEnabled);
    getStoredValue(
      "widthThreshold",
      STORAGE_DEFAULT.widthThreshold,
      setWidthThreshold,
    );
    getStoredValue(
      "reverseBehavior",
      STORAGE_DEFAULT.reverseBehavior,
      setReverseBehavior,
    );
    getStoredValue(
      "hideSidebarOnHorizontal",
      STORAGE_DEFAULT.hideSidebarOnHorizontal,
      setHideSidebarOnHorizontal,
    );
    getStoredValue(
      "checkAllWindows",
      STORAGE_DEFAULT.checkAllWindows,
      setCheckAllWindows,
    );
    getStoredValue("compactMode", STORAGE_DEFAULT.compactMode, setCompactMode);
    getStoredValue(
      "expandOnHoverPerWindow",
      STORAGE_DEFAULT.expandOnHoverPerWindow,
      setExpandOnHoverPerWindow,
    );

    browser.windows
      .getCurrent()
      .then((win) => {
        if (win.width !== undefined) {
          setCurrentWindowWidth(win.width);
        }
      })
      .catch(() => {
        // Ignore if window query fails in non-standard contexts
      });
  }, []);

  const comparator = reverseBehavior ? ">" : "≤";
  const scopePrefix =
    compactMode === "expandOnHover" && expandOnHoverPerWindow
      ? "Each window"
      : checkAllWindows
        ? "Any open window"
        : "Focused window";
  const actionSummary =
    compactMode === "horizontal"
      ? hideSidebarOnHorizontal
        ? "Horizontal tabs (sidebar hidden)"
        : "Horizontal tabs"
      : "Vertical tabs (expand on hover)";

  const showWindowScope =
    compactMode === "horizontal" || !expandOnHoverPerWindow;

  const userAgent = window.navigator.userAgent.match(/Firefox\/(\d+)/);

  let content = (
    <div className={`settings-body ${!enabled ? "is-disabled" : ""}`}>
      <div>
        <p className="section-label">Compact Mode</p>
        <CompactModeToggle
          state={compactMode}
          setState={setConfigStateFunction("compactMode", setCompactMode)}
        />
      </div>

      <div className="card">
        <WidthThresholdInput
          state={widthThreshold}
          setState={setConfigStateFunction("widthThreshold", setWidthThreshold)}
          currentWindowWidth={currentWindowWidth}
        />
        <div className="card-divider" />
        <ReverseToggle
          state={reverseBehavior}
          setState={setConfigStateFunction(
            "reverseBehavior",
            setReverseBehavior,
          )}
        />
        <div className="live-summary">
          <strong>
            {scopePrefix} {comparator} {widthThreshold}px
          </strong>{" "}
          → {actionSummary}
        </div>
      </div>

      <div className="card">
        {compactMode === "expandOnHover" && (
          <>
            <HoverScopeToggle
              state={expandOnHoverPerWindow}
              setState={setConfigStateFunction(
                "expandOnHoverPerWindow",
                setExpandOnHoverPerWindow,
              )}
            />
            {showWindowScope && <div className="card-divider" />}
          </>
        )}
        {showWindowScope && (
          <>
            <WindowScopeToggle
              state={checkAllWindows}
              setState={setConfigStateFunction(
                "checkAllWindows",
                setCheckAllWindows,
              )}
            />
            {compactMode === "horizontal" && <div className="card-divider" />}
          </>
        )}
        {compactMode === "horizontal" && (
          <HideSidebarToggle
            state={hideSidebarOnHorizontal}
            setState={setConfigStateFunction(
              "hideSidebarOnHorizontal",
              setHideSidebarOnHorizontal,
            )}
          />
        )}
      </div>
    </div>
  );

  let isUnsupported = false;
  if (userAgent === null) {
    isUnsupported = true;
    content = (
      <div className="error-card">
        <strong>Unsupported browser:</strong> Unknown user agent. This extension
        requires Firefox 142 or above.
      </div>
    );
  } else if (parseInt(userAgent[1], 10) < 142) {
    isUnsupported = true;
    content = (
      <div className="error-card">
        <strong>Update required:</strong> This extension requires Firefox 142 or
        above (detected Firefox {userAgent[1]}).
      </div>
    );
  }

  return (
    <div className="popup">
      <header className="header">
        <div className="title-group">
          <h1 className="title">Auto Vertical Tabs</h1>
          {!isUnsupported && (
            <span className="status-pill">
              <span className={`status-dot ${enabled ? "is-active" : ""}`} />
              {enabled ? "Active" : "Paused"}
            </span>
          )}
        </div>
        {!isUnsupported && (
          <EnabledToggle
            state={enabled}
            setState={setConfigStateFunction("enabled", setEnabled)}
          />
        )}
      </header>

      {!isUnsupported && !userChromeInstalled && <SetupWarning />}

      {content}

      <footer className="footer">
        <a
          className="footer-link"
          href="https://github.com/regunakyle/firefox-auto-vertical-tab"
          target="_blank"
          rel="noreferrer"
        >
          <img
            src={githubLogo}
            className="logo logo-invert-light"
            alt="GitHub"
          />
          <span>Source (GPLv3)</span>
        </a>
        <a
          className="footer-link"
          href="https://wxt.dev"
          target="_blank"
          rel="noreferrer"
        >
          <img src={wxtLogo} className="logo" alt="WXT" />
          <span>Built with WXT</span>
        </a>
      </footer>
    </div>
  );
}

export default App;
