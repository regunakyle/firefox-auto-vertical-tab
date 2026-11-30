import { browser, defineBackground, storage, StorageItemKey } from "#imports";
import { ConfigMessageType } from "@/types/message";
import { CompactModeType, StorageType } from "@/types/storage";
import { STORAGE_DEFAULT } from "@/utils/storage_defaults";

export default defineBackground({
  // Set manifest options
  persistent: false,
  type: "module",

  // Executed when background is loaded, CANNOT BE ASYNC
  main() {
    // Assume that user agent cannot be modified by third parties in background scripts
    const userAgent = window.navigator.userAgent.match(/Firefox\/(\d+)/);
    const ACTIVE_POLL_MS = 100;
    const IDLE_POLL_MS = 350;
    const UNFOCUSED_POLL_MS = 1500;
    const ACTIVE_BURST_MS = 5000;
    const HIDE_SIDEBAR_PREFACE = "\u2063\u200B";
    const EXPAND_ON_HOVER_PREFACE = "\u200B\u2063";

    const windowsApi = browser.windows as typeof browser.windows & {
      onBoundsChanged?: {
        addListener: (callback: () => void) => void;
      };
    };
    const hasNativeBoundsEvent = Boolean(
      windowsApi.onBoundsChanged?.addListener,
    );

    let pollTimeout: ReturnType<typeof setTimeout> | null = null;
    let lastVerticalTabState: boolean | null = null;
    let isChecking = false;
    let pendingEvaluation = false;
    let isBrowserFocused = true;
    let lastFocusedNormalWindowId: number | null = null;
    let activeUntil = 0;
    const lastAppliedPrefaceByWindow = new Map<number, string>();
    const lastWindowGeometry = new Map<number, string>();
    const overriddenKeys = new Set<keyof StorageType>();
    const config: StorageType = {
      enabled: STORAGE_DEFAULT.enabled,
      widthThreshold: STORAGE_DEFAULT.widthThreshold,
      reverseBehavior: STORAGE_DEFAULT.reverseBehavior,
      hideSidebarOnHorizontal: STORAGE_DEFAULT.hideSidebarOnHorizontal,
      checkAllWindows: STORAGE_DEFAULT.checkAllWindows,
      compactMode: STORAGE_DEFAULT.compactMode,
      expandOnHoverPerWindow: STORAGE_DEFAULT.expandOnHoverPerWindow,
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

    const isEligibleNormalWindow = (win: {
      type?: string;
      state?: string;
      width?: number;
    }) =>
      win.type === "normal" &&
      win.state !== "minimized" &&
      win.width !== undefined;

    const setVerticalTabs = (shouldEnable: boolean) => {
      if (shouldEnable !== lastVerticalTabState) {
        lastVerticalTabState = shouldEnable;
        // @ts-expect-error browserSettings does not exist in WxtBrowser
        browser.browserSettings.verticalTabs
          .set({ value: shouldEnable })
          .catch((error: unknown) => {
            console.error(error);
            lastVerticalTabState = null;
          });
      }
    };

    const applyWindowPreface = (
      windowId: number | undefined,
      preface: string,
    ) => {
      if (
        windowId === undefined ||
        lastAppliedPrefaceByWindow.get(windowId) === preface
      ) {
        return;
      }

      lastAppliedPrefaceByWindow.set(windowId, preface);
      browser.windows
        .update(windowId, {
          // @ts-expect-error titlePreface is Firefox-only
          titlePreface: preface,
        })
        .catch((error: unknown) => {
          console.error(error);
          lastAppliedPrefaceByWindow.delete(windowId);
        });
    };

    const clearAllWindowPrefaces = () => {
      browser.windows
        .getAll()
        .then((windows) => {
          windows.forEach((win) => applyWindowPreface(win.id, ""));
        })
        .catch((error: unknown) => {
          console.error(error);
        });
    };

    const clearPollTimeout = () => {
      if (pollTimeout !== null) {
        clearTimeout(pollTimeout);
        pollTimeout = null;
      }
    };

    const getNextPollDelay = () => {
      if (Date.now() < activeUntil) {
        return ACTIVE_POLL_MS;
      }
      return isBrowserFocused ? IDLE_POLL_MS : UNFOCUSED_POLL_MS;
    };

    const scheduleNextEvaluation = () => {
      clearPollTimeout();
      if (!config.enabled || hasNativeBoundsEvent) {
        return;
      }
      pollTimeout = setTimeout(() => {
        pollTimeout = null;
        evaluateLayout();
      }, getNextPollDelay());
    };

    const updateGeometrySnapshot = (
      allWindows: Awaited<ReturnType<typeof browser.windows.getAll>>,
    ): boolean => {
      let changed = false;
      const seenIds = new Set<number>();

      for (const win of allWindows) {
        if (win.id === undefined) {
          continue;
        }
        seenIds.add(win.id);
        const snapshot = `${win.width ?? ""}:${win.state ?? ""}`;
        const previous = lastWindowGeometry.get(win.id);
        if (previous !== undefined && previous !== snapshot) {
          changed = true;
        }
        lastWindowGeometry.set(win.id, snapshot);
      }

      for (const id of lastWindowGeometry.keys()) {
        if (!seenIds.has(id)) {
          lastWindowGeometry.delete(id);
        }
      }

      return changed;
    };

    const getGlobalEligibleWindows = async (
      allWindows: Awaited<ReturnType<typeof browser.windows.getAll>>,
    ) => {
      if (config.checkAllWindows) {
        return allWindows.filter(isEligibleNormalWindow);
      }

      const focusedNormal = allWindows.find(
        (win) => win.focused && isEligibleNormalWindow(win),
      );
      if (focusedNormal) {
        lastFocusedNormalWindowId = focusedNormal.id ?? null;
        return [focusedNormal];
      }

      if (lastFocusedNormalWindowId !== null) {
        const cachedFocused = allWindows.find(
          (win) =>
            win.id === lastFocusedNormalWindowId && isEligibleNormalWindow(win),
        );
        if (cachedFocused) {
          return [cachedFocused];
        }
      }

      const focusedWindow = await browser.windows.getLastFocused({
        windowTypes: ["normal"],
      });
      if (focusedWindow && isEligibleNormalWindow(focusedWindow)) {
        lastFocusedNormalWindowId = focusedWindow.id ?? null;
        return [focusedWindow];
      }
      return [];
    };

    const evaluateLayout = () => {
      if (!config.enabled) {
        return;
      }
      if (isChecking) {
        pendingEvaluation = true;
        return;
      }
      clearPollTimeout();
      isChecking = true;

      browser.windows
        .getAll()
        .then(async (allWindows) => {
          if (!config.enabled) {
            return;
          }

          if (updateGeometrySnapshot(allWindows)) {
            activeUntil = Date.now() + ACTIVE_BURST_MS;
          }

          if (config.compactMode === "horizontal") {
            const eligibleWindows = await getGlobalEligibleWindows(allWindows);
            if (eligibleWindows.length > 0) {
              const hasCompactWindow = eligibleWindows.some(
                (win) => win.width !== undefined && isCompactWidth(win.width),
              );
              setVerticalTabs(!hasCompactWindow);
            }

            const preface = config.hideSidebarOnHorizontal
              ? HIDE_SIDEBAR_PREFACE
              : "";
            allWindows.forEach((win) => applyWindowPreface(win.id, preface));
            return;
          }

          setVerticalTabs(true);

          if (config.expandOnHoverPerWindow) {
            allWindows.forEach((win) => {
              const shouldHover =
                isEligibleNormalWindow(win) &&
                win.width !== undefined &&
                isCompactWidth(win.width);
              applyWindowPreface(
                win.id,
                shouldHover ? EXPAND_ON_HOVER_PREFACE : "",
              );
            });
            return;
          }

          const eligibleWindows = await getGlobalEligibleWindows(allWindows);
          if (eligibleWindows.length > 0) {
            const hasCompactWindow = eligibleWindows.some(
              (win) => win.width !== undefined && isCompactWidth(win.width),
            );
            const preface = hasCompactWindow ? EXPAND_ON_HOVER_PREFACE : "";
            allWindows.forEach((win) => applyWindowPreface(win.id, preface));
          }
        })
        .catch((error: unknown) => {
          console.error(error);
        })
        .finally(() => {
          isChecking = false;
          if (pendingEvaluation) {
            pendingEvaluation = false;
            evaluateLayout();
          } else if (config.enabled) {
            scheduleNextEvaluation();
          }
        });
    };

    // @ts-expect-error browserSettings does not exist in WxtBrowser
    browser.browserSettings.verticalTabs.onChange.addListener(
      (details: { value: boolean }) => {
        lastVerticalTabState = details.value;
      },
    );

    if (hasNativeBoundsEvent) {
      windowsApi.onBoundsChanged!.addListener(() => {
        if (config.enabled) {
          evaluateLayout();
        }
      });
    }

    browser.windows.onFocusChanged.addListener((windowId) => {
      if (windowId === browser.windows.WINDOW_ID_NONE) {
        isBrowserFocused = false;
        if (config.enabled && !isChecking) {
          scheduleNextEvaluation();
        }
        return;
      }

      isBrowserFocused = true;
      if (config.enabled) {
        evaluateLayout();
      }
    });

    browser.windows.onCreated.addListener((createdWindow) => {
      if (config.enabled) {
        evaluateLayout();
      } else {
        applyWindowPreface(createdWindow.id, "");
      }
    });

    browser.windows.onRemoved.addListener((windowId) => {
      lastAppliedPrefaceByWindow.delete(windowId);
      lastWindowGeometry.delete(windowId);
      if (lastFocusedNormalWindowId === windowId) {
        lastFocusedNormalWindowId = null;
      }
      if (config.enabled) {
        evaluateLayout();
      }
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
            case "compactMode":
              config.compactMode = value as CompactModeType;
              break;
            case "expandOnHoverPerWindow":
              config.expandOnHoverPerWindow = value as boolean;
              break;
            default:
              console.error(`Unknown key: ${key} with value: ${value}`);
          }
        }
      }),
    ).then(() => {
      if (config.enabled) {
        evaluateLayout();
      } else {
        clearPollTimeout();
        clearAllWindowPrefaces();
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
            evaluateLayout();
          }
          break;
        case "enabled":
          config.enabled = message.newValue as boolean;
          lastVerticalTabState = null;

          if (message.newValue) {
            evaluateLayout();
          } else {
            activeUntil = 0;
            clearPollTimeout();
            clearAllWindowPrefaces();
          }
          break;
        case "reverseBehavior":
          config.reverseBehavior = message.newValue as boolean;
          lastVerticalTabState = null;
          if (config.enabled) {
            evaluateLayout();
          }
          break;
        case "hideSidebarOnHorizontal":
          config.hideSidebarOnHorizontal = message.newValue as boolean;
          if (config.enabled) {
            evaluateLayout();
          }
          break;
        case "checkAllWindows":
          config.checkAllWindows = message.newValue as boolean;
          lastVerticalTabState = null;
          if (config.enabled) {
            evaluateLayout();
          }
          break;
        case "compactMode":
          config.compactMode = message.newValue as CompactModeType;
          lastVerticalTabState = null;
          if (config.enabled) {
            evaluateLayout();
          }
          break;
        case "expandOnHoverPerWindow":
          config.expandOnHoverPerWindow = message.newValue as boolean;
          lastVerticalTabState = null;
          if (config.enabled) {
            evaluateLayout();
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
