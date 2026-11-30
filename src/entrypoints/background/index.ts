import { browser, defineBackground, storage, StorageItemKey } from "#imports";
import { ConfigMessageType } from "@/types/message";
import { StorageType } from "@/types/storage";
import { STORAGE_DEFAULT } from "@/utils/storage_defaults";

export default defineBackground({
  // Set manifest options
  persistent: false,
  type: "module",

  // Executed when background is loaded, CANNOT BE ASYNC
  main() {
    // Assume that user agent cannot be modified by third parties in background scripts
    const userAgent = window.navigator.userAgent.match(/Firefox\/(\d+)/);
    const delay = 100;
    const HIDE_SIDEBAR_PREFACE = "\u2063\u200B";

    let interval: ReturnType<typeof setInterval> | null = null;
    let lastVerticalTabState: boolean | null = null;
    let isChecking = false;
    const overriddenKeys = new Set<keyof StorageType>();
    const config: StorageType = {
      enabled: STORAGE_DEFAULT.enabled,
      widthThreshold: STORAGE_DEFAULT.widthThreshold,
      reverseBehavior: STORAGE_DEFAULT.reverseBehavior,
      hideSidebarOnHorizontal: STORAGE_DEFAULT.hideSidebarOnHorizontal,
      checkAllWindows: STORAGE_DEFAULT.checkAllWindows,
    };

    if (userAgent === null) {
      console.error("Unknown user agent");
      return;
    } else if (parseInt(userAgent[1]) < 142) {
      console.error(
        `This extension requires Firefox 142 or above. Your version: ${userAgent[1]}`,
      );
      return;
    }

    const isCompactWidth = (width: number) =>
      config.reverseBehavior
        ? width > config.widthThreshold
        : width <= config.widthThreshold;

    const toggleVerticalTab = () => {
      if (!config.enabled || isChecking) {
        return;
      }
      isChecking = true;

      const fetchWindows = config.checkAllWindows
        ? browser.windows.getAll({ windowTypes: ["normal"] })
        : browser.windows
            .getLastFocused({ windowTypes: ["normal"] })
            .then((win) => (win ? [win] : []));

      fetchWindows
        .then((windows) => {
          if (!config.enabled) {
            return;
          }

          const eligibleWindows = windows.filter(
            (win) =>
              win.type === "normal" &&
              win.state !== "minimized" &&
              win.width !== undefined,
          );
          if (eligibleWindows.length === 0) {
            return;
          }

          const hasCompactWindow = eligibleWindows.some(
            (win) => win.width !== undefined && isCompactWidth(win.width),
          );
          const shouldEnableVerticalTab = !hasCompactWindow;

          if (shouldEnableVerticalTab !== lastVerticalTabState) {
            lastVerticalTabState = shouldEnableVerticalTab;
            // @ts-expect-error browserSettings does not exist in WxtBrowser
            browser.browserSettings.verticalTabs
              .set({ value: shouldEnableVerticalTab })
              .catch((error: unknown) => {
                console.error(error);
                lastVerticalTabState = null;
              });
          }
        })
        .catch((error: unknown) => {
          console.error(error);
        })
        .finally(() => {
          isChecking = false;
        });
    };

    // @ts-expect-error browserSettings does not exist in WxtBrowser
    browser.browserSettings.verticalTabs.onChange.addListener(
      (details: { value: boolean }) => {
        lastVerticalTabState = details.value;
      },
    );

    const getSidebarPreface = () =>
      config.enabled && config.hideSidebarOnHorizontal
        ? HIDE_SIDEBAR_PREFACE
        : "";

    const applySidebarPrefaceToWindow = (windowId: number | undefined) => {
      if (windowId === undefined) {
        return;
      }
      browser.windows
        .update(windowId, {
          // @ts-expect-error titlePreface is Firefox-only
          titlePreface: getSidebarPreface(),
        })
        .catch((error: unknown) => {
          console.error(error);
        });
    };

    const syncSidebarPreface = () => {
      browser.windows.getAll().then((windows) => {
        windows.forEach((win) => applySidebarPrefaceToWindow(win.id));
      });
    };

    browser.windows.onCreated.addListener((createdWindow) => {
      applySidebarPrefaceToWindow(createdWindow.id);
    });

    /* Init:
     * 1. Set default values into local storage if they don't exist
     * 2. Once all settings are loaded, if enabled, start an interval that auto toggle vertical tab
     */
    Promise.all(
      Object.keys(STORAGE_DEFAULT).map(async (key) => {
        const typedKey = key as keyof StorageType;
        const storageKey = `local:${key}` as StorageItemKey;
        const value = await storage.getItem(storageKey);

        if (value === null) {
          await storage.setItem(storageKey, STORAGE_DEFAULT[typedKey]);
        } else if (!overriddenKeys.has(typedKey)) {
          switch (key) {
            case "reverseBehavior":
              config.reverseBehavior = value as boolean;
              break;
            case "widthThreshold":
              config.widthThreshold = value as number;
              break;
            case "enabled":
              config.enabled = value as boolean;
              break;
            case "hideSidebarOnHorizontal":
              config.hideSidebarOnHorizontal = value as boolean;
              break;
            case "checkAllWindows":
              config.checkAllWindows = value as boolean;
              break;
            default:
              console.error(`Unknown key: ${key} with value: ${value}`);
          }
        }
      }),
    ).then(() => {
      syncSidebarPreface();
      if (config.enabled && !interval) {
        toggleVerticalTab();
        interval = setInterval(toggleVerticalTab, delay);
        console.log(`Interval started, ID: ${interval}`);
      }
    });

    browser.runtime.onMessage.addListener((message: ConfigMessageType) => {
      console.log(message);
      overriddenKeys.add(message.changedItem);

      switch (message.changedItem) {
        case "widthThreshold":
          if (Number.isNaN(message.newValue)) {
            config.widthThreshold = 0;
          } else {
            config.widthThreshold = message.newValue as number;
          }
          lastVerticalTabState = null;
          if (config.enabled) {
            toggleVerticalTab();
          }
          break;
        case "enabled":
          config.enabled = message.newValue as boolean;
          lastVerticalTabState = null;
          syncSidebarPreface();

          if (message.newValue) {
            toggleVerticalTab();
            if (!interval) {
              interval = setInterval(toggleVerticalTab, delay);
              console.log(`Interval started, ID: ${interval}`);
            }
          }
          if (!message.newValue && interval) {
            console.log(`Clearing interval, ID: ${interval}`);
            clearInterval(interval);
            interval = null;
          }
          break;
        case "reverseBehavior":
          config.reverseBehavior = message.newValue as boolean;
          lastVerticalTabState = null;
          if (config.enabled) {
            toggleVerticalTab();
          }
          break;
        case "hideSidebarOnHorizontal":
          config.hideSidebarOnHorizontal = message.newValue as boolean;
          syncSidebarPreface();
          break;
        case "checkAllWindows":
          config.checkAllWindows = message.newValue as boolean;
          lastVerticalTabState = null;
          if (config.enabled) {
            toggleVerticalTab();
          }
          break;
        default:
          console.error(
            `Unexpected message: changedItem ${message.changedItem} with newValue ${message.newValue}`,
          );
      }
    });
  },
});
