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

    let interval: ReturnType<typeof setInterval> | null = null;
    const overriddenKeys = new Set<keyof StorageType>();
    const config: StorageType = {
      enabled: STORAGE_DEFAULT.enabled,
      widthThreshold: STORAGE_DEFAULT.widthThreshold,
      reverseBehavior: STORAGE_DEFAULT.reverseBehavior,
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

    const toggleVerticalTab = () => {
      browser.windows.getLastFocused().then((window) => {
        if (window.width) {
          if (window.width <= config.widthThreshold) {
            // @ts-expect-error browserSettings does not exist in WxtBrowser
            browser.browserSettings.verticalTabs.set({
              value: !config.reverseBehavior,
            });
          } else {
            // @ts-expect-error browserSettings does not exist in WxtBrowser
            browser.browserSettings.verticalTabs.set({
              value: config.reverseBehavior,
            });
          }
        }
      });
    };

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
            default:
              console.error(`Unknown key: ${key} with value: ${value}`);
          }
        }
      }),
    ).then(() => {
      if (config.enabled && !interval) {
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
          break;
        case "enabled":
          config.enabled = message.newValue as boolean;

          if (message.newValue && !interval) {
            interval = setInterval(toggleVerticalTab, delay);
            console.log(`Interval started, ID: ${interval}`);
          }
          if (!message.newValue && interval) {
            console.log(`Clearing interval, ID: ${interval}`);
            clearInterval(interval);
            interval = null;
          }
          break;
        case "reverseBehavior":
          config.reverseBehavior = message.newValue as boolean;
          break;
        default:
          console.error(
            `Unexpected message: changedItem ${message.changedItem} with newValue ${message.newValue}`,
          );
      }
    });
  },
});
