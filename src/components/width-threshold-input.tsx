import { InputPropType } from "@/types/input-prop";

function WidthThresholdInput({ state, setState }: InputPropType<number>) {
  return (
    <div className="input-container">
      <label>
        <abbr title="Switch to horizontal tabs when window width is at or below (or above when reversed) this value; otherwise use vertical tabs">
          Width Threshold (in pixels):
        </abbr>

        <input
          type="number"
          value={state}
          min={0}
          onChange={(event) => setState(parseInt(event.target.value))}
        />
      </label>
    </div>
  );
}

export default WidthThresholdInput;
