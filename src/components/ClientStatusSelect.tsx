import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { CLIENT_STATUS_META, CLIENT_STATUSES, clientStatusStyle, type ClientStatus } from "../lib/clientStatus";
import styles from "./ClientStatusSelect.module.css";
import { CheckIcon, ChevronDownIcon } from "./Icons";
import badge from "./StatusBadge.module.css";

/** What choosing each status does, said before it is chosen. */
const EFFECT: Record<ClientStatus, string> = {
  activo: "Los días sin entregas se cuentan de nuevo desde hoy.",
  inactivo: "Hasta su siguiente entrega. Los choferes lo siguen viendo.",
  prospecto: "Los choferes dejan de verlo hasta su siguiente pedido o entrega.",
};

/** A client's status badge that opens a menu, for the office to change it. */
export function ClientStatusSelect({
  value,
  onChange,
  disabled,
}: {
  value: ClientStatus;
  onChange: (status: ClientStatus) => void;
  /** While a change is being saved. */
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);

  const items = () => [...(menu.current?.querySelectorAll("button") ?? [])];

  useEffect(() => {
    if (!open) return;
    // Starts on the one it has now.
    menu.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
    const onPointerDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  function close() {
    setOpen(false);
    trigger.current?.focus();
  }

  function onMenuKey(e: KeyboardEvent) {
    const all = items();
    const at = all.indexOf(document.activeElement as HTMLButtonElement);
    const next = {
      ArrowDown: (at + 1) % all.length,
      ArrowUp: (at - 1 + all.length) % all.length,
      Home: 0,
      End: all.length - 1,
    }[e.key];
    if (next !== undefined) all[next].focus();
    else if (e.key === "Escape") close();
    else return;
    e.preventDefault();
  }

  return (
    <div
      ref={root}
      className={styles.root}
      // Tabbing out of the menu closes it. Safari says nowhere when a button is tapped.
      onBlur={(e) => {
        if (e.relatedTarget && !root.current?.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <button
        ref={trigger}
        type="button"
        className={`${badge.badge} ${badge.large} ${styles.trigger}`}
        style={clientStatusStyle(value)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-busy={disabled}
        aria-label={`Tipo de cliente: ${CLIENT_STATUS_META[value].label}. Cambiar`}
        onClick={() => !disabled && setOpen(!open)}
        onKeyDown={(e) => {
          if (e.key !== "ArrowDown" || open || disabled) return;
          e.preventDefault();
          setOpen(true);
        }}
      >
        <i className={badge.dot} />
        {CLIENT_STATUS_META[value].label}
        <ChevronDownIcon size={16} />
      </button>
      {open && (
        <div
          ref={menu}
          className={styles.menu}
          role="menu"
          aria-label="Cambiar el tipo de cliente"
          onKeyDown={onMenuKey}
        >
          {CLIENT_STATUSES.map((status) => (
            <button
              key={status}
              type="button"
              role="menuitemradio"
              aria-checked={status === value}
              tabIndex={-1}
              className={styles.option}
              style={clientStatusStyle(status)}
              onClick={() => {
                close();
                if (status !== value) onChange(status);
              }}
            >
              <i className={badge.statusDot} />
              <span className={styles.text}>
                <strong>{CLIENT_STATUS_META[status].label}</strong>
                <span>{status === value ? "Es el que tiene ahora." : EFFECT[status]}</span>
              </span>
              {status === value && <CheckIcon size={18} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
