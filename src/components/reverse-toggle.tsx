import { InputPropType } from "@/types/input-prop";

function ReverseToggle({ state, setState }: InputPropType<boolean>) {
  return (
    <div className="setting-row">
      <div className="setting-info">
        <span className="setting-title">Reverse Threshold</span>
        <span className="setting-desc">
          Trigger compact mode when wider than threshold
        </span>
      </div>
      <label className="switch">
        <input
          type="checkbox"
          checked={state}
          onChange={(event) => setState(event.target.checked)}
          aria-label="Reverse threshold direction"
        />
        <span className="switch-track" />
      </label>
    </div>
  );
}

export default ReverseToggle;
