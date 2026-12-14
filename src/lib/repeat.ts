import type { CSSProperties } from "react";
import type { Doc } from "../../convex/_generated/dataModel";

/** See `invoiceRepeat` in convex/schema.ts. */
export type InvoiceRepeat = NonNullable<
  NonNullable<Doc<"deliveries">["invoices"]>[number]["repeat"]
>;

type RepeatMeta = {
  label: string;
  /** What its filter chip on Entregas lists. */
  help: string;
  fg: string;
  bg: string;
};

export const REPEAT_META: Record<InvoiceRepeat, RepeatMeta> = {
  seguimiento: {
    label: "Seguimiento",
    help: "Entregas con una factura que ya se había entregado al mismo cliente",
    fg: "#475569",
    bg: "#e2e8f0",
  },
  posible_duplicado: {
    label: "Posible duplicado",
    help: "Entregas con una factura que ya se había entregado a otro cliente, o sin marcarse como seguimiento",
    fg: "#be185d",
    bg: "#fce7f3",
  },
};

/** Same CSS custom properties as the status badge, so it can reuse its styles. */
export function repeatStyle(repeat: InvoiceRepeat): CSSProperties {
  const meta = REPEAT_META[repeat];
  return { "--status-fg": meta.fg, "--status-bg": meta.bg } as CSSProperties;
}

export const REPEATS = Object.keys(REPEAT_META) as InvoiceRepeat[];

export function isRepeat(value: string | null): value is InvoiceRepeat {
  return value !== null && value in REPEAT_META;
}
