import { InputPropType } from "@/types/input-prop";

function HideSidebarToggle({ state, setState }: InputPropType<boolean>) {
  return (
    <div className="setting-row">
      <div className="setting-info">
        <span className="setting-title">Hide Sidebar</span>
        <span className="setting-desc">
          Hide sidebar completely in horizontal tabs mode
        </span>
      </div>
      <label
        className="switch"
        title="Requires companion userChrome.css in your Firefox profile"
      >
        <input
          type="checkbox"
          checked={state}
          onChange={(event) => setState(event.target.checked)}
          aria-label="Hide sidebar in horizontal tabs mode"
        />
        <span className="switch-track" />
      </label>
    </div>
  );
}

export default HideSidebarToggle;
