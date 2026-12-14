// Clients from a spreadsheet: the template's columns, and what each row of a
// filled-in file would do. The cleaning and the checks are the server's
// (`convex/lib/clientFields.ts`), so the preview refuses what `importBatch` would.
import {
  checkImportRow,
  IMPORT_FIELDS,
  importChanges,
  importError,
  MAX_IMPORT_ROWS,
  type ClientState,
  type ImportChanges,
  type ImportField,
  type ImportRow,
  type NotifyBy,
} from "../../convex/lib/clientFields";
import type { Id } from "../../convex/_generated/dataModel";
import { normalizeKey } from "../../convex/lib/text";

export { MAX_IMPORT_ROWS };

type ColumnKey =
  | "name"
  | "type"
  | "contactName"
  | "phone"
  | "address"
  | "notes"
  | "email"
  | "whatsapp"
  | "creditDays"
  | "notifyBy";

type Column = {
  key: ColumnKey;
  /** As the template writes it. */
  header: string;
  /** Other ways a file may call it; compared like client names (`normalizeKey`). */
  aliases: string[];
  /** What to write in it, for the template's instructions. */
  help: string;
  example: string;
  /** The only values it takes, for the template's dropdown. */
  options?: string[];
  /** Read when a file has it, but left out of the template to keep it short. */
  inTemplate?: false;
};

/** The columns the import reads, in the template's order. */
export const IMPORT_COLUMNS: Column[] = [
  {
    key: "name",
    header: "Nombre",
    aliases: ["Cliente", "Nombre del cliente", "Razón social", "Empresa", "Negocio"],
    help: "Obligatorio. Como lo conocen los choferes. Si ya existe un cliente con ese nombre (sin importar acentos, mayúsculas ni puntos), se actualizan sus datos después de que lo apruebes.",
    example: "HOTEL CASA MEXICANA",
  },
  {
    key: "type",
    header: "Tipo",
    aliases: ["Tipo de cliente"],
    help: "Cliente o Prospecto. Vacío = Cliente. Los choferes no ven a los prospectos. Un cliente que ya existe no vuelve a ser prospecto.",
    example: "Cliente",
    options: ["Cliente", "Prospecto"],
  },
  {
    key: "contactName",
    header: "Nombre de contacto principal",
    aliases: ["Contacto", "Contacto principal", "Persona de contacto", "Nombre de contacto", "Encargado", "Atención"],
    help: "Con quién tratar en el cliente.",
    example: "Ana López",
  },
  {
    key: "phone",
    header: "Teléfono",
    aliases: ["Tel", "Teléfono fijo"],
    help: "10 dígitos, o con clave de país (+52 987 123 4567).",
    example: "987 123 4567",
  },
  {
    key: "address",
    header: "Dirección",
    aliases: ["Domicilio"],
    help: "Calle, número y colonia. Solo como texto: la ubicación en el mapa se guarda en su primera entrega o con el pin en Rutas.",
    example: "Av. Rafael E. Melgar 100, Centro",
  },
  {
    key: "notes",
    header: "Notas",
    aliases: ["Observaciones", "Comentarios"],
    help: "Horarios, indicaciones para entregar, acuerdos…",
    example: "Recibe de 9 a 2",
    inTemplate: false,
  },
  {
    key: "email",
    header: "Correo",
    aliases: ["Email", "E-mail", "Correo electrónico", "Mail"],
    help: "A donde se envían los recordatorios de pago por correo.",
    example: "pagos@hotel.mx",
  },
  {
    key: "whatsapp",
    header: "WhatsApp",
    aliases: ["Whats", "Celular"],
    help: "A donde se envían los recordatorios de pago por WhatsApp. 10 dígitos, o con clave de país.",
    example: "987 765 4321",
  },
  {
    key: "creditDays",
    header: "Días de crédito",
    aliases: ["Días crédito", "Crédito", "Días"],
    help: "De la entrega a la fecha límite de pago, entre 1 y 365.",
    example: "30",
    inTemplate: false,
  },
  {
    key: "notifyBy",
    header: "Avisar por",
    aliases: ["Avisos", "Recordatorios", "Recordatorios de pago"],
    help: "Correo, WhatsApp, Ambos o No avisar. Avisar necesita el correo o el WhatsApp, y los días de crédito.",
    example: "Correo",
    options: ["Correo", "WhatsApp", "Ambos", "No avisar"],
    inTemplate: false,
  },
];

