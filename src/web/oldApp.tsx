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

const isIos = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

const APP_HOST = new URL(APP_URL).host;

/**
 * Someone opened the app they installed when it lived at this address. It can't
 * work without signal any more: its files went with the app to APP_URL, and an
 * installed app only ever opens the address it was installed from. Sending them
 * on quietly made the old icon look fine until the phone lost signal, so they're
 * told to install the new one. If something they never uploaded is still on the
 * phone, it can only be read at this address: they must not delete this one yet.
 */
export async function leaveOldApp(root: HTMLElement) {
  // Storage unavailable: nothing can be waiting in it either.
  const left = await countUnsent().catch(() => 0);
  root.replaceChildren();
  createRoot(root).render(left > 0 ? <Unsent left={left} /> : <Reinstall />);
}

function Unsent({ left }: { left: number }) {
  return (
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
          Mientras tanto, sigue trabajando en la nueva: <a href={APP_URL}>{APP_HOST}</a>
        </p>
      </div>
    </main>
  );
}

function Reinstall() {
  const ios = isIos();
  return (
    <main className={styles.page}>
      <div className={styles.doc}>
        <h1>Este ícono es de la app anterior</h1>
        <p className={styles.lead}>
          La app se mudó a <strong>{APP_HOST}</strong>. Este ícono ya <strong>no funciona sin
          señal</strong>: instala la nueva y borra este.
        </p>
        <ol>
          {ios ? (
            <>
              <li>
                Abre <strong>Safari</strong> y entra a <strong>{APP_HOST}</strong>.
              </li>
              <li>
                Toca <b>Compartir</b> (el cuadro con la flecha) y luego{" "}
                <b>Agregar a pantalla de inicio</b>.
              </li>
              <li>Mantén presionado este ícono viejo y elimínalo.</li>
              <li>
                Abre el ícono nuevo <strong>con señal</strong>, inicia sesión ahí y espera a que
                cargue. Desde entonces abre sin señal.
              </li>
            </>
          ) : (
            <>
              <li>Mantén presionado este ícono y desinstálalo.</li>
              <li>
                Abre <strong>Chrome</strong> y entra a <strong>{APP_HOST}</strong>.
              </li>
              <li>
                Toca el menú <b>⋮</b> y luego <b>Instalar app</b> (o <b>Agregar a la pantalla
                principal</b>).
              </li>
              <li>
                Abre el ícono nuevo <strong>con señal</strong> y espera a que cargue. Desde
                entonces abre sin señal.
              </li>
            </>
          )}
        </ol>
        <p>
          <a className="btn btn-primary" href={APP_URL}>
            Abrir la nueva app
          </a>
        </p>
      </div>
    </main>
  );
}
