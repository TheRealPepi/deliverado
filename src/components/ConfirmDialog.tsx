import { useState } from "react";
import { errorMessage } from "../lib/errors";
import { Modal } from "./Modal";

/** Says what is about to happen and does it once confirmed. */
export function ConfirmDialog({
  title,
  intro,
  action,
  onClose,
  onConfirm,
}: {
  title: string;
  intro: string;
  action: string;
  onClose: () => void;
  /** Closes the dialog when it's done; what it throws is shown. */
  onConfirm: () => Promise<void>;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    setSaving(true);
    setError(null);
    try {
      await onConfirm();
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
            type="button"
            className="btn btn-primary"
            disabled={saving}
            autoFocus
            onClick={() => void confirm()}
          >
            {saving ? "Un momento…" : action}
          </button>
        </>
      }
    >
      <p>{intro}</p>
      {error && <p className="error-text">{error}</p>}
    </Modal>
  );
}
