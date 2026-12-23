import { expect, test, vi } from "vitest";
import type { Id } from "../../convex/_generated/dataModel";
import { IMPORT_COLUMNS, previewImport, type ExistingClient, type PreviewRow } from "./clientImport";

// Exercise the full set of spreadsheet columns, including reminder settings.
vi.mock(import("../../convex/lib/due"), async (original) => ({
  ...(await original()),
  REMINDERS_AVAILABLE: true,
}));

const HEADERS = IMPORT_COLUMNS.map((column) => column.header);

const hotel: ExistingClient = {
  _id: "hotel" as Id<"clients">,
  name: "HOTEL COZUMÉL",
  prospect: false,
  contactName: null,
  phone: null,
  address: null,
  notes: "Paga los viernes.",
  email: "pagos@hotel.mx",
  whatsapp: null,
  creditDays: null,
  notifyBy: null,
};

const rowsOf = (table: string[][], existing: ExistingClient[] = [hotel]): PreviewRow[] => {
  const preview = previewImport(table, existing, "52");
  if ("error" in preview) throw new Error(preview.error);
  return preview.rows;
};

/** A row of the template, with only the cells given. */
const line = (cells: Partial<Record<string, string>>) => HEADERS.map((header) => cells[header] ?? "");

test("a new name is added, an existing one shows what would change, and empty cells change nothing", () => {
  const rows = rowsOf([
    HEADERS,
    line({ Nombre: "Restaurante la Choza", "Días de crédito": "15", "Avisar por": "correo", Correo: "PAGOS@choza.mx" }),
    ["", "", ""],
    line({ Nombre: "hotel cozumel.", "Nombre de contacto principal": "Ana López", Teléfono: "987 123 4567", Notas: "" }),
    line({ Nombre: "Hotel Cozumel", Tipo: "Prospecto" }),
  ]);

  expect(rows[0]).toMatchObject({
    line: 2,
    name: "RESTAURANTE LA CHOZA",
    status: "new",
    row: { email: "PAGOS@choza.mx", creditDays: 15, notifyBy: "email" },
    changes: [
      { field: "email", before: "—", after: "pagos@choza.mx" },
      { field: "creditDays", before: "—", after: "15 días" },
      { field: "notifyBy", before: "—", after: "Correo" },
    ],
  });
  // The blank row is skipped, but the numbers stay the file's.
  expect(rows[1]).toMatchObject({
    line: 4,
    status: "update",
    clientId: "hotel",
    clientName: "HOTEL COZUMÉL",
    changes: [
      { field: "contactName", before: "—", after: "Ana López" },
      { field: "phone", before: "—", after: "+529871234567" },
    ],
  });
  // The same client twice in the file.
  expect(rows[2]).toMatchObject({ line: 5, status: "error", error: "Repetido: ya está en la fila 4." });
});

test("an existing client the file says nothing new about is left as it is, and never becomes a prospect", () => {
  const rows = rowsOf([HEADERS, line({ Nombre: "HOTEL COZUMÉL", Tipo: "Prospecto", Correo: "pagos@hotel.mx" })]);
  expect(rows).toEqual([{ line: 2, name: "HOTEL COZUMÉL", status: "same", clientId: "hotel", clientName: "HOTEL COZUMÉL" }]);

  const prospect = { ...hotel, prospect: true };
  expect(rowsOf([HEADERS, line({ Nombre: "Hotel Cozumel", Tipo: "cliente" })], [prospect])[0]).toMatchObject({
    status: "update",
    changes: [{ field: "prospect", before: "Prospecto", after: "Cliente" }],
  });
  expect(rowsOf([HEADERS, line({ Nombre: "Tienda", Tipo: "Prospecto" })])[0]).toMatchObject({
    status: "new",
    changes: [{ field: "prospect", before: "Cliente", after: "Prospecto" }],
  });
});

test("rows the server would refuse are errors, each with its reason", () => {
  const rows = rowsOf([
    HEADERS,
    line({ Nombre: "", "Nombre de contacto principal": "Ana" }),
    line({ Nombre: "A", Correo: "pagos@" }),
    line({ Nombre: "B", WhatsApp: "12345" }),
    line({ Nombre: "C", "Días de crédito": "treinta" }),
    line({ Nombre: "D", "Días de crédito": "400" }),
    line({ Nombre: "E", Tipo: "Distribuidor" }),
    line({ Nombre: "F", "Avisar por": "fax" }),
    line({ Nombre: "G", "Avisar por": "WhatsApp", "Días de crédito": "30" }),
    // The hotel has an email already: only the credit days are missing.
    line({ Nombre: "Hotel Cozumel", "Avisar por": "Correo" }),
    line({ Nombre: "Hotel Cozumel SA", "Avisar por": "Correo", "Días de crédito": "30 días", Correo: "a@b.mx" }),
  ]);
  expect(rows.map((row) => (row.status === "error" ? row.error : row.status))).toEqual([
    "Escribe el nombre del cliente.",
    "El correo no es válido.",
    expect.stringContaining("El número de WhatsApp no es válido"),
    "Los días de crédito deben ser un número entre 1 y 365.",
    "Los días de crédito deben ser un número entre 1 y 365.",
    'Tipo "Distribuidor": escribe Cliente o Prospecto.',
    'Avisar por "fax": escribe Correo, WhatsApp, Ambos o No avisar.',
    "Escribe el WhatsApp del cliente para avisarle por WhatsApp.",
    "Escribe los días de crédito para saber cuándo vence cada entrega.",
    "new",
  ]);
});

test("the columns are found by their name, in any order, below a title, and with other common names", () => {
  const rows = rowsOf([
    ["Clientes de Cozumel"],
    [],
    ["E-mail", "Razón social", "Celular", "Observaciones"],
    ["pagos@sol.mx", "Tienda Sol", "9875551234", "Cerrado los lunes"],
  ]);
  expect(rows).toEqual([
    expect.objectContaining({
      line: 4,
      name: "TIENDA SOL",
      status: "new",
      row: { line: 4, name: "Tienda Sol", email: "pagos@sol.mx", whatsapp: "9875551234", notes: "Cerrado los lunes" },
    }),
  ]);

  expect(previewImport([["Cliente sin nombre de columna"], ["x"]], [], "52")).toEqual({
    error: expect.stringContaining('No encontramos la columna "Nombre"'),
  });
  expect(previewImport([HEADERS, ["", ""]], [], "52")).toEqual({
    error: "El archivo no tiene clientes debajo de los encabezados.",
  });
});

test("a file with the columns the template no longer has, or with its old names, is still read", () => {
  const rows = rowsOf(
    [
      ["Nombre", "Contacto", "Notas", "Días de crédito", "Avisar por", "Correo"],
      ["Tienda Sol", "Ana López", "Cerrado los lunes", "30", "Correo", "pagos@sol.mx"],
    ],
    [],
  );
  expect(rows[0]).toMatchObject({
    status: "new",
    row: { contactName: "Ana López", notes: "Cerrado los lunes", creditDays: 30, notifyBy: "email" },
  });
});

test("every value a column lists is accepted", () => {
  const filled = { Nombre: "Hotel Nuevo", Correo: "a@b.mx", WhatsApp: "987 123 4567", "Días de crédito": "30" };
  for (const column of IMPORT_COLUMNS) {
    for (const option of column.options ?? []) {
      const rows = rowsOf([HEADERS, line({ ...filled, [column.header]: option })], []);
      expect(rows[0], `${column.header}: ${option}`).toMatchObject({ status: "new" });
    }
  }
});
