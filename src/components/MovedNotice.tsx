import { useEffect, useState } from "react";
import { APP_URL } from "../../convex/lib/origins";
import { copyText } from "../lib/clipboard";
import { draftHasContent, loadDraft } from "../lib/draft";
import { pendingWords } from "../lib/fieldHome";
import type { FieldWork, Me } from "../lib/me";
import { moveState, onLegacyHost, readPhone, type MoveState } from "../lib/moved";
import { useOutbox } from "../lib/OutboxProvider";
import { isIos } from "../lib/standalone";
import { useVisitsOutbox } from "../lib/VisitsOutboxProvider";
import styles from "./MovedNotice.module.css";

/**
 * At an address the app used to live at: asks who works on the phone to change
 * to the new one, but only once nothing on it would be lost. It doesn't stop
 * them from working here meanwhile.
 *
 * `draftsDiscarded` changes when they discard a delivery left halfway, which
 * nobody else tells.
 */
export function MovedNotice(props: { me: Me; work: FieldWork; draftsDiscarded: number }) {
  return onLegacyHost() ? <Notice {...props} /> : null;
}

function Notice({
  me,
  work,
  draftsDiscarded,
}: {
  me: Me;
  work: FieldWork;
  draftsDiscarded: number;
}) {
  const deliveries = useOutbox();
  const visits = useVisitsOutbox();
  // Null until the phone was read, and if it can't be: telling them to delete
  // the app without knowing what is in it could lose a delivery.
  const [state, setState] = useState<MoveState | null>(null);
  useEffect(() => {
    let current = true;
    void (async () => {
      try {
        const phone = await readPhone();
        const draft = work.deliver ? await loadDraft(me._id) : null;
        const next = moveState(phone, me._id, draft !== null && draftHasContent(draft));
        if (current) setState(next);
      } catch {
        if (current) setState(null);
      }
    })();
    return () => {
      current = false;
    };
    // Read again when either queue changes.
  }, [me._id, work.deliver, deliveries?.items, visits?.active, visits?.waiting, draftsDiscarded]);

  if (!state) return null;
  return <MovedNoticeView state={state} work={work} ios={isIos()} />;
}

/** What the notice says, given what is on the phone. */
export function MovedNoticeView({
  state,
  work,
  ios,
}: {
  state: MoveState;
  work: FieldWork;
  ios: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const address = APP_URL.replace("https://", "");

  if (!state.ready) {
    const { one, many } = pendingWords(work);
    return (
      <div className={styles.notice} role="status">
        <div>
          <strong>La app cambió de dirección</strong>
          Antes de cambiarte, termina lo que tienes en este teléfono. No borres la app todavía.
        </div>
        {state.waiting > 0 && (
          <p>
            Te {state.waiting === 1 ? "falta" : "faltan"} <b>{state.waiting}</b>{" "}
            {state.waiting === 1 ? one : many} por subir. Deja la app abierta con señal y, si
            abajo aparece <b>Reintentar</b>, tócalo.
          </p>
        )}
        {state.unfinished && <p>Tienes un registro sin terminar: complétalo o descártalo.</p>}
        {state.others > 0 && (
          <p>
            Otra persona dejó <b>{state.others}</b> {state.others === 1 ? "registro" : "registros"}{" "}
            sin subir en este teléfono. Tiene que entrar aquí con su cuenta para subirlos.
          </p>
        )}
      </div>
    );
  }

  return (
    <div className={styles.notice} role="status">
      <div>
        <strong>La app cambió de dirección</strong>
        Ya subiste todo, puedes cambiarte:
      </div>
      <ol>
        <li>
          Abre {ios ? "Safari" : "Chrome"} y entra a <b>{address}</b>
        </li>
        <li>
          {ios ? (
            <>
              Toca <b>Compartir</b> y luego <b>Agregar a pantalla de inicio</b>. Abre la app desde
              el ícono nuevo y entra con tu cuenta de Google.
            </>
          ) : (
            <>
              Entra con tu cuenta de Google y toca <b>Instalar</b>.
            </>
          )}
        </li>
        <li>Cuando ya puedas usar la nueva, borra esta app de tu teléfono.</li>
      </ol>
      <button
        type="button"
        className="btn btn-primary"
        onClick={() => {
          void copyText(APP_URL).then((ok) => {
            if (ok) setCopied(true);
            else alert(`No se pudo copiar. Escribe la dirección a mano: ${address}`);
          });
        }}
      >
        {copied ? "Dirección copiada" : "Copiar dirección"}
      </button>
    </div>
  );
}
