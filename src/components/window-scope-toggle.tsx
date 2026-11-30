import { InputPropType } from "@/types/input-prop";

function WindowScopeToggle({ state, setState }: InputPropType<boolean>) {
  return (
    <div className="input-container">
      <abbr title="Check the width of any open normal Firefox window (ignoring minimized windows and popups), or only the currently focused window">
        Window Scope:
      </abbr>
      <label>
        <input
          type="radio"
          name="checkAllWindows"
          value="any"
          checked={state}
          onChange={() => setState(true)}
        />
        Any Open
      </label>
      <label>
        <input
          type="radio"
          name="checkAllWindows"
          value="focused"
          checked={!state}
          onChange={() => setState(false)}
        />
        Focused Only
      </label>
    </div>
  );
}

export default WindowScopeToggle;
