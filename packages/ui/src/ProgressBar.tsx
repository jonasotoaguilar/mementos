import "./progress-bar.css";

export interface ProgressBarProps {
  value: number;
  max?: number;
  label: string;
  tone?: "gold" | "red" | "cyan";
}
/** Accessible progress bar; label is announced and value is clamped to [0, max]. */
export function ProgressBar({ value, max = 100, label, tone = "gold" }: ProgressBarProps) {
  const clamped = Math.max(0, Math.min(max, value));
  const percent = max === 0 ? 0 : Math.round((clamped / max) * 100);
  return (
    <div
      className={`m-progress m-progress--${tone}`}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={clamped}
      aria-valuetext={`${percent}%`}
    >
      <div className="m-progress__fill" style={{ width: `${percent}%` }} />
    </div>
  );
}
