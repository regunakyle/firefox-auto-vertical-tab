import { InputPropType } from "@/types/input-prop";

function WindowScopeToggle({ state, setState }: InputPropType<boolean>) {
  return (
    <div className="setting-row">
      <div className="setting-info">
        <span className="setting-title">Window Scope</span>
        <span className="setting-desc">
          Check any open window or only the focused one
        </span>
      </div>
      <div className="segmented" role="radiogroup" aria-label="Window Scope">
        <label className={`segmented-option ${state ? "is-selected" : ""}`}>
          <input
            type="radio"
            name="checkAllWindows"
            value="any"
            checked={state}
            onChange={() => setState(true)}
          />
          Any Open
        </label>
        <label className={`segmented-option ${!state ? "is-selected" : ""}`}>
          <input
            type="radio"
            name="checkAllWindows"
            value="focused"
            checked={!state}
            onChange={() => setState(false)}
          />
          Focused
        </label>
      </div>
    </div>
  );
}

export default WindowScopeToggle;
