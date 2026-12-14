import { invoiceList } from "../lib/invoices";
import styles from "./InvoiceNumbers.module.css";

/**
 * A delivery's facturas in a table cell: one per line, each cut with "…" when
 * too long, so a long one never pushes the other columns out of the table.
 * The full list is in the tooltip and on the delivery's page.
 */
export function InvoiceNumbers({ value }: { value: string }) {
  const { all, shown, hidden } = invoiceList(value);
  return (
    <span className={styles.list} title={all.join("\n")}>
      {shown.map((n) => (
        <span key={n} className={styles.number}>
          {n}
        </span>
      ))}
      {hidden > 0 && <span className={styles.more}>+{hidden} más</span>}
    </span>
  );
}
