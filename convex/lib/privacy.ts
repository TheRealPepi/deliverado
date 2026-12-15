// Shared by the backend and the frontend: what the export and the erasing of a
// person's data cover (`convex/privacy.ts`).

/** A company's tables, in the order the export lists them. */
export const EXPORT_TABLES = [
  "clients",
  "clientContacts",
  "deliveries",
  "invoiceNumbers",
  "visits",
  "routes",
  "vehicles",
  "reminders",
  "members",
] as const;

/** What is left of a person whose data was erased, where a name is required. */
export const ERASED_NAME = "Datos borrados";
