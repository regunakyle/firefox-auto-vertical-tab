import { InputPropType } from "@/types/input-prop";

type WidthThresholdInputProps = InputPropType<number> & {
  currentWindowWidth?: number | null;
};

function WidthThresholdInput({
  state,
  setState,
  currentWindowWidth,
}: WidthThresholdInputProps) {
  return (
    <>
      <div className="setting-row">
        <div className="setting-info">
          <label className="setting-title" htmlFor="width-threshold-input">
            Width Threshold
          </label>
          <span className="setting-desc">
            Window width breakpoint for compact mode
          </span>
        </div>
        <div className="threshold-input-wrap">
          <input
            id="width-threshold-input"
            className="threshold-input"
            type="number"
            value={state}
            min={0}
            step={10}
            onChange={(event) => {
              const parsed = parseInt(event.target.value, 10);
              if (!Number.isNaN(parsed) && parsed >= 0) {
                setState(parsed);
              }
            }}
          />
          <span className="threshold-unit">px</span>
        </div>
      </div>
      {currentWindowWidth !== null && currentWindowWidth !== undefined && (
        <div className="threshold-meta">
          <span>Current window: {currentWindowWidth} px</span>
          <button
            type="button"
            className="pill-btn"
            onClick={() => setState(currentWindowWidth)}
          >
            Use current
          </button>
        </div>
      )}
    </>
  );
}

export default WidthThresholdInput;
