import { PAYMENT_META, type Payment } from "../lib/payment";
import { CheckIcon, ClockIcon } from "./Icons";
import styles from "./StatusBadge.module.css";

/**
 * Neutral, outlined and with an icon, so it never takes a status's colour:
 * beside the status badge, color says the status and only the status.
 */
export function PaymentBadge({ payment, large }: { payment: Payment; large?: boolean }) {
  const Icon = payment === "pagado" ? CheckIcon : ClockIcon;
  return (
    <span className={`${styles.badge} ${styles.payment} ${large ? styles.large : ""}`}>
      <Icon size={large ? 15 : 14} strokeWidth={2.4} />
      {PAYMENT_META[payment].label}
    </span>
  );
}
