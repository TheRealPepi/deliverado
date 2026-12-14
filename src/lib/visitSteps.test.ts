import { expect, test } from "vitest";
import { emptyReport, type ReportDraft } from "./localVisit";
import {
  CHECK_IN_STEPS,
  checkInStepProblem,
  confirmedCheckIn,
  visitStepProblem,
  visitSteps,
  type CheckInDraft,
  type VisitStepKey,
} from "./visitSteps";

const CONTEXT = { phoneCountryCode: "52", visitDay: "2026-12-07" };

/** A report with every step answered but where they are, which is the visit's. */
const complete = (changes: Partial<ReportDraft> = {}): ReportDraft => ({
  ...emptyReport(),
  photos: {
    storefront: new Blob(["fachada"]),
    card: new Blob(["tarjeta"]),
    result: new Blob(["lo que pidió"]),
  },
  contact: { name: "Ana López", role: "Compras", whatsapp: "987 123 4567" },
  result: "cotizacion",
  nextStep: "Enviar cotización",
  followUpOn: "2026-12-10",
  ...changes,
});

const HERE = { lat: 20.5, lng: -86.95, accuracy: 12 };
const FACHADA = new Blob(["fachada"]);
/** A check-in ready to confirm. */
const checkIn = (changes: Partial<CheckInDraft> = {}): CheckInDraft => ({
  clientName: "HOTEL NUEVO",
  type: "prospecto",
  storefront: FACHADA,
  ...changes,
});

const keys = (visit: Parameters<typeof visitSteps>[0]) => visitSteps(visit).map((s) => s.key);
const valid = (key: VisitStepKey, draft: Parameters<typeof visitStepProblem>[1]) =>
  visitStepProblem(key, draft, CONTEXT) === null;

test("checking in asks who they're visiting, then for the storefront photo, then to confirm", () => {
  expect(CHECK_IN_STEPS.map((s) => s.key)).toEqual(["client", "storefront", "confirm"]);

  expect(checkInStepProblem("client", checkIn({ clientName: " " }))).toContain("cliente");
  // The type of visit isn't asked for: it comes with the client.
  expect(checkInStepProblem("client", checkIn({ type: undefined }))).toBeNull();
  // The photo isn't the client step's business.
  expect(checkInStepProblem("client", { clientName: "HOTEL", type: "prospecto" })).toBeNull();

  expect(checkInStepProblem("storefront", checkIn({ storefront: undefined }))).toContain("fachada");
  expect(checkInStepProblem("storefront", checkIn())).toBeNull();

  // Confirming needs all of it, said in the order of the steps.
  expect(checkInStepProblem("confirm", checkIn())).toBeNull();
  expect(checkInStepProblem("confirm", checkIn({ clientName: "", storefront: undefined }))).toContain("cliente");
  expect(checkInStepProblem("confirm", checkIn({ storefront: undefined }))).toContain("fachada");
});

test("a confirmed check-in is what the visit keeps: the client, its type and the photo", () => {
  expect(confirmedCheckIn(checkIn())).toEqual({
    clientName: "HOTEL NUEVO",
    type: "prospecto",
    storefront: FACHADA,
  });
  const chosen = checkIn({ clientId: "client1" as CheckInDraft["clientId"], type: "cliente_actual" });
  expect(confirmedCheckIn(chosen)).toEqual({
    clientId: "client1",
    clientName: "HOTEL NUEVO",
    type: "cliente_actual",
    storefront: FACHADA,
  });
  // A new name is a prospect, whatever came with it.
  expect(confirmedCheckIn(checkIn({ type: undefined })).type).toBe("prospecto");
  // A client of the list that came without its type (a route stop, before the
  // list was on the phone) is not taken for a prospect: the server sets it.
  const fromStop = checkIn({ clientId: "client1" as CheckInDraft["clientId"], type: undefined });
  expect(confirmedCheckIn(fromStop)).toEqual({
    clientId: "client1",
    clientName: "HOTEL NUEVO",
    storefront: FACHADA,
  });
});

test("the report asks where they are first, and only for what this visit owes", () => {
  // They tapped "Empezar visita": the client and the photo are the check-in's.
  const all = ["location", "contact", "result", "next", "finish"];
  expect(keys({})).toEqual(all);
  expect(emptyReport().step).toBe(all[0]);
  for (const result of ["pedido", "cotizacion", "muestra", "volver"] as const) {
    expect(keys({ result })).toEqual(all);
  }
  // A visit that ended without interest has no next step to fill.
  expect(keys({ result: "no_interesado" })).toEqual(all.filter((k) => k !== "next"));
  // Nobody recorded the departure: where they are by now says nothing of it.
  expect(keys({ departureMissed: true })).toEqual(all.filter((k) => k !== "location"));
  // A visit without the check-in's photo (from before it took one) owes it here.
  expect(visitSteps({}, true).map((s) => s.key)).toEqual(["location", "storefront", ...all.slice(1)]);
});

