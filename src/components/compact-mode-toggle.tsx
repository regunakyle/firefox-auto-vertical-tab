import { InputPropType } from "@/types/input-prop";
import { CompactModeType } from "@/types/storage";

function CompactModeToggle({
  state,
  setState,
}: InputPropType<CompactModeType>) {
  return (
    <div className="mode-grid" role="radiogroup" aria-label="Compact Mode">
      <label
        className={`mode-card ${state === "horizontal" ? "is-selected" : ""}`}
        title="Switch to top horizontal tabs when compact mode triggers"
      >
        <input
          type="radio"
          name="compactMode"
          value="horizontal"
          checked={state === "horizontal"}
          onChange={() => setState("horizontal")}
        />
        <span className="mode-card-header">
          <svg
            className="mode-icon"
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
          >
            <rect
              x="1.5"
              y="2.5"
              width="13"
              height="11"
              rx="2"
              stroke="currentColor"
              strokeWidth="1.4"
            />
            <line
              x1="1.5"
              y1="6"
              x2="14.5"
              y2="6"
              stroke="currentColor"
              strokeWidth="1.4"
            />
          </svg>
          <span className="mode-title">Horizontal Tabs</span>
        </span>
        <span className="mode-desc">Switch to top tab bar</span>
      </label>

      <label
        className={`mode-card ${state === "expandOnHover" ? "is-selected" : ""}`}
        title="Keep vertical tabs collapsed to an icon strip and expand on hover (requires companion userChrome.css)"
      >
        <input
          type="radio"
          name="compactMode"
          value="expandOnHover"
          checked={state === "expandOnHover"}
          onChange={() => setState("expandOnHover")}
        />
        <span className="mode-card-header">
          <svg
            className="mode-icon"
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
          >
            <rect
              x="1.5"
              y="2.5"
              width="13"
              height="11"
              rx="2"
              stroke="currentColor"
              strokeWidth="1.4"
            />
            <line
              x1="5.5"
              y1="2.5"
              x2="5.5"
              y2="13.5"
              stroke="currentColor"
              strokeWidth="1.4"
            />
            <path
              d="M8.5 8H12M10.5 6.3L12.2 8L10.5 9.7"
              stroke="currentColor"
              strokeWidth="1.3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span className="mode-title">Expand on Hover</span>
        </span>
        <span className="mode-desc">Collapse to icon strip</span>
      </label>
    </div>
  );
}

export default CompactModeToggle;
