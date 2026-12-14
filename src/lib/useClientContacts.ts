import { api } from "../../convex/_generated/api";
import type { ClientContacts } from "./contacts";
import { useCachedQuery } from "./useCachedQuery";

/**
 * Everyone saved at every client, kept on the phone so a visit or a delivery
 * can pick who it was with without signal. Undefined until it is first
 * downloaded.
 */
export const useClientContacts = (): ClientContacts | undefined =>
  useCachedQuery(api.clientContacts.list, {}, "clientContacts");
