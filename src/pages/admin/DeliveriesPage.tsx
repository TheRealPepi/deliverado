import { useQuery } from "convex/react";
import { useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { api } from "../../../convex/_generated/api";
import { normalizeKey } from "../../../convex/lib/text";
import { CountChips, ToggleChip } from "../../components/CountChips";
import { DownloadIcon } from "../../components/Icons";
import { InvoiceNumbers } from "../../components/InvoiceNumbers";
import { PaymentBadge } from "../../components/PaymentBadge";
import { RepeatBadge } from "../../components/RepeatBadge";
import { CenteredSpinner } from "../../components/Spinner";
import { StatusBadge } from "../../components/StatusBadge";
import { DAY_MS, formatShort, formatTime, isoDate, startOfDay } from "../../lib/dates";
import { downloadCsv } from "../../lib/csv";
import { googleMapsUrl } from "../../lib/maps";
import { isPayment, LOCATION_SOURCE_SHORT, PAYMENT_META, PAYMENTS } from "../../lib/payment";
import { isRepeat, REPEAT_META, REPEATS, repeatStyle, type InvoiceRepeat } from "../../lib/repeat";
import { useKeepPrevious } from "../../lib/useKeepPrevious";
import { useParamUpdater } from "../../lib/useParamUpdater";
import {
  isStatus,
  STATUS_META,
  STATUSES,
  statusStyle,
  type DeliveryStatus,
} from "../../lib/status";
import styles from "./DeliveriesPage.module.css";

const compact = (text: string) => normalizeKey(text).replace(/ /g, "");

export function DeliveriesPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [params, update] = useParamUpdater();

  const today = isoDate();
  const from = params.get("desde") || today;
  const to = params.get("hasta") || today;
  const driverId = params.get("chofer") ?? "";
  const clientId = params.get("cliente") ?? "";
  const search = params.get("q") ?? "";
  const statusParam = params.get("estatus");
  const status = isStatus(statusParam) ? statusParam : null;
  const paymentParam = params.get("pago");
  const payment = isPayment(paymentParam) ? paymentParam : null;
  const repeatParam = params.get("repetida");
  const repeat = isRepeat(repeatParam) ? repeatParam : null;

  const [lo, hi] = from <= to ? [from, to] : [to, from];
  // The previous results stay on screen while a new date range loads.
  const deliveries = useKeepPrevious(
    useQuery(api.deliveries.list, {
      from: startOfDay(lo),
      to: startOfDay(hi) + DAY_MS,
      // Asked of the server: a client's deliveries of a whole year are few, the
      // company's may be more than the list brings.
      ...(clientId ? { clientId } : {}),
    }),
  );

  const driverData = useQuery(api.users.listDrivers);

  const driverOptions = useMemo(() => {
    const names = new Map<string, string>();
    driverData?.drivers.forEach((d) => names.set(d._id, d.name));
    deliveries?.forEach((d) => names.has(d.driverId) || names.set(d.driverId, d.driverName));
    return [...names].sort((a, b) => a[1].localeCompare(b[1], "es"));
  }, [driverData, deliveries]);

  const clients = useQuery(api.clients.listAdmin);

  // Whoever can be delivered to or ever was, plus the one in the URL whatever it is.
  const clientOptions = useMemo(
    () => (clients ?? []).filter((c) => !c.prospect || c.deliveryCount > 0 || c._id === clientId),
    [clients, clientId],
  );

  const { counts, repeatCounts, rows } = useMemo(() => {
    const key = normalizeKey(search);
    const compactKey = compact(search);
    const filtered = (deliveries ?? []).filter(
      (d) =>
        (!driverId || d.driverId === driverId) &&
        // Also here: the previous results stay on screen while the client's load.
        (!clientId || d.clientId === clientId) &&
        (!payment || d.payment === payment) &&
        (!key ||
          normalizeKey(d.clientName).includes(key) ||
          compact(d.invoiceNumber).includes(compactKey)),
    );
    // A repeated factura combines with the status chips: when one is chosen,
    // they count only its deliveries.
    const repeatCounts = Object.fromEntries(REPEATS.map((r) => [r, 0])) as Record<InvoiceRepeat, number>;
    filtered.forEach((d) => d.repeat && repeatCounts[d.repeat]++);
    const matching = repeat ? filtered.filter((d) => d.repeat === repeat) : filtered;
    const counts = Object.fromEntries(STATUSES.map((s) => [s, 0])) as Record<DeliveryStatus, number>;
    matching.forEach((d) => counts[d.status]++);
    return {
      counts: { ...counts, all: matching.length },
      repeatCounts,
      rows: status ? matching.filter((d) => d.status === status) : matching,
    };
  }, [deliveries, driverId, clientId, payment, search, status, repeat]);

  function exportCsv() {
    downloadCsv(
      lo === hi ? `entregas_${lo}.csv` : `entregas_${lo}_a_${hi}.csv`,
      [
        "Fecha",
        "Hora",
        "Cliente",
        "Factura",
        "Chofer",
        "Vehículo",
        "Estatus",
        "Pago",
        "Anotaciones",
        "Ubicación",
        "Tipo de ubicación",
        "Factura repetida",
        "Firma",
      ],
      rows.map((d) => [
        isoDate(d.deliveredAt),
        formatTime(d.deliveredAt),
        d.clientName,
        d.invoiceNumber,
        d.driverName,
        d.vehicleName ?? "",
        STATUS_META[d.status].label,
        d.payment ? PAYMENT_META[d.payment].label : "",
        d.notes,
        googleMapsUrl(d.location),
        d.locationSource ? LOCATION_SOURCE_SHORT[d.locationSource] : "",
        d.repeat ? REPEAT_META[d.repeat].label : "",
        d.signed ? "Firmada" : "Sin firma",
      ]),
    );
  }

  const openDelivery = (id: string) =>
    navigate(`/entregas/${id}`, { state: { from: location.pathname + location.search } });

  return (
    <div className={styles.page}>
      <section className={`card ${styles.filters} ${styles.filtersClient}`}>
        <label>
          <span className="label">Desde</span>
          <input
            className="input"
            type="date"
            value={from}
            max={today}
            onChange={(e) => update("desde", e.target.value)}
          />
        </label>
        <label>
          <span className="label">Hasta</span>
          <input
            className="input"
            type="date"
            value={to}
            max={today}
            onChange={(e) => update("hasta", e.target.value)}
          />
        </label>
        <label>
          <span className="label">Chofer</span>
          <select
            className="input"
            value={driverId}
            onChange={(e) => update("chofer", e.target.value)}
          >
            <option value="">Todos</option>
            {driverOptions.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="label">Cliente</span>
          <select
            className="input"
            value={clientId}
            onChange={(e) => update("cliente", e.target.value)}
          >
            <option value="">Todos</option>
            {clientOptions.map((c) => (
              <option key={c._id} value={c._id}>
                {c.name}
              </option>
            ))}
            {clientId && clients && !clientOptions.some((c) => c._id === clientId) && (
              <option value={clientId}>Cliente no encontrado</option>
            )}
          </select>
        </label>
        <label>
          <span className="label">Pago</span>
          <select
            className="input"
            value={payment ?? ""}
            onChange={(e) => update("pago", e.target.value)}
          >
            <option value="">Todos</option>
            {PAYMENTS.map((p) => (
              <option key={p} value={p}>
                {PAYMENT_META[p].label}
              </option>
            ))}
          </select>
        </label>
        <label className={styles.search}>
          <span className="label">Buscar</span>
          <input
            className="input"
            type="search"
            placeholder="Cliente o factura"
            value={search}
            onChange={(e) => update("q", e.target.value)}
          />
        </label>
      </section>

      <CountChips
        label="Filtrar por estatus"
        allLabel="Todas"
        total={counts.all}
        options={STATUSES.map((s) => ({
          key: s,
          label: STATUS_META[s].label,
          count: counts[s],
          style: statusStyle(s),
        }))}
        selected={status}
        onSelect={(s) => update("estatus", s)}
        extra={REPEATS.map((r) => (
          <ToggleChip
            key={r}
            label={REPEAT_META[r].label}
            count={repeatCounts[r]}
            style={repeatStyle(r)}
            help={REPEAT_META[r].help}
            pressed={repeat === r}
            // One at a time: a delivery is marked with only one of them.
            onToggle={() => update("repetida", repeat === r ? null : r)}
          />
        ))}
      />

      <div className={styles.toolbar}>
        <span className={styles.count}>
          {rows.length} {rows.length === 1 ? "entrega" : "entregas"}
        </span>
        <button
          type="button"
          className="btn btn-soft"
          onClick={exportCsv}
          disabled={rows.length === 0}
        >
          <DownloadIcon size={16} />
          Descargar Excel (CSV)
        </button>
      </div>

      <section className={`card ${styles.tableCard}`}>
        {deliveries === undefined ? (
          <CenteredSpinner />
        ) : rows.length === 0 ? (
          <div className={styles.empty}>No hay entregas con estos filtros.</div>
        ) : (
          <table className={`${styles.table} ${styles.deliveries}`}>
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Cliente</th>
                <th>Factura</th>
                <th>Chofer</th>
                <th>Estatus</th>
                <th>Pago</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((d) => (
                <tr
                  key={d._id}
                  tabIndex={0}
                  onClick={() => openDelivery(d._id)}
                  onKeyDown={(e) => e.key === "Enter" && openDelivery(d._id)}
                >
                  <td className={styles.date}>{formatShort(d.deliveredAt)}</td>
                  <td className={styles.client}>{d.clientName}</td>
                  <td className={styles.invoice}>
                    <InvoiceNumbers value={d.invoiceNumber} />
                    {d.repeat && (
                      <span className={styles.repeat}>
                        <RepeatBadge repeat={d.repeat} />
                      </span>
                    )}
                  </td>
                  <td className={styles.driver}>
                    {d.driverName}
                    {d.vehicleName && <span className={styles.vehicle}>{d.vehicleName}</span>}
                  </td>
                  <td className={styles.status}>
                    <StatusBadge status={d.status} />
                  </td>
                  <td className={styles.payment}>
                    {d.payment ? <PaymentBadge payment={d.payment} /> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
