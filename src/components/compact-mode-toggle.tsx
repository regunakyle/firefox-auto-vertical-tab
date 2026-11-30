import { InputPropType } from "@/types/input-prop";
import { CompactModeType } from "@/types/storage";

function CompactModeToggle({
  state,
  setState,
}: InputPropType<CompactModeType>) {
  return (
    <div className="input-container">
      <abbr title="How to free horizontal space when a window meets the compact width threshold: switch to horizontal tabs, or keep vertical tabs collapsed and expand on hover (requires companion userChrome.css)">
        Compact Mode:
      </abbr>
      <label>
        <input
          type="radio"
          name="compactMode"
          value="horizontal"
          checked={state === "horizontal"}
          onChange={() => setState("horizontal")}
        />
        Horizontal Tabs
      </label>
      <label>
        <input
          type="radio"
          name="compactMode"
          value="expandOnHover"
          checked={state === "expandOnHover"}
          onChange={() => setState("expandOnHover")}
        />
        Expand on Hover
      </label>
    </div>
  );
}

export default CompactModeToggle;
