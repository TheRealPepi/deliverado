import type { CSSProperties, ReactNode } from "react";
import { HelpTip } from "./Tooltip";
import styles from "./CountChips.module.css";

/**
 * A filter that counts: "all" and one button per value, each with how many
 * rows it has. A tap on the chosen one goes back to all.
 */
export function CountChips<K extends string>({
  label,
  allLabel,
  total,
  options,
  selected,
  onSelect,
  compact,
  className = "",
  extra,
}: {
  /** What it filters by, for screen readers. */
  label: string;
  /** "Todas" or "Todos", as the rows are called. */
  allLabel: string;
  total: number;
  options: readonly {
    key: K;
    label: string;
    count: number;
    /** Its color, as `--status-fg` and `--status-bg`. */
    style?: CSSProperties;
    title?: string;
  }[];
  selected: K | null;
  onSelect: (key: K | null) => void;
  /** Small, with the name before the count: for a filter inside a card. */
  compact?: boolean;
  className?: string;
  /** Another filter in the same row, after a divider: a `ToggleChip`. */
  extra?: ReactNode;
}) {
  const chip = compact ? styles.compactChip : styles.chip;
  const active = compact ? styles.compactActive : styles.chipActive;
  const content = (name: string, count: number) =>
    compact ? (
      <>
        {name} <strong>{count}</strong>
      </>
    ) : (
      <>
        <strong>{count}</strong>
        <span>{name}</span>
      </>
    );

  return (
    <div
      className={`${compact ? styles.compactChips : styles.chips} ${className}`}
      role="group"
      aria-label={label}
    >
      <button
        type="button"
        className={`${chip} ${compact ? "" : styles.chipAll} ${selected === null ? active : ""}`}
        aria-pressed={selected === null}
        onClick={() => onSelect(null)}
      >
        {content(allLabel, total)}
      </button>
      {options.map((option) => (
        <button
          key={option.key}
          type="button"
          className={`${chip} ${selected === option.key ? active : ""}`}
          style={option.style}
          title={option.title}
          aria-pressed={selected === option.key}
          onClick={() => onSelect(selected === option.key ? null : option.key)}
        >
          {content(option.label, option.count)}
        </button>
      ))}
      {extra && (
        <>
          <span className={styles.divider} aria-hidden />
          {extra}
        </>
      )}
    </div>
  );
}

/**
 * A chip that turns a filter on and off, beside the ones of `CountChips`
 * (its `extra`) and combined with whichever of them is chosen.
 */
export function ToggleChip({
  label,
  count,
  style,
  title,
  help,
  pressed,
  onToggle,
}: {
  label: string;
  count: number;
  /** Its color, as `--status-fg` and `--status-bg`. */
  style?: CSSProperties;
  title?: string;
  /** What it lists, in a "?" at its top right corner. */
  help?: ReactNode;
  pressed: boolean;
  onToggle: () => void;
}) {
  const chip = (
    <button
      type="button"
      className={`${styles.chip} ${pressed ? styles.chipActive : ""}`}
      style={style}
      title={help ? undefined : title}
      aria-pressed={pressed}
      onClick={onToggle}
    >
      <strong>{count}</strong>
      <span>{label}</span>
    </button>
  );
  if (!help) return chip;
  // Beside the chip, not in it: a button can't hold another one.
  return (
    <span className={styles.chipWrap} style={style}>
      {chip}
      <HelpTip label={`¿Qué es ${label}?`} size={15} className={styles.chipHelp}>
        {help}
      </HelpTip>
    </span>
  );
}
