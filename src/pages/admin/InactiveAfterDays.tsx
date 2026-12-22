import { useMutation } from "convex/react";
import { useState } from "react";
import { api } from "../../../convex/_generated/api";
import { isInactiveAfterDays, MAX_INACTIVE_AFTER_DAYS } from "../../../convex/lib/clientStatus";
import { Modal } from "../../components/Modal";
import { errorMessage } from "../../lib/errors";
import list from "./ListPage.module.css";
import styles from "./settings/Settings.module.css";

// After how many days without a delivery a client becomes inactive. The same
// setting is changed from Configuración → Empresa and from Clientes.

/** What is typed, starting from what is `saved`, and how to save it. */
function useInactiveAfterDays(saved: number) {
  const save = useMutation(api.companies.setInactiveAfterDays);
  const [text, setText] = useState(String(saved));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const days = text.trim() === "" ? NaN : Number(text);

  return {
    text,
    setText,
    saving,
    error,
    canSave: !saving && isInactiveAfterDays(days) && days !== saved,
    /** Whether it was saved. */
    async submit() {
      setSaving(true);
      setError(null);
      try {
        await save({ days });
        return true;
      } catch (e) {
        setError(errorMessage(e));
        return false;
      } finally {
        setSaving(false);
      }
    },
  };
}

function DaysField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <label>
      <span className="label">Días sin entregas para pasar a inactivo</span>
      <input
        className="input"
        type="number"
        inputMode="numeric"
        min={1}
        max={MAX_INACTIVE_AFTER_DAYS}
        step={1}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      <span className={styles.fieldHint}>
        De 1 a {MAX_INACTIVE_AFTER_DAYS} días desde su última entrega. Al cambiarlo, la lista de
        clientes se actualiza enseguida.
      </span>
    </label>
  );
}

/** In Configuración → Empresa. Saved on its own, apart from the company's form. */
export function InactiveAfterDaysPanel({ days }: { days: number }) {
  const form = useInactiveAfterDays(days);
  const [saved, setSaved] = useState(false);
  return (
    <form
      className={`card ${styles.panel}`}
      onSubmit={(e) => {
        e.preventDefault();
        if (form.canSave) void form.submit().then(setSaved);
      }}
    >
      <h2>Clientes inactivos</h2>
      <p className={styles.hint}>
        Un cliente al que se le deja de entregar pasa solo a inactivo, y vuelve a activo con su
        siguiente entrega. En la página de cada cliente también se puede cambiar a mano.
      </p>
      <DaysField
        value={form.text}
        onChange={(text) => {
          form.setText(text);
          setSaved(false);
        }}
      />
      <div className={styles.footer}>
        <button type="submit" className="btn btn-soft" disabled={!form.canSave}>
          {form.saving ? "Guardando…" : "Guardar días"}
        </button>
        {saved && <span className={styles.ok}>Guardado</span>}
        {form.error && <span className="error-text">{form.error}</span>}
      </div>
    </form>
  );
}

/** The same, from Clientes. */
export function InactiveAfterDaysDialog({ days, onClose }: { days: number; onClose: () => void }) {
  const form = useInactiveAfterDays(days);
  return (
    <Modal
      title="Clientes inactivos"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={form.saving}>
            Cancelar
          </button>
          <button
            type="submit"
            form="inactive-after-form"
            className="btn btn-primary"
            disabled={!form.canSave}
          >
            Guardar
          </button>
        </>
      }
    >
      <form
        id="inactive-after-form"
        className={list.form}
        onSubmit={(e) => {
          e.preventDefault();
          if (form.canSave) void form.submit().then((saved) => saved && onClose());
        }}
      >
        <DaysField value={form.text} onChange={form.setText} />
        {form.error && <p className="error-text">{form.error}</p>}
      </form>
    </Modal>
  );
}
