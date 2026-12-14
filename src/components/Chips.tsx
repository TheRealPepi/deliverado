import styles from "./Chips.module.css";

type Option<T extends string> = { value: T; label: string };

/** One answer out of a few short ones, all on screen. */
export function Chips<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  /** What is being asked, for screen readers. */
  label: string;
  options: readonly Option<T>[];
  value: T | undefined;
  onChange: (value: T) => void;
}) {
  return (
    <div className={styles.chips} role="radiogroup" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          className={styles.chip}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
