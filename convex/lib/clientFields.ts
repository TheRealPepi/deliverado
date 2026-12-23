// What the office writes about a client, cleaned and checked the same way by
// the mutations and by the import's preview (`src/lib/clientImport.ts`), so the
// preview refuses exactly the rows the server would.
import { CLIENT_REMINDERS_NOTICE, REMINDERS_AVAILABLE } from "./due";
import {
  cleanEmail,
  cleanName,
  cleanPhone,
  cleanText,
  isEmail,
  isPhone,
  MAX_CLIENT_ADDRESS,
  MAX_CLIENT_NAME,
  MAX_CLIENT_NOTES,
  normalizeKey,
} from "./text";
import { MAX_CONTACT_NAME } from "./visits";

export type NotifyBy = "email" | "whatsapp" | "ambos";

export type Check<T> = { ok: true; value: T } | { ok: false; error: string };

/** The client's fields the office edits, each one optional: only those given are checked. */
export type ClientFieldsInput = {
  contactName?: string;
  phone?: string;
  address?: string;
  notes?: string;
  email?: string;
  whatsapp?: string;
  creditDays?: number | null;
};

/**
 * The fields given, cleaned: "" for an empty one, which the caller either
 * clears (the client's forms) or leaves alone (an import).
 */
export function checkClientFields(
  input: ClientFieldsInput,
  phoneCountryCode: string,
): Check<ClientFieldsInput> {
  const value: ClientFieldsInput = {};

  if (input.contactName !== undefined) {
    const contactName = cleanText(input.contactName);
    if (contactName.length > MAX_CONTACT_NAME) {
      return { ok: false, error: "El nombre del contacto es demasiado largo." };
    }
    value.contactName = contactName;
  }

  if (input.phone !== undefined) {
    const phone = cleanPhone(input.phone, phoneCountryCode);
    if (phone && !isPhone(phone)) {
      return {
        ok: false,
        error: `El teléfono no es válido. Escríbelo con 10 dígitos, o con clave de país: +${phoneCountryCode} 987 123 4567.`,
      };
    }
    value.phone = phone;
  }

  if (input.address !== undefined) {
    const address = cleanText(input.address);
    if (address.length > MAX_CLIENT_ADDRESS) {
      return { ok: false, error: "La dirección es demasiado larga." };
    }
    value.address = address;
  }

  if (input.notes !== undefined) {
    // Notes keep their line breaks.
    const notes = input.notes.trim();
    if (notes.length > MAX_CLIENT_NOTES) {
      return {
        ok: false,
        error: `Las notas son demasiado largas (máximo ${MAX_CLIENT_NOTES} caracteres).`,
      };
    }
    value.notes = notes;
  }

  if (input.email !== undefined) {
    const email = cleanEmail(input.email);
    if (email && !isEmail(email)) return { ok: false, error: "El correo no es válido." };
    value.email = email;
  }

  if (input.whatsapp !== undefined) {
    const whatsapp = cleanPhone(input.whatsapp, phoneCountryCode);
    if (whatsapp && !isPhone(whatsapp)) {
      return {
        ok: false,
        error: `El número de WhatsApp no es válido. Escríbelo con clave de país, por ejemplo +${phoneCountryCode} 987 123 4567.`,
      };
    }
    value.whatsapp = whatsapp;
  }

  if (input.creditDays !== undefined) {
    const { creditDays } = input;
    if (creditDays !== null && (!Number.isInteger(creditDays) || creditDays < 1 || creditDays > 365)) {
      return { ok: false, error: "Los días de crédito deben ser un número entre 1 y 365." };
    }
    value.creditDays = creditDays;
  }

  return { ok: true, value };
}

/**
 * Why a client can't be sent its payment reminders the way it is set to,
 * if it can't: each channel needs its contact, and the due date the credit days.
 */
export function notifyError(client: {
  email?: string | null;
  whatsapp?: string | null;
  creditDays?: number | null;
  notifyBy?: NotifyBy | null;
}): string | null {
  const { notifyBy } = client;
  if (!notifyBy) return null;
  if (notifyBy !== "whatsapp" && !client.email) {
    return "Escribe el correo del cliente para avisarle por correo.";
  }
  if (notifyBy !== "email" && !client.whatsapp) {
    return "Escribe el WhatsApp del cliente para avisarle por WhatsApp.";
  }
  if (client.creditDays == null) {
    return "Escribe los días de crédito para saber cuándo vence cada entrega.";
  }
  return null;
}

/** A client's name as it is saved, and the key that finds it among the company's. */
export function checkClientName(name: string): Check<{ name: string; key: string }> {
  const clean = cleanName(name);
  const key = normalizeKey(clean);
  if (!key) return { ok: false, error: "Escribe el nombre del cliente." };
  if (clean.length > MAX_CLIENT_NAME) return { ok: false, error: "El nombre del cliente es demasiado largo." };
  return { ok: true, value: { name: clean, key } };
}

