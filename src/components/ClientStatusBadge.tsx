import {
  CLIENT_STATUS_META,
  clientStatusHelp,
  clientStatusStyle,
  type ClientStatus,
} from "../lib/clientStatus";
import styles from "./StatusBadge.module.css";

/** Whether a client is active, inactive or still a prospect. Looks like the status badge of a delivery. */
export function ClientStatusBadge({
  status,
  inactiveAfterDays,
  size,
}: {
  status: ClientStatus;
  /** The company's, for what the badge says it means. */
  inactiveAfterDays: number;
  size?: "large" | "small";
}) {
  return (
    <span
      className={`${styles.badge} ${size ? styles[size] : ""}`}
      style={clientStatusStyle(status)}
      title={clientStatusHelp(status, inactiveAfterDays)}
    >
      <i className={styles.dot} />
      {CLIENT_STATUS_META[status].label}
    </span>
  );
}

/**
 * Only the colour of the status, where there is no room for the badge.
 * `decorative` when its name is written beside it.
 */
export function ClientStatusDot({
  status,
  decorative,
}: {
  status: ClientStatus;
  decorative?: boolean;
}) {
  const label = CLIENT_STATUS_META[status].label;
  return (
    <i
      className={styles.statusDot}
      style={clientStatusStyle(status)}
      {...(decorative ? { "aria-hidden": true } : { role: "img", "aria-label": label, title: label })}
    />
  );
}
