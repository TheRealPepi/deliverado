import { expect, test } from "vitest";
import { DAY_MS } from "../../convex/lib/dates";
import {
  CLIENT_STATUS_META,
  clientStatus,
  clientStatusChips,
  clientStatusHelp,
  clientStatusReason,
  countClientStatuses,
  filterClients,
  isClientStatus,
} from "./clientStatus";

const NOW = 400 * DAY_MS;
const DAYS = 90;

test("a prospect is one whatever its deliveries say", () => {
  expect(clientStatus({ prospect: true, lastDeliveryAt: null }, NOW, DAYS)).toBe("prospecto");
  expect(clientStatus({ prospect: true, lastDeliveryAt: NOW }, NOW, DAYS)).toBe("prospecto");
});

test("a client is inactive only once its last delivery is older than the limit", () => {
  const delivered = (ago: number) =>
    clientStatus({ prospect: false, lastDeliveryAt: NOW - ago }, NOW, DAYS);
  expect(delivered(0)).toBe("activo");
  expect(delivered(DAYS * DAY_MS)).toBe("activo");
  expect(delivered(DAYS * DAY_MS + 1)).toBe("inactivo");
});

test("a client that was never delivered to is active: its first order is on the way", () => {
  expect(clientStatus({ prospect: false, lastDeliveryAt: null }, NOW, DAYS)).toBe("activo");
});

test("the chips count each status, and all of them", () => {
  expect(countClientStatuses(["activo", "prospecto", "activo"])).toEqual({
    activo: 2,
    inactivo: 0,
    prospecto: 1,
    all: 3,
  });
  expect(countClientStatuses([]).all).toBe(0);
});

test("only the three statuses are accepted from a URL", () => {
  expect(isClientStatus("inactivo")).toBe(true);
  expect(isClientStatus("cliente")).toBe(false);
  expect(isClientStatus(null)).toBe(false);
});

test("the search narrows the counts; the chosen status only narrows the rows", () => {
  const clients = [
    { name: "HOTEL SOL", prospect: false, lastDeliveryAt: NOW - DAY_MS },
    { name: "HOTEL LUNA", prospect: false, lastDeliveryAt: NOW - DAYS * DAY_MS - DAY_MS },
    { name: "HOTEL NUEVO", prospect: true, lastDeliveryAt: null },
    { name: "RESTAURANTE MAR", prospect: false, lastDeliveryAt: null },
  ];
  const hotels = (c: { name: string }) => c.name.startsWith("HOTEL");

  const all = filterClients(clients, { now: NOW, inactiveAfterDays: DAYS, matches: () => true, selected: null });
  expect(all.counts).toEqual({ activo: 2, inactivo: 1, prospecto: 1, all: 4 });
  // Each row keeps what it had, plus its status as of now.
  expect(all.rows.map((c) => [c.name, c.status])).toEqual([
    ["HOTEL SOL", "activo"],
    ["HOTEL LUNA", "inactivo"],
    ["HOTEL NUEVO", "prospecto"],
    ["RESTAURANTE MAR", "activo"],
  ]);

  // A chip says how many a tap on it would show, whichever one is chosen now.
  const inactive = filterClients(clients, { now: NOW, inactiveAfterDays: DAYS, matches: hotels, selected: "inactivo" });
  expect(inactive.counts).toEqual({ activo: 1, inactivo: 1, prospecto: 1, all: 3 });
  expect(inactive.rows.map((c) => c.name)).toEqual(["HOTEL LUNA"]);

  const none = filterClients(clients, { now: NOW, inactiveAfterDays: DAYS, matches: () => false, selected: "activo" });
  expect(none).toEqual({ counts: { activo: 0, inactivo: 0, prospecto: 0, all: 0 }, rows: [] });
});

test("the filter has one chip per status, with its count, its color and what it means", () => {
  const chips = clientStatusChips({ activo: 3, inactivo: 0, prospecto: 2 }, DAYS);
  expect(chips.map((c) => [c.key, c.label, c.count])).toEqual([
    ["activo", "Activos", 3],
    ["inactivo", "Inactivos", 0],
    ["prospecto", "Prospectos", 2],
  ]);
  expect(chips[0].title).toBe(clientStatusHelp("activo", DAYS));
  expect(chips[0].style).toMatchObject({ "--status-fg": CLIENT_STATUS_META.activo.fg });
});

test("the company chooses after how many days a client is inactive", () => {
  const client = { lastDeliveryAt: NOW - 40 * DAY_MS };
  expect(clientStatus(client, NOW, 30)).toBe("inactivo");
  expect(clientStatus(client, NOW, 40)).toBe("activo");
  expect(clientStatusHelp("activo", 30)).toContain("30 días");
  expect(clientStatusHelp("inactivo", 1)).toContain("más de 1 día,");
});

test("marked inactive by the office, a client is until a delivery made after that", () => {
  const marked = { status: "inactivo", at: NOW - 5 * DAY_MS } as const;
  const deliveredAgo = (days: number) => ({ marked, lastDeliveryAt: NOW - days * DAY_MS });
  expect(clientStatus(deliveredAgo(10), NOW, DAYS)).toBe("inactivo");
  expect(clientStatus({ marked, lastDeliveryAt: null }, NOW, DAYS)).toBe("inactivo");
  expect(clientStatus(deliveredAgo(2), NOW, DAYS)).toBe("activo");

  expect(clientStatusReason(deliveredAgo(10), NOW, DAYS)).toContain("Lo marcó la oficina");
  expect(clientStatusReason(deliveredAgo(2), NOW, DAYS)).not.toContain("oficina");
});

test("marked active by the office, a client's days without deliveries start over", () => {
  const client = (markedAgo: number) => ({
    marked: { status: "activo", at: NOW - markedAgo * DAY_MS } as const,
    lastDeliveryAt: NOW - 200 * DAY_MS,
  });
  expect(clientStatus(client(0), NOW, DAYS)).toBe("activo");
  expect(clientStatus(client(90), NOW, DAYS)).toBe("activo");
  expect(clientStatus(client(91), NOW, DAYS)).toBe("inactivo");

  expect(clientStatusReason(client(0), NOW, DAYS)).toContain("Lo marcó la oficina");
  // By then it is the days that say so, not the office.
  expect(clientStatusReason(client(91), NOW, DAYS)).toContain("más de 90 días sin entregas");
  // Never delivered to: there is nothing to count from, marked or not.
  expect(clientStatus({ ...client(200), lastDeliveryAt: null }, NOW, DAYS)).toBe("activo");
});