/** The columns the template has, in its order. */
export const TEMPLATE_COLUMNS = IMPORT_COLUMNS.filter((column) => column.inTemplate !== false);

/** What the preview calls each field it shows a change of. */
export const FIELD_LABEL: Record<ImportField, string> = {
  prospect: "Tipo",
  contactName: "Contacto",
  phone: "Teléfono",
  address: "Dirección",
  notes: "Notas",
  email: "Correo",
  whatsapp: "WhatsApp",
  creditDays: "Días de crédito",
  notifyBy: "Avisar por",
};

const NOTIFY_TEXT: Record<NotifyBy, string> = { email: "Correo", whatsapp: "WhatsApp", ambos: "Ambos" };

/** How a field's value reads in the preview: "—" when there is none. */
export function fieldText(field: ImportField, value: unknown): string {
  if (field === "prospect") return value === true ? "Prospecto" : "Cliente";
  if (value === undefined || value === null || value === "") return "—";
  if (field === "notifyBy") return NOTIFY_TEXT[value as NotifyBy];
  if (field === "phone" || field === "whatsapp") return `+${value as string}`;
  if (field === "creditDays") return `${value as number} días`;
  return String(value);
}

/** A client of the company, as the office's list has it. */
export type ExistingClient = ClientState & { _id: Id<"clients">; name: string };

export type Change = { field: ImportField; before: string; after: string };

export type PreviewRow =
  | { line: number; name: string; status: "error"; error: string }
  | { line: number; name: string; status: "new"; row: ImportRow; changes: Change[] }
  | {
      line: number;
      name: string;
      status: "update";
      row: ImportRow;
      clientId: Id<"clients">;
      /** As it is saved, which may be written differently from the file. */
      clientName: string;
      changes: Change[];
    }
  | { line: number; name: string; status: "same"; clientId: Id<"clients">; clientName: string };

export type Preview = { error: string } | { rows: PreviewRow[] };

const matches = (header: string, column: Column) => {
  const key = normalizeKey(header);
  return key !== "" && [column.header, ...column.aliases].some((name) => normalizeKey(name) === key);
};

/**
 * Which column of the file each of ours is in, from its header: of the first
 * rows that have a "Nombre", the one with the most of our columns. Instructions
 * may come before it, and an example whose "Cliente" (a type) reads as a name.
 */
function findHeader(table: string[][]) {
  let found: { headerIndex: number; at: Map<ColumnKey, number> } | null = null;
  for (let i = 0; i < Math.min(table.length, 10); i++) {
    const header = table[i];
    if (!header.some((cell) => matches(cell, IMPORT_COLUMNS[0]))) continue;
    const at = new Map<ColumnKey, number>();
    for (const column of IMPORT_COLUMNS) {
      const index = header.findIndex((cell) => matches(cell, column));
      if (index !== -1) at.set(column.key, index);
    }
    if (!found || at.size > found.at.size) found = { headerIndex: i, at };
  }
  return found;
}

const TYPES: Record<string, boolean> = { CLIENTE: false, ACTIVO: false, PROSPECTO: true };

const CHANNELS: Record<string, NotifyBy | "none"> = {
  CORREO: "email",
  EMAIL: "email",
  MAIL: "email",
  "CORREO ELECTRONICO": "email",
  WHATSAPP: "whatsapp",
  WHATS: "whatsapp",
  AMBOS: "ambos",
  "CORREO Y WHATSAPP": "ambos",
  "WHATSAPP Y CORREO": "ambos",
  NO: "none",
  "NO AVISAR": "none",
  NINGUNO: "none",
};

