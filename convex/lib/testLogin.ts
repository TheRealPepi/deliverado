import type { Role } from "./access";
import { APP_URL, PROD_CONVEX_DEPLOYMENT, PUBLIC_URL } from "./origins";
import { cleanEmail } from "./text";

// Signing in without Google, to try the app on a development deployment (by
// hand, or from an automated browser, which Google turns away). Shared by the
// backend and the panel the sign-in page shows in development only.
//
// It can't open anything in production, three times over:
// - it only exists where the TEST_LOGIN_SECRET env var is set, which is never
//   done with `--prod`;
// - even with it, the production deployment refuses, found both by its own
//   address and by the app's address it signs in for;
// - it only signs in the made-up people below. `.test` is no real domain, so
//   none of them is anyone's Google account, and they are members of the test
//   company alone (`testLogin:seed`).

/** Every test user's email ends in this. */
export const TEST_EMAIL_DOMAIN = "prueba.deliverado.test";

/** The name the test company is created with. */
export const TEST_COMPANY_NAME = "Empresa de Prueba";

export type TestUser = {
  email: string;
  name: string;
  /** Null: signed in, in no company (sees the form to create one). */
  role: Role | null;
  /** What the sign-in panel calls them. */
  label: string;
};

const testUser = (local: string, name: string, role: Role | null, label: string): TestUser => ({
  email: `${local}@${TEST_EMAIL_DOMAIN}`,
  name,
  role,
  label,
});

/** One person for each role, and one in no company. The first one owns the test company. */
export const TEST_USERS: readonly TestUser[] = [
  testUser("dueno", "Dueña de Prueba", "owner", "Dueño"),
  testUser("admin", "Admin de Prueba", "admin", "Administrador"),
  testUser("oficina", "Oficina de Prueba", "office", "Oficina"),
  testUser("chofer", "Chofer de Prueba", "driver", "Chofer"),
  testUser("vendedor", "Vendedora de Prueba", "sales", "Vendedor"),
  testUser("chofer-vendedor", "Chofer Vendedor de Prueba", "driverSales", "Chofer y vendedor"),
  testUser("sin-acceso", "Sin Acceso de Prueba", null, "Sin empresa"),
  // An operator once SUPPORT_EMAILS has their email (see README).
  testUser("operador", "Operador de Prueba", null, "Operador"),
];

export const TEST_OWNER_EMAIL = TEST_USERS[0].email;

/** A shorter secret is taken as not set: it would be too easy to guess. */
export const MIN_TEST_SECRET_LENGTH = 16;

type Env = Record<string, string | undefined>;

const sameAddress = (a: string | undefined, b: string) =>
  !!a && a.trim().replace(/\/+$/, "").toLowerCase() === b.toLowerCase();

/** Whether a Convex URL (`https://<deployment>.convex.cloud`) is the production deployment's. */
const isProdDeploymentUrl = (url: string | undefined) => {
  if (!url) return false;
  try {
    return new URL(url.trim()).hostname.toLowerCase().split(".")[0] === PROD_CONVEX_DEPLOYMENT;
  } catch {
    return false;
  }
};

/**
 * Whether this is the deployment the real app runs on: Convex's own address
 * for it (set by Convex itself, so it can't be configured away), or the app's
 * address it signs in for (now or before the move to `app.`).
 */
function isProduction(env: Env): boolean {
  if (isProdDeploymentUrl(env.CONVEX_CLOUD_URL) || isProdDeploymentUrl(env.CONVEX_SITE_URL)) return true;
  return [env.SITE_URL, env.CUSTOM_AUTH_SITE_URL].some((site) =>
    [APP_URL, PUBLIC_URL].some((url) => sameAddress(site, url)),
  );
}

/**
 * The secret the test sign-in asks for on this deployment, or null where there
 * is no test sign-in: the env var isn't set (or is too short), or this is the
 * production deployment.
 */
export function testLoginSecret(env: Env): string | null {
  const secret = env.TEST_LOGIN_SECRET?.trim() ?? "";
  if (secret.length < MIN_TEST_SECRET_LENGTH) return null;
  if (isProduction(env)) return null;
  return secret;
}

/** Compares without stopping at the first difference, so the time taken doesn't hint at the secret. */
function sameSecret(given: string, secret: string): boolean {
  let diff = given.length ^ secret.length;
  for (let i = 0; i < secret.length; i++) {
    diff |= (given.charCodeAt(i) || 0) ^ secret.charCodeAt(i);
  }
  return diff === 0;
}

export function testUserByEmail(email: string): TestUser | null {
  const clean = cleanEmail(email);
  return TEST_USERS.find((user) => user.email === clean) ?? null;
}

/**
 * The test user that what was sent to sign in (`{ email, secret }`) is for, or
 * null when it must be refused: no test sign-in here, the wrong secret, or an
 * email that isn't one of the test users'.
 */
export function testLoginUser(
  credentials: Partial<Record<string, unknown>>,
  env: Env,
): TestUser | null {
  const secret = testLoginSecret(env);
  if (secret === null) return null;
  if (typeof credentials.secret !== "string" || !sameSecret(credentials.secret, secret)) return null;
  if (typeof credentials.email !== "string") return null;
  return testUserByEmail(credentials.email);
}
