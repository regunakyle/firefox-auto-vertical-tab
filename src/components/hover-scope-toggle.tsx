import { InputPropType } from "@/types/input-prop";

function HoverScopeToggle({ state, setState }: InputPropType<boolean>) {
  return (
    <div className="input-container">
      <abbr title="Apply expand-on-hover independently to each window based on its own width, or to all windows together using Window Scope">
        Hover Scope:
      </abbr>
      <label>
        <input
          type="radio"
          name="expandOnHoverPerWindow"
          value="perWindow"
          checked={state}
          onChange={() => setState(true)}
        />
        Per Window
      </label>
      <label>
        <input
          type="radio"
          name="expandOnHoverPerWindow"
          value="allWindows"
          checked={!state}
          onChange={() => setState(false)}
        />
        All Windows
      </label>
    </div>
  );
}

export default HoverScopeToggle;
