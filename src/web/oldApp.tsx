import { createRoot } from "react-dom/client";
import { APP_URL } from "../../convex/lib/origins";
import { isActive, isWaiting, listAllLocalVisits } from "../lib/localVisit";
import { listWholeOutbox } from "../lib/outbox";
import { MESSAGES, whatsappLink } from "../pages/public/content";
import styles from "../pages/public/Legal.module.css";

/** Deliveries and visits on this phone that the server doesn't have, whoever registered them. */
async function countUnsent(): Promise<number> {
  const [deliveries, visits] = await Promise.all([listWholeOutbox(), listAllLocalVisits()]);
  return deliveries.length + visits.filter((v) => isActive(v) || isWaiting(v)).length;
}

/**
 * Who opens the app they had installed from this address goes to the new one.
 * Unless something they never uploaded is still on the phone: it can only be
 * read at this address, so they must not delete the app before we recover it.
 */
export async function leaveOldApp(root: HTMLElement) {
  // Storage unavailable: nothing can be waiting in it either.
  const left = await countUnsent().catch(() => 0);
  if (left === 0) {
    window.location.replace(APP_URL);
    return;
  }
  root.replaceChildren();
  createRoot(root).render(
    <main className={styles.page}>
      <div className={styles.doc}>
        <h1>No borres esta app todavía</h1>
        <p>
          La app cambió de dirección, pero en este teléfono {left === 1 ? "quedó" : "quedaron"}{" "}
          <strong>
            {left} {left === 1 ? "registro" : "registros"} sin subir
          </strong>
          . Escríbenos y te ayudamos a recuperarlos.
        </p>
        <p>
          <a className="btn btn-primary" href={whatsappLink(MESSAGES.leftBehind)}>
            Escribir por WhatsApp
          </a>
        </p>
        <p>
          Mientras tanto, sigue trabajando en la nueva: <a href={APP_URL}>app.deliverado.com</a>
        </p>
      </div>
    </main>,
  );
}