/** A row's cells as the mutation takes them, or what is wrong with one. */
function readRow(line: number, cell: (key: ColumnKey) => string): ImportRow | { error: string } {
  const row: ImportRow = { line, name: cell("name") };

  const type = normalizeKey(cell("type"));
  if (type) {
    if (!(type in TYPES)) return { error: `Tipo "${cell("type").trim()}": escribe Cliente o Prospecto.` };
    row.prospect = TYPES[type];
  }

  const days = normalizeKey(cell("creditDays"));
  if (days) {
    const match = /^(\d+)( DIAS?)?$/.exec(days);
    if (!match) return { error: "Los días de crédito deben ser un número entre 1 y 365." };
    row.creditDays = Number(match[1]);
  }

  const channel = normalizeKey(cell("notifyBy"));
  if (channel) {
    if (!(channel in CHANNELS)) {
      return { error: `Avisar por "${cell("notifyBy").trim()}": escribe Correo, WhatsApp, Ambos o No avisar.` };
    }
    row.notifyBy = CHANNELS[channel];
  }

  for (const key of ["contactName", "phone", "address", "notes", "email", "whatsapp"] as const) {
    const value = cell(key);
    if (value.trim()) row[key] = value;
  }
  return row;
}

const changeList = (existing: ClientState | null, changes: ImportChanges): Change[] =>
  IMPORT_FIELDS.filter((field) => field in changes).map((field) => ({
    field,
    before: fieldText(field, existing?.[field]),
    after: fieldText(field, changes[field]),
  }));

/**
 * What each row of a file (its cells as text, header included) would do: add
 * a client, update one that exists, change nothing, or nothing because it is
 * wrong. Blank rows are left out; the others keep their row number in the file.
 */
export function previewImport(
  table: string[][],
  existing: readonly ExistingClient[],
  phoneCountryCode: string,
): Preview {
  const found = findHeader(table);
  if (!found) {
    return { error: 'No encontramos la columna "Nombre". Usa la plantilla sin cambiar sus encabezados.' };
  }
  const { headerIndex, at } = found;

  const byKey = new Map(existing.map((client) => [normalizeKey(client.name), client]));
  const lineOf = new Map<string, number>();
  const rows: PreviewRow[] = [];

  for (let i = headerIndex + 1; i < table.length; i++) {
    const cells = table[i];
    if (cells.every((cell) => !cell.trim())) continue;
    // As the spreadsheet numbers its rows.
    const line = i + 1;
    const cell = (key: ColumnKey) => {
      const index = at.get(key);
      return index === undefined ? "" : (cells[index] ?? "");
    };
    const name = cell("name").trim();
    const fail = (error: string): PreviewRow => ({ line, name, status: "error", error });

    const read = readRow(line, cell);
    if ("error" in read) {
      rows.push(fail(read.error));
      continue;
    }
    const checked = checkImportRow(read, phoneCountryCode);
    if (!checked.ok) {
      rows.push(fail(checked.error));
      continue;
    }
    const clean = checked.value;
    const first = lineOf.get(clean.key);
    if (first !== undefined) {
      rows.push(fail(`Repetido: ya está en la fila ${first}.`));
      continue;
    }
    lineOf.set(clean.key, line);

    const client = byKey.get(clean.key) ?? null;
    const changes = importChanges(client, clean);
    const refused = importError(client, changes);
    if (refused) {
      rows.push(fail(refused));
    } else if (!client) {
      rows.push({ line, name: clean.name, status: "new", row: read, changes: changeList(null, changes) });
    } else if (Object.keys(changes).length === 0) {
      rows.push({ line, name: clean.name, status: "same", clientId: client._id, clientName: client.name });
    } else {
      rows.push({
        line,
        name: clean.name,
        status: "update",
        row: read,
        clientId: client._id,
        clientName: client.name,
        changes: changeList(client, changes),
      });
    }
  }

  if (rows.length === 0) return { error: "El archivo no tiene clientes debajo de los encabezados." };
  if (rows.length > MAX_IMPORT_ROWS) {
    return { error: `El archivo tiene ${rows.length} filas. Importa como máximo ${MAX_IMPORT_ROWS} a la vez.` };
  }
  return { rows };
}
