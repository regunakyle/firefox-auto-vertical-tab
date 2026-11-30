import { InputPropType } from "@/types/input-prop";

function HoverScopeToggle({ state, setState }: InputPropType<boolean>) {
  return (
    <div className="setting-row">
      <div className="setting-info">
        <span className="setting-title">Hover Scope</span>
        <span className="setting-desc">
          Collapse each window independently or all together
        </span>
      </div>
      <div className="segmented" role="radiogroup" aria-label="Hover Scope">
        <label className={`segmented-option ${state ? "is-selected" : ""}`}>
          <input
            type="radio"
            name="expandOnHoverPerWindow"
            value="perWindow"
            checked={state}
            onChange={() => setState(true)}
          />
          Per Window
        </label>
        <label className={`segmented-option ${!state ? "is-selected" : ""}`}>
          <input
            type="radio"
            name="expandOnHoverPerWindow"
            value="allWindows"
            checked={!state}
            onChange={() => setState(false)}
          />
          All
        </label>
      </div>
    </div>
  );
}

export default HoverScopeToggle;
