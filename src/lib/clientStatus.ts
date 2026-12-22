import type { CSSProperties } from "react";
import {
  CLIENT_STATUSES,
  clientStatus,
  markInEffect,
  type ClientStanding,
  type ClientStatus,
} from "../../convex/lib/clientStatus";

// The rule itself is the server's too (convex/lib/clientStatus); here is how it is shown.
export { CLIENT_STATUSES, clientStatus };
export type { ClientStatus };

/** How many clients there are of each status, and in all: what the filter chips show. */
export function countClientStatuses(
  statuses: Iterable<ClientStatus>,
): Record<ClientStatus, number> & { all: number } {
  const counts = { activo: 0, inactivo: 0, prospecto: 0, all: 0 };
  for (const status of statuses) {
    counts[status]++;
    counts.all++;
  }
  return counts;
}

/**
 * A list of clients narrowed the way Clientes and Nueva ruta do it. The chips
 * count the clients the search finds (`matches`), of every status, so each
 * says how many a tap on it would show; the rows are those of the `selected`
 * status, or all of them. Each row comes with its status as of `now`, by the
 * company's `inactiveAfterDays`.
 */
export function filterClients<C extends ClientStanding>(
  clients: readonly C[],
  {
    now,
    inactiveAfterDays,
    matches,
    selected,
  }: {
    now: number;
    inactiveAfterDays: number;
    matches: (client: C) => boolean;
    selected: ClientStatus | null;
  },
) {
  const found = clients
    .filter(matches)
    .map((c) => ({ ...c, status: clientStatus(c, now, inactiveAfterDays) }));
  return {
    counts: countClientStatuses(found.map((c) => c.status)),
    rows: selected ? found.filter((c) => c.status === selected) : found,
  };
}

/** `label` is for one client, `chip` for the filter that lists them. */
export const CLIENT_STATUS_META: Record<
  ClientStatus,
  { label: string; chip: string; fg: string; bg: string }
> = {
  activo: {
    label: "Activo",
    chip: "Activos",
    fg: "#15803d",
    bg: "#dcfce7",
  },
  inactivo: {
    label: "Inactivo",
    chip: "Inactivos",
    fg: "#b45309",
    bg: "#fef3c7",
  },
  prospecto: {
    label: "Prospecto",
    chip: "Prospectos",
    fg: "#1d4ed8",
    bg: "#dbeafe",
  },
};

const days = (n: number) => (n === 1 ? "1 día" : `${n} días`);

/** What each status means in a company with this `inactiveAfterDays`. */
export function clientStatusHelp(status: ClientStatus, inactiveAfterDays: number): string {
  switch (status) {
    case "activo":
      return `Con una entrega en los últimos ${days(inactiveAfterDays)}, sin entregas todavía, o marcado así por la oficina.`;
    case "inactivo":
      return `Sin entregas desde hace más de ${days(inactiveAfterDays)}, o marcado así por la oficina.`;
    case "prospecto":
      return "Todavía no es cliente: los choferes no lo ven hasta que haga un pedido o reciba una entrega.";
  }
}

/** Why this client has the status it has, and what will change it. */
export function clientStatusReason(
  client: ClientStanding,
  now: number,
  inactiveAfterDays: number,
): string {
  const status = clientStatus(client, now, inactiveAfterDays);
  const limit = days(inactiveAfterDays);
  if (status === "prospecto") return clientStatusHelp(status, inactiveAfterDays);
  if (status === "inactivo") {
    return markInEffect(client)?.status === "inactivo"
      ? "Lo marcó la oficina. Vuelve a activo con su siguiente entrega."
      : `Lleva más de ${limit} sin entregas. Vuelve a activo con su siguiente entrega.`;
  }
  if (client.lastDeliveryAt == null) return "Cliente al que aún no se le entrega.";
  return markInEffect(client)
    ? `Lo marcó la oficina. Pasa a inactivo si cumple otros ${limit} sin entregas.`
    : `Pasa a inactivo si cumple ${limit} sin entregas.`;
}

export function isClientStatus(value: string | null): value is ClientStatus {
  return value !== null && value in CLIENT_STATUS_META;
}

/** Same CSS custom properties as the status badge, so it can reuse its styles. */
export function clientStatusStyle(status: ClientStatus): CSSProperties {
  const meta = CLIENT_STATUS_META[status];
  return { "--status-fg": meta.fg, "--status-bg": meta.bg } as CSSProperties;
}

/** The chips of a filter by status (`CountChips`), each with how many clients `counts` says it has. */
export function clientStatusChips(counts: Record<ClientStatus, number>, inactiveAfterDays: number) {
  return CLIENT_STATUSES.map((status) => ({
    key: status,
    label: CLIENT_STATUS_META[status].chip,
    count: counts[status],
    style: clientStatusStyle(status),
    title: clientStatusHelp(status, inactiveAfterDays),
  }));
}
