import { InputPropType } from "@/types/input-prop";

function HideSidebarToggle({ state, setState }: InputPropType<boolean>) {
  return (
    <div className="input-container">
      <abbr title="Hide Firefox's sidebar when horizontal tabs are active (requires companion userChrome.css)">
        Hide Sidebar (Horizontal):
      </abbr>
      <label>
        <input
          type="radio"
          name="hideSidebarOnHorizontal"
          value="enabled"
          checked={state}
          onChange={() => setState(true)}
        />
        Yes
      </label>
      <label>
        <input
          type="radio"
          name="hideSidebarOnHorizontal"
          value="disabled"
          checked={!state}
          onChange={() => setState(false)}
        />
        No
      </label>
    </div>
  );
}

export default HideSidebarToggle;
