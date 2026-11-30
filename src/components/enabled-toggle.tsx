import { InputPropType } from "@/types/input-prop";

function EnabledToggle({ state, setState }: InputPropType<boolean>) {
  return (
    <label
      className="switch"
      title="Enable or pause automatic layout switching"
    >
      <input
        type="checkbox"
        checked={state}
        onChange={(event) => setState(event.target.checked)}
        aria-label="Enable extension"
      />
      <span className="switch-track" />
    </label>
  );
}

export default EnabledToggle;
