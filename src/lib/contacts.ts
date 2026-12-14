// The people at the clients, as the phone's wizards pick and type them: who a
// salesperson spoke with, who received a delivery. (`useClientContacts` keeps
// the list on the phone; the rules are in `convex/lib/contacts.ts`.)
import type { FunctionReturnType } from "convex/server";
import type { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";

/** The people saved at the company's clients, newest first (`clientContacts.list`). */
export type ClientContacts = FunctionReturnType<typeof api.clientContacts.list>;
export type SavedContact = ClientContacts[number];

/**
 * The people to pick from at one client, newest first. None for a client the
 * phone has no id of yet (a new name), or before the list is downloaded.
 */
export function contactsOf(
  contacts: ClientContacts | undefined,
  clientId: Id<"clients"> | undefined,
): SavedContact[] {
  if (!contacts || !clientId) return [];
  return contacts.filter((contact) => contact.clientId === clientId);
}

/** A person while a wizard has them: as typed, empty where nothing is written. */
export type PickedPerson = {
  /** Which saved person they are, when they were picked from the list. */
  contactId?: string;
  name: string;
  role: string;
  whatsapp: string;
};

export const NO_PERSON: PickedPerson = { name: "", role: "", whatsapp: "" };

/** A saved person as the fields show them: the number with its "+", since it has a country code. */
export const pickedPerson = (contact: SavedContact): PickedPerson => ({
  contactId: contact._id,
  name: contact.name,
  role: contact.role ?? "",
  whatsapp: contact.whatsapp ? `+${contact.whatsapp}` : "",
});

/** Whether anything was said of who it was. */
export const hasPerson = (person: PickedPerson | undefined): person is PickedPerson =>
  person !== undefined && (person.name + person.role + person.whatsapp).trim() !== "";

/** A person as the server is told who it was: who was picked only when someone was. */
export const personArg = ({ contactId, name, role, whatsapp }: PickedPerson) => ({
  ...(contactId ? { contactId } : {}),
  name,
  role,
  whatsapp,
});

/** "Ana López · Compras", or just the name of someone whose job nobody said. */
export const personLabel = (person: { name: string; role?: string | null }) => {
  const [name, role] = [person.name.trim(), person.role?.trim()];
  return role ? `${name} · ${role}` : name;
};
