// Shared by the backend and the frontend: the people at a client that the
// phones offer to pick from (`clientContacts`), and who received a delivery.

import { cleanPhone, cleanText, isPhone, normalizeKey } from "./text";
import { MAX_CONTACT_NAME, MAX_CONTACT_ROLE } from "./visits";

/** A person as typed on a phone: a field nobody filled in is empty or missing. */
export type TypedPerson = { name: string; role?: string; whatsapp?: string };

/** What is known of a person, cleaned up: what isn't known is missing. */
export type Person = { name: string; role?: string; whatsapp?: string };

/** A saved person as the app gets them: what isn't known is null. */
export const personRow = ({ name, role, whatsapp }: Person) => ({
  name,
  role: role ?? null,
  whatsapp: whatsapp ?? null,
});

/**
 * What is wrong with a person of whom only the name is needed, or null:
 * `noName` is what to say when even that is missing. (Who a salesperson spoke
 * with needs all three: `contactProblem`.)
 */
export function personProblem(
  person: TypedPerson | undefined,
  phoneCountryCode: string,
  noName: string,
): string | null {
  const name = cleanText(person?.name ?? "");
  if (!name) return noName;
  if (name.length > MAX_CONTACT_NAME) return "El nombre es demasiado largo.";
  if (cleanText(person?.role ?? "").length > MAX_CONTACT_ROLE) return "El puesto es demasiado largo.";
  const whatsapp = cleanPhone(person?.whatsapp ?? "", phoneCountryCode);
  if (whatsapp && !isPhone(whatsapp)) {
    return `El número de WhatsApp no es válido. Escríbelo con 10 dígitos, o con clave de país: +${phoneCountryCode} 987 123 4567.`;
  }
  return null;
}

/** What is wrong with who received a delivery, or null. The driver may only know their name. */
export const receiverProblem = (receiver: TypedPerson | undefined, phoneCountryCode: string) =>
  personProblem(receiver, phoneCountryCode, "Escribe el nombre de quien recibe.");

/**
 * A typed person as it is saved, or null without a name. Never refuses: what
 * is too long is cut and a WhatsApp that isn't a number is left out, for
 * something that already happened and can't be asked again.
 */
export function cleanPerson(person: TypedPerson, phoneCountryCode: string): Person | null {
  const name = cleanText(person.name).slice(0, MAX_CONTACT_NAME).trim();
  if (!name) return null;
  const role = cleanText(person.role ?? "").slice(0, MAX_CONTACT_ROLE).trim();
  const whatsapp = cleanPhone(person.whatsapp ?? "", phoneCountryCode);
  return {
    name,
    ...(role ? { role } : {}),
    ...(isPhone(whatsapp) ? { whatsapp } : {}),
  };
}

/**
 * Which of a client's saved people `person` is, if any: whoever has their
 * WhatsApp or, when one of the two has none, their name (ignoring accents and
 * capitals). Two people with the same name and different numbers stay apart.
 */
export function matchContact<Row extends Person>(
  rows: readonly Row[],
  person: Person,
): Row | undefined {
  if (person.whatsapp) {
    const sameNumber = rows.find((row) => row.whatsapp === person.whatsapp);
    if (sameNumber) return sameNumber;
  }
  const key = normalizeKey(person.name);
  return rows.find(
    (row) => normalizeKey(row.name) === key && (!row.whatsapp || !person.whatsapp),
  );
}

/** A saved person plus when they were last seen and what came with that. */
export type Sighting<Card, Visit> = Person & {
  cardPhotoId?: Card;
  lastVisitId?: Visit;
  lastSeenAt: number;
};

/**
 * A saved person after being seen again. The latest sighting says who they
 * are now; an earlier one that turns up late (it was waiting on a phone) only
 * fills in what was missing. Nothing known is ever lost. With `keepName`, for
 * someone picked from the list, the name stays as saved.
 */
export function mergeSighting<Card, Visit>(
  saved: Sighting<Card, Visit>,
  seen: Sighting<Card, Visit>,
  { keepName = false }: { keepName?: boolean } = {},
): Sighting<Card, Visit> {
  const [older, newer] = seen.lastSeenAt >= saved.lastSeenAt ? [saved, seen] : [seen, saved];
  return {
    name: keepName ? saved.name : newer.name,
    role: newer.role ?? older.role,
    whatsapp: newer.whatsapp ?? older.whatsapp,
    cardPhotoId: newer.cardPhotoId ?? older.cardPhotoId,
    lastVisitId: newer.lastVisitId ?? older.lastVisitId,
    lastSeenAt: newer.lastSeenAt,
  };
}
