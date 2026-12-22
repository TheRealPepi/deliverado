import { cleanEmail } from "./text";

// Who operates the platform: they prepare companies and give support
// (`convex/support.ts`). A list in the deployment's environment, so nothing in
// the app can add anyone to it:
//
//   npx convex env set SUPPORT_EMAILS "ana@deliverado.com, luis@deliverado.com"

type Env = Record<string, string | undefined>;

/** Whether this account's email is one of SUPPORT_EMAILS (commas or spaces between them). */
export function isOperatorEmail(email: string | undefined, env: Env): boolean {
  if (!email) return false;
  const operators = (env.SUPPORT_EMAILS ?? "").split(/[\s,;]+/).filter(Boolean).map(cleanEmail);
  return operators.includes(cleanEmail(email));
}
