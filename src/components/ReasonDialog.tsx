import { useState } from "react";
import { errorMessage } from "../lib/errors";
import { Modal } from "./Modal";

/** Asks an operator why, before something the company will see in its log. */
export function ReasonDialog({
  title,
  intro,
  action,
  initial = "",
  onClose,
  onSubmit,
}: {
  title: string;
  intro: string;
  action: string;
  initial?: string;
  onClose: () => void;
  /** Closes the dialog when it's done; what it throws is shown. */
  onSubmit: (reason: string) => Promise<void>;
}) {
  const [reason, setReason] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setSaving(true);
    setError(null);
    try {
      await onSubmit(reason);
      onClose();
    } catch (e) {
      setError(errorMessage(e));
      setSaving(false);
    }
  }

  return (
    <Modal
      title={title}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancelar
          </button>
          <button
            type="submit"
            form="reason-form"
            className="btn btn-primary"
            disabled={saving || reason.trim().length < 5}
          >
            {saving ? "Un momento…" : action}
          </button>
        </>
      }
    >
      <form
        id="reason-form"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <p>{intro}</p>
        <label>
          <span className="label">Motivo (la empresa lo verá)</span>
          <input
            className="input"
            value={reason}
            maxLength={300}
            autoFocus
            onChange={(e) => setReason(e.target.value)}
          />
        </label>
        {error && <p className="error-text">{error}</p>}
      </form>
    </Modal>
  );
}
