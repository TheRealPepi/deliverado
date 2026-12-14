import { expect, test } from "vitest";
import { cleanPerson, matchContact, mergeSighting, receiverProblem } from "./contacts";

test("who received a delivery needs a name, and a WhatsApp only has to be right if it's written", () => {
  expect(receiverProblem(undefined, "52")).toMatch("nombre de quien recibe");
  expect(receiverProblem({ name: "  " }, "52")).toMatch("nombre de quien recibe");
  expect(receiverProblem({ name: "Pedro" }, "52")).toBeNull();
  expect(receiverProblem({ name: "Pedro", role: "", whatsapp: "" }, "52")).toBeNull();
  expect(receiverProblem({ name: "Pedro", role: "Almacén", whatsapp: "987 123 4567" }, "52")).toBeNull();

  expect(receiverProblem({ name: "x".repeat(81) }, "52")).toMatch("nombre es demasiado largo");
  expect(receiverProblem({ name: "Pedro", role: "x".repeat(61) }, "52")).toMatch("puesto es demasiado largo");
  expect(receiverProblem({ name: "Pedro", whatsapp: "12345" }, "52")).toMatch("WhatsApp no es válido");
});

test("a typed person is saved tidy, and what can't be saved is left out rather than refused", () => {
  expect(cleanPerson({ name: "  Pedro   Canul ", role: " Almacén ", whatsapp: "(987) 123-4567" }, "52")).toEqual({
    name: "Pedro Canul",
    role: "Almacén",
    whatsapp: "529871234567",
  });
  // Nothing typed isn't saved as empty text.
  expect(cleanPerson({ name: "Pedro", role: "", whatsapp: "" }, "52")).toEqual({ name: "Pedro" });
  expect(cleanPerson({ name: "Pedro", whatsapp: "12345" }, "52")).toEqual({ name: "Pedro" });
  expect(cleanPerson({ name: "x".repeat(200) }, "52")!.name).toHaveLength(80);
  expect(cleanPerson({ name: " ", role: "Dueño" }, "52")).toBeNull();
});

test("a person is who has their WhatsApp, or their name when one of the two has no number", () => {
  const ana = { name: "Ana López", role: "Compras", whatsapp: "529871234567" };
  const pedro = { name: "Pedro Canul" };
  const saved = [ana, pedro];

  // The same number, whatever the name was typed as.
  expect(matchContact(saved, { name: "Anita", whatsapp: "529871234567" })).toBe(ana);
  // The same name, accents and capitals aside, when a number is missing on either side.
  expect(matchContact(saved, { name: "ana lopez" })).toBe(ana);
  expect(matchContact(saved, { name: "PEDRO CANUL", whatsapp: "529877654321" })).toBe(pedro);
  // Two people called the same, each with their number.
  expect(matchContact(saved, { name: "Ana López", whatsapp: "529870000000" })).toBeUndefined();
  expect(matchContact(saved, { name: "Luis Pech" })).toBeUndefined();
});

test("the latest time someone was seen says who they are, and nothing known is lost", () => {
  const saved = { name: "Ana López", role: "Compras", whatsapp: "529871234567", cardPhotoId: "card-1", lastVisitId: "visit-1", lastSeenAt: 100 };

  // Seen later, by a driver who only knew the name.
  expect(mergeSighting(saved, { name: "Ana Lopez", lastSeenAt: 200 })).toEqual({
    ...saved,
    name: "Ana Lopez",
    lastSeenAt: 200,
  });
  // Seen later with news: a promotion, a new number, another card.
  expect(
    mergeSighting(saved, { name: "Ana López", role: "Gerente", whatsapp: "529870000000", cardPhotoId: "card-2", lastVisitId: "visit-2", lastSeenAt: 200 }),
  ).toEqual({ name: "Ana López", role: "Gerente", whatsapp: "529870000000", cardPhotoId: "card-2", lastVisitId: "visit-2", lastSeenAt: 200 });

  // An earlier visit that uploads late only fills in what was missing.
  const bare = { name: "Ana López", lastSeenAt: 100 };
  expect(mergeSighting(bare, { name: "Anita", role: "Compras", whatsapp: "529871234567", lastSeenAt: 50 })).toEqual({
    name: "Ana López",
    role: "Compras",
    whatsapp: "529871234567",
    cardPhotoId: undefined,
    lastVisitId: undefined,
    lastSeenAt: 100,
  });

  // Picked from the list: the name stays as it was saved.
  expect(mergeSighting(saved, { name: "Otra", lastSeenAt: 200 }, { keepName: true }).name).toBe("Ana López");
});
