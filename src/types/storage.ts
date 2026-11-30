export type CompactModeType = "horizontal" | "expandOnHover";

export type StorageType = {
  enabled: boolean;
  widthThreshold: number;
  reverseBehavior: boolean;
  hideSidebarOnHorizontal: boolean;
  checkAllWindows: boolean;
  compactMode: CompactModeType;
  expandOnHoverPerWindow: boolean;
};
