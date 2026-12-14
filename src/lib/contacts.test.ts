import { expect, test } from "vitest";
import type { Id } from "../../convex/_generated/dataModel";
import {
  contactsOf,
  hasPerson,
  NO_PERSON,
  personArg,
  personLabel,
  pickedPerson,
  type ClientContacts,
} from "./contacts";

const HOTEL = "client1" as Id<"clients">;
const contact = (id: string, clientId: string, name: string, role: string | null, whatsapp: string | null) =>
  ({
    _id: id as Id<"clientContacts">,
    clientId: clientId as Id<"clients">,
    name,
    role,
    whatsapp,
    hasCard: false,
    lastSeenAt: 1,
  }) satisfies ClientContacts[number];
const ANA = contact("c1", "client1", "Ana López", "Compras", "529871234567");
const PEDRO = contact("c2", "client1", "Pedro Canul", null, null);
const LUIS = contact("c3", "client2", "Luis Pech", "Dueño", "529877654321");

test("a client's people are the ones to pick from, in the order they came", () => {
  expect(contactsOf([ANA, LUIS, PEDRO], HOTEL)).toEqual([ANA, PEDRO]);
  // A new name has no id yet, and so nobody; neither does a list not yet downloaded.
  expect(contactsOf([ANA, LUIS, PEDRO], undefined)).toEqual([]);
  expect(contactsOf(undefined, HOTEL)).toEqual([]);
});

test("someone picked fills the fields with what is known of them", () => {
  expect(pickedPerson(ANA)).toEqual({
    contactId: "c1",
    name: "Ana López",
    role: "Compras",
    // With its "+": it already has the country code.
    whatsapp: "+529871234567",
  });
  expect(pickedPerson(PEDRO)).toEqual({ contactId: "c2", name: "Pedro Canul", role: "", whatsapp: "" });
});

test("a person is told to the server with who was picked only when someone was", () => {
  expect(personArg(pickedPerson(ANA))).toEqual({
    contactId: "c1",
    name: "Ana López",
    role: "Compras",
    whatsapp: "+529871234567",
  });
  const typed = personArg({ contactId: undefined, name: "Pedro", role: "", whatsapp: "" });
  expect(typed).toEqual({ name: "Pedro", role: "", whatsapp: "" });
  expect(typed).not.toHaveProperty("contactId");
});

test("nobody is said until something is written, and a person is named with their job if it's known", () => {
  expect(hasPerson(undefined)).toBe(false);
  expect(hasPerson(NO_PERSON)).toBe(false);
  expect(hasPerson({ name: " ", role: "", whatsapp: "" })).toBe(false);
  expect(hasPerson({ name: "", role: "Almacén", whatsapp: "" })).toBe(true);

  expect(personLabel(ANA)).toBe("Ana López · Compras");
  expect(personLabel(PEDRO)).toBe("Pedro Canul");
  expect(personLabel({ name: " Pedro ", role: " " })).toBe("Pedro");
});