test("each step asks for its own data", () => {
  expect(valid("location", complete())).toBe(false);
  expect(valid("location", { ...complete(), leftLocation: HERE })).toBe(true);

  expect(valid("storefront", complete({ photos: {} }))).toBe(false);
  expect(valid("storefront", complete())).toBe(true);
  expect(valid("contact", complete())).toBe(true);
  // The business card is asked for, unless the person picked is saved with theirs.
  const noCard = complete({ photos: { storefront: FACHADA } });
  expect(visitStepProblem("contact", noCard, CONTEXT)).toContain("tarjeta");
  expect(visitStepProblem("contact", noCard, { ...CONTEXT, cardOnFile: true })).toBeNull();
  // Who it is comes before their card.
  expect(visitStepProblem("contact", { ...noCard, contact: { name: "", role: "", whatsapp: "" } }, CONTEXT)).toContain(
    "nombre de la persona",
  );

  expect(valid("contact", complete({ contact: { name: "Ana", role: "", whatsapp: "9871234567" } }))).toBe(false);
  expect(valid("contact", complete({ contact: { name: "Ana", role: "Dueña", whatsapp: "123" } }))).toBe(false);

  expect(valid("result", complete({ result: undefined }))).toBe(false);
  expect(valid("result", complete({ result: "pedido" }))).toBe(false);
  expect(valid("result", complete({ result: "pedido", orderAmount: "abc" }))).toBe(false);
  expect(valid("result", complete({ result: "pedido", orderAmount: "0" }))).toBe(false);
  expect(valid("result", complete({ result: "pedido", orderAmount: "1,800.50" }))).toBe(true);
  expect(valid("result", complete({ result: "no_interesado" }))).toBe(false);
  expect(valid("result", complete({ result: "no_interesado", rejectionReason: "precio" }))).toBe(true);
  // "Otro" asks for the reason in their words.
  const other = complete({ result: "no_interesado", rejectionReason: "otro" });
  expect(visitStepProblem("result", other, CONTEXT)).toContain("por qué no le interesó");
  expect(valid("result", { ...other, rejectionNote: "  " })).toBe(false);
  expect(valid("result", { ...other, rejectionNote: "Cierra el negocio" })).toBe(true);
  expect(valid("result", { ...other, rejectionNote: "x".repeat(201) })).toBe(false);
  // A quote request and a sample left come with a photo of what it was about.
  const noPhoto = { storefront: FACHADA };
  expect(visitStepProblem("result", complete({ photos: noPhoto }), CONTEXT)).toContain("pidió cotizar");
  expect(visitStepProblem("result", complete({ result: "muestra", photos: noPhoto }), CONTEXT)).toContain(
    "muestra",
  );
  expect(valid("result", complete({ result: "muestra" }))).toBe(true);
  // The others don't.
  expect(valid("result", complete({ result: "volver", photos: noPhoto }))).toBe(true);
  expect(valid("result", complete({ result: "pedido", orderAmount: "10", photos: noPhoto }))).toBe(true);

  expect(valid("next", complete({ nextStep: "" }))).toBe(false);
  expect(valid("next", complete({ followUpOn: "" }))).toBe(false);
  expect(valid("next", complete({ followUpOn: "2026-12-06" }))).toBe(false);
  expect(valid("next", complete({ followUpOn: CONTEXT.visitDay }))).toBe(true);
});

test("the report can only be saved with every step done", () => {
  // Where they are comes first.
  expect(visitStepProblem("finish", complete(), CONTEXT)).toContain("ubicación");
  const located = (changes: Partial<ReportDraft> = {}) => ({ ...complete(changes), leftLocation: HERE });
  expect(visitStepProblem("finish", located(), CONTEXT)).toBeNull();
  // Not of a visit whose departure nobody recorded.
  expect(visitStepProblem("finish", { ...complete(), departureMissed: true }, CONTEXT)).toBeNull();
  // The storefront photo, of a visit that owes it.
  const owed = { ...CONTEXT, askStorefront: true };
  expect(visitStepProblem("finish", located({ photos: {} }), owed)).toContain("fachada");
  expect(visitStepProblem("finish", located(), owed)).toBeNull();
  expect(visitStepProblem("finish", located({ followUpOn: "" }), CONTEXT)).toContain("fecha de seguimiento");
  // Without interest the follow-up isn't asked for, even with nothing in it.
  const no = located({
    result: "no_interesado",
    rejectionReason: "otro",
    rejectionNote: "Cierra el negocio",
    nextStep: "",
    followUpOn: "",
  });
  expect(visitStepProblem("finish", no, CONTEXT)).toBeNull();
  // What the first problem is follows the order of the steps.
  const noContact = { name: "", role: "", whatsapp: "" };
  expect(visitStepProblem("finish", located({ contact: noContact, result: undefined }), CONTEXT)).toContain(
    "nombre de la persona",
  );
});