// --- Importing clients from a file ---

/** How many rows one import takes. */
export const MAX_IMPORT_ROWS = 1000;

/**
 * One row of an import file. A field left out is one the file leaves empty:
 * an existing client keeps what it has. `notifyBy: "none"` stops its reminders.
 */
export type ImportRow = {
  /** Its row in the file, for the messages. */
  line: number;
  name: string;
  prospect?: boolean;
  contactName?: string;
  phone?: string;
  address?: string;
  notes?: string;
  email?: string;
  whatsapp?: string;
  creditDays?: number;
  notifyBy?: NotifyBy | "none";
};

/** What an import can change in a client, in the order the preview shows it. */
export const IMPORT_FIELDS = [
  "prospect",
  "contactName",
  "phone",
  "address",
  "notes",
  "email",
  "whatsapp",
  "creditDays",
  "notifyBy",
] as const;
export type ImportField = (typeof IMPORT_FIELDS)[number];

/** A client as an import compares it: null or left out when it has nothing. */
export type ClientState = {
  prospect?: boolean | null;
  contactName?: string | null;
  phone?: string | null;
  address?: string | null;
  notes?: string | null;
  email?: string | null;
  whatsapp?: string | null;
  creditDays?: number | null;
  notifyBy?: NotifyBy | null;
};

/** The new value of each field an import changes; `undefined` clears it. */
export type ImportChanges = {
  prospect?: true | undefined;
  contactName?: string;
  phone?: string;
  address?: string;
  notes?: string;
  email?: string;
  whatsapp?: string;
  creditDays?: number;
  notifyBy?: NotifyBy | undefined;
};

/** A row's name and fields, cleaned, with the empty ones left out. */
export type CleanImportRow = {
  line: number;
  name: string;
  key: string;
  prospect?: boolean;
  fields: ClientFieldsInput;
  notifyBy?: NotifyBy | "none";
};

/** Cleans and checks one row of an import file. */
export function checkImportRow(row: ImportRow, phoneCountryCode: string): Check<CleanImportRow> {
  const named = checkClientName(row.name);
  if (!named.ok) return named;
  const checked = checkClientFields(
    {
      contactName: row.contactName,
      phone: row.phone,
      address: row.address,
      notes: row.notes,
      email: row.email,
      whatsapp: row.whatsapp,
      creditDays: row.creditDays,
    },
    phoneCountryCode,
  );
  if (!checked.ok) return checked;
  // Empty cells leave the client as it is.
  const fields = Object.fromEntries(
    Object.entries(checked.value).filter(([, value]) => value !== "" && value !== undefined && value !== null),
  ) as ClientFieldsInput;
  return {
    ok: true,
    value: {
      line: row.line,
      ...named.value,
      prospect: row.prospect,
      fields,
      notifyBy: row.notifyBy,
    },
  };
}

/**
 * What importing `row` changes in `existing`, or what a new client gets when
 * there is none: only what the file says and differs. A file can make a
 * prospect a client but never the other way round, and only a new client
 * starts as a prospect.
 */
export function importChanges(existing: ClientState | null, row: CleanImportRow): ImportChanges {
  const changes: ImportChanges = {};
  const was = existing ?? {};

  if (existing === null) {
    if (row.prospect === true) changes.prospect = true;
  } else if (row.prospect === false && existing.prospect === true) {
    // The key is there, with no value: it is cleared.
    changes.prospect = undefined;
  }

  const { fields } = row;
  for (const field of ["contactName", "phone", "address", "notes", "email", "whatsapp"] as const) {
    const value = fields[field];
    if (typeof value === "string" && value !== (was[field] ?? "")) changes[field] = value;
  }
  if (typeof fields.creditDays === "number" && fields.creditDays !== was.creditDays) {
    changes.creditDays = fields.creditDays;
  }

  if (row.notifyBy === "none") {
    if (was.notifyBy) changes.notifyBy = undefined;
  } else if (row.notifyBy !== undefined && row.notifyBy !== was.notifyBy) {
    changes.notifyBy = row.notifyBy;
  }
  return changes;
}

/** Why `changes` can't be made to `existing` (or to a new client), if they can't. */
export function importError(existing: ClientState | null, changes: ImportChanges): string | null {
  // Contact imports are still useful, but must not redirect existing reminders.
  if (!REMINDERS_AVAILABLE) {
    const channel = existing?.notifyBy;
    if (
      "notifyBy" in changes ||
      "creditDays" in changes ||
      ((channel === "email" || channel === "ambos") && "email" in changes) ||
      ((channel === "whatsapp" || channel === "ambos") && "whatsapp" in changes)
    ) {
      return CLIENT_REMINDERS_NOTICE;
    }
  }
  return notifyError({ ...(existing ?? {}), ...changes });
}
