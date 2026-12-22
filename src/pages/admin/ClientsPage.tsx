import { useQuery } from "convex/react";
import { useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { api } from "../../../convex/_generated/api";
import { normalizeKey } from "../../../convex/lib/text";
import { ClientStatusBadge } from "../../components/ClientStatusBadge";
import { CountChips } from "../../components/CountChips";
import { CenteredSpinner } from "../../components/Spinner";
import { clientStatusChips, filterClients, isClientStatus } from "../../lib/clientStatus";
import { formatDay, formatShort, isoDate, shiftDays } from "../../lib/dates";
import { listLink } from "../../lib/listLink";
import type { Me } from "../../lib/me";
import { NOTIFY_LABEL } from "../../lib/payment";
import { useNow } from "../../lib/useNow";
import { useParamUpdater } from "../../lib/useParamUpdater";
import { NewClientDialog } from "./ClientDialogs";
import { ImportClientsDialog } from "./ImportClientsDialog";
import { InactiveAfterDaysDialog } from "./InactiveAfterDays";
import styles from "./ListPage.module.css";

const days = (n: number) => (n === 1 ? "1 día" : `${n} días`);

/** How far back the shortcut to a client's deliveries or visits looks. */
const SHORTCUT_DAYS = 365;

/**
 * The company's clients and prospects, with how active each one is. A row
 * opens the client's page, where everything about it is seen and changed.
 * The office can also add them by hand or from a file.
 */
export function ClientsPage({
  company,
  canManageCompany,
}: {
  company: Me["company"];
  /** Whether they can change when a client becomes inactive: it is a company setting. */
  canManageCompany: boolean;
}) {
  const { phoneCountryCode, inactiveAfterDays } = company;
  const navigate = useNavigate();
  const location = useLocation();
  const [params, update] = useParamUpdater();
  const clients = useQuery(api.clients.listAdmin);
  const lastVisits = useQuery(api.clients.lastVisits);
  // A client becomes inactive by the clock alone.
  const now = useNow();
  const [adding, setAdding] = useState<"one" | "file" | null>(null);
  const [settingDays, setSettingDays] = useState(false);

  const search = params.get("q") ?? "";
  const statusParam = params.get("tipo");
  const selected = isClientStatus(statusParam) ? statusParam : null;

  const visitedAt = useMemo(
    () => new Map(lastVisits?.map((visit) => [visit.clientId, visit.lastVisitAt])),
    [lastVisits],
  );

  const { counts, rows } = useMemo(() => {
    const key = normalizeKey(search);
    return filterClients(clients ?? [], {
      now,
      inactiveAfterDays,
      selected,
      matches: (c) =>
        !key ||
        normalizeKey(c.name).includes(key) ||
        normalizeKey(c.contactName ?? "").includes(key),
    });
  }, [clients, search, selected, now, inactiveAfterDays]);

  if (clients === undefined) return <CenteredSpinner />;

  const today = isoDate();
  const thisYear = today.slice(0, 4);
  // With its time while it is recent; with its year once that is what matters.
  const when = (ms: number) => (isoDate(ms).startsWith(thisYear) ? formatShort(ms) : formatDay(ms));
  // The last year, or back to the last one if it is older: the list never opens empty.
  const since = (lastAt: number) => {
    const yearAgo = shiftDays(today, -SHORTCUT_DAYS);
    const last = isoDate(lastAt);
    return last < yearAgo ? last : yearAgo;
  };

  const open = (id: string) =>
    navigate(`/clientes/${id}`, {
      state: { from: location.pathname + location.search },
    });

  return (
    <div className={styles.page}>
      <div className={styles.heading}>
        <div>
          <h1>Clientes</h1>
          <p>
            Se agregan solos cuando un chofer registra una entrega a un nombre nuevo o un vendedor
            reporta una visita a un prospecto, o agrégalos tú, uno por uno o desde un archivo. Abre un
            cliente para ver y editar sus datos.
          </p>
        </div>
        <div className={styles.toolbar}>
          <input
            className={`input ${styles.searchBox}`}
            type="search"
            placeholder="Buscar cliente o contacto"
            value={search}
            onChange={(e) => update("q", e.target.value)}
          />
          <div className={styles.headingTools}>
            <button type="button" className="btn btn-ghost" onClick={() => setAdding("file")}>
              Importar
            </button>
            <button type="button" className="btn btn-primary" onClick={() => setAdding("one")}>
              Nuevo cliente
            </button>
          </div>
        </div>
      </div>

      {adding === "one" && (
        <NewClientDialog onClose={() => setAdding(null)} onCreated={(id) => open(id)} />
      )}
      {adding === "file" && (
        <ImportClientsDialog phoneCountryCode={phoneCountryCode} onClose={() => setAdding(null)} />
      )}

      <CountChips
        className={styles.typeChips}
        label="Filtrar por tipo de cliente"
        allLabel="Todos"
        total={counts.all}
        options={clientStatusChips(counts, inactiveAfterDays)}
        selected={selected}
        onSelect={(status) => update("tipo", status)}
      />
      <p className={styles.inactiveNote}>
        Un cliente pasa a inactivo tras {days(inactiveAfterDays)} sin entregas.
        {canManageCompany && (
          <>
            {" "}
            <button type="button" onClick={() => setSettingDays(true)}>
              Cambiar
            </button>
          </>
        )}
      </p>
      {settingDays && (
        <InactiveAfterDaysDialog days={inactiveAfterDays} onClose={() => setSettingDays(false)} />
      )}

      <section className={`card ${styles.tableCard}`}>
        {rows.length === 0 ? (
          <div className={styles.empty}>
            {clients.length === 0 ? "Aún no hay clientes." : "Ningún cliente coincide."}
          </div>
        ) : (
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Cliente</th>
                <th>Tipo</th>
                <th className={styles.num}>Entregas</th>
                <th className={styles.hideMobile}>Última entrega</th>
                <th className={styles.hideMobile}>Última visita</th>
                <th className={styles.hideMobile}>Recordatorios de pago</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((client) => {
                const lastVisitAt = visitedAt.get(client._id);
                return (
                  <tr
                    key={client._id}
                    className={styles.clickable}
                    tabIndex={0}
                    title="Abrir el cliente"
                    onClick={() => open(client._id)}
                    // Not for Enter on the shortcut inside the row, which is its own link.
                    onKeyDown={(e) =>
                      e.key === "Enter" && e.target === e.currentTarget && open(client._id)
                    }
                  >
                    <td>
                      <strong>{client.name}</strong>
                      {client.contactName && (
                        <span className={styles.sub}>{client.contactName}</span>
                      )}
                    </td>
                    <td>
                      <ClientStatusBadge
                        status={client.status}
                        inactiveAfterDays={inactiveAfterDays}
                      />
                    </td>
                    <td className={styles.num}>{client.deliveryCount}</td>
                    <td className={`${styles.muted} ${styles.hideMobile}`}>
                      {client.lastDeliveryAt !== null ? when(client.lastDeliveryAt) : "—"}
                    </td>
                    <td className={`${styles.muted} ${styles.hideMobile}`}>
                      {lastVisits === undefined
                        ? "…"
                        : lastVisitAt !== undefined
                          ? when(lastVisitAt)
                          : "—"}
                    </td>
                    <td className={styles.hideMobile}>
                      {client.notifyBy ? (
                        <>
                          {NOTIFY_LABEL[client.notifyBy]}
                          {client.creditDays !== null && (
                            <span className={styles.muted}> · {days(client.creditDays)}</span>
                          )}
                        </>
                      ) : (
                        <span className={styles.muted}>
                          {client.creditDays !== null
                            ? `Sin avisos · ${days(client.creditDays)}`
                            : "—"}
                        </span>
                      )}
                    </td>
                    <td>
                      <div className={styles.actions}>
                        {/* What there is to see of it: a prospect has no deliveries yet. */}
                        {client.lastDeliveryAt !== null ? (
                          <Link
                            className="btn btn-ghost"
                            to={listLink("entregas", {
                              cliente: client._id,
                              desde: since(client.lastDeliveryAt),
                              hasta: today,
                            })}
                            title="Ver sus entregas del último año"
                            onClick={(e) => e.stopPropagation()}
                          >
                            Entregas
                          </Link>
                        ) : (
                          lastVisitAt !== undefined && (
                            <Link
                              className="btn btn-ghost"
                              to={listLink("visitas", {
                                cliente: client._id,
                                desde: since(lastVisitAt),
                                hasta: today,
                              })}
                              title="Ver sus visitas del último año"
                              onClick={(e) => e.stopPropagation()}
                            >
                              Visitas
                            </Link>
                          )
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
