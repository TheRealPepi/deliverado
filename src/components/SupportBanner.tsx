import { useMutation } from "convex/react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../convex/_generated/api";
import { errorMessage } from "../lib/errors";
import { OPERATOR_PATH, type Me } from "../lib/me";
import { ReasonDialog } from "./ReasonDialog";
import styles from "./SupportBanner.module.css";

/** Minutes until then, for a label: looked at again every few seconds. */
function useMinutesLeft(until: number) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(timer);
  }, []);
  return Math.max(0, Math.ceil((until - now) / 60_000));
}

/**
 * Above every screen while an operator is inside a company, so they never take
 * it for another one or forget they are in: which one, what they can do, how
 * long it lasts and the way out.
 */
export function SupportBanner({
  company,
  support,
}: {
  company: string;
  support: NonNullable<Me["support"]>;
}) {
  const exit = useMutation(api.support.exit);
  const allowEditing = useMutation(api.support.allowEditing);
  const setPhoneApp = useMutation(api.support.setPhoneApp);
  const addSampleClients = useMutation(api.support.addSampleClients);
  const navigate = useNavigate();
  const minutes = useMinutesLeft(support.expiresAt);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function run(action: () => Promise<string | null | void>) {
    setBusy(true);
    setMessage(null);
    try {
      setMessage((await action()) ?? null);
    } catch (e) {
      setMessage(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const mode = support.setup ? "En preparación" : support.canEdit ? "Edición permitida" : "Solo lectura";
  return (
    <div className={`${styles.banner} ${support.canEdit && !support.setup ? styles.editing : ""}`} role="status">
      <div className={styles.inner}>
        <span className={styles.text}>
          Soporte en <strong>{company}</strong> · {mode} · {minutes} min
        </span>
        <div className={styles.actions}>
          {support.setup && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    const { added } = await addSampleClients();
                    return added === 0
                      ? "Los clientes de ejemplo ya estaban."
                      : `Se agregaron ${added} clientes de ejemplo. Se borran al entregar la empresa.`;
                  })
                }
              >
                Clientes de ejemplo
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    await setPhoneApp({ phoneApp: !support.phoneApp });
                    navigate("/");
                  })
                }
              >
                {support.phoneApp ? "Ver oficina" : "Ver app del teléfono"}
              </button>
            </>
          )}
          {!support.canEdit && (
            <button type="button" disabled={busy} onClick={() => setAsking(true)}>
              Permitir editar
            </button>
          )}
          <button
            type="button"
            className={styles.exit}
            disabled={busy}
            onClick={() =>
              void run(async () => {
                await exit();
                navigate(OPERATOR_PATH);
              })
            }
          >
            Salir de la empresa
          </button>
        </div>
      </div>
      {message && <div className={styles.message}>{message}</div>}
      {asking && (
        <ReasonDialog
          title={`Permitir editar en ${company}`}
          intro="Es una empresa en uso: lo que cambies afecta a sus usuarios de inmediato. Dura hasta que salgas."
          action="Permitir editar"
          onClose={() => setAsking(false)}
          onSubmit={async (reason) => {
            await allowEditing({ reason });
          }}
        />
      )}
    </div>
  );
}
