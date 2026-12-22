import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { APP_URL, PROD_CONVEX_DEPLOYMENT, PUBLIC_URL } from "./origins";
import {
  TEST_EMAIL_DOMAIN,
  TEST_OWNER_EMAIL,
  TEST_USERS,
  testLoginSecret,
  testLoginUser,
} from "./testLogin";

const SECRET = "un-secreto-de-prueba-largo";
const DEV = { TEST_LOGIN_SECRET: SECRET, SITE_URL: "http://localhost:5173" };

test("there is a test user for every role, one without access, an operator, all on the made-up domain", () => {
  expect(TEST_USERS.map((user) => user.role)).toEqual([
    "owner",
    "admin",
    "office",
    "driver",
    "sales",
    "driverSales",
    null,
    null,
  ]);
  for (const user of TEST_USERS) expect(user.email.endsWith(`@${TEST_EMAIL_DOMAIN}`)).toBe(true);
  expect(new Set(TEST_USERS.map((user) => user.email)).size).toBe(TEST_USERS.length);
});

test("a deployment without the secret, or with a short one, has no test sign-in", () => {
  expect(testLoginSecret({})).toBeNull();
  expect(testLoginSecret({ TEST_LOGIN_SECRET: "" })).toBeNull();
  expect(testLoginSecret({ TEST_LOGIN_SECRET: "corto" })).toBeNull();
  expect(testLoginSecret({ TEST_LOGIN_SECRET: "               x" })).toBeNull();
  expect(testLoginSecret(DEV)).toBe(SECRET);
});

test("the deployment the real app signs in with never has it, even with the secret", () => {
  expect(testLoginSecret({ TEST_LOGIN_SECRET: SECRET, SITE_URL: APP_URL })).toBeNull();
  expect(testLoginSecret({ TEST_LOGIN_SECRET: SECRET, SITE_URL: `${APP_URL}/` })).toBeNull();
  expect(testLoginSecret({ TEST_LOGIN_SECRET: SECRET, SITE_URL: APP_URL.toUpperCase() })).toBeNull();
  expect(testLoginSecret({ ...DEV, CUSTOM_AUTH_SITE_URL: APP_URL })).toBeNull();
  // Where the app lived before.
  expect(testLoginSecret({ TEST_LOGIN_SECRET: SECRET, SITE_URL: PUBLIC_URL })).toBeNull();
});

test("the production deployment never has it, whatever its SITE_URL says", () => {
  const prod = `https://${PROD_CONVEX_DEPLOYMENT}`;
  expect(testLoginSecret({ ...DEV, CONVEX_CLOUD_URL: `${prod}.convex.cloud` })).toBeNull();
  expect(testLoginSecret({ ...DEV, CONVEX_SITE_URL: `${prod}.convex.site` })).toBeNull();
  expect(
    testLoginSecret({
      ...DEV,
      CONVEX_CLOUD_URL: "https://some-dev-123.convex.cloud",
      CONVEX_SITE_URL: "https://some-dev-123.convex.site",
    }),
  ).toBe(SECRET);
});

test("PROD_CONVEX_DEPLOYMENT is the deployment the app's sign-in goes to", () => {
  for (const file of ["netlify.toml", "web/netlify.toml"]) {
    const deployments = [...readFileSync(file, "utf8").matchAll(/https:\/\/([a-z0-9-]+)\.convex\.site/g)];
    expect(deployments.length, file).toBeGreaterThan(0);
    for (const [, name] of deployments) expect(name, file).toBe(PROD_CONVEX_DEPLOYMENT);
  }
});

test("only a test user's email with the right secret signs in", () => {
  expect(testLoginUser({ email: TEST_OWNER_EMAIL, secret: SECRET }, DEV)?.role).toBe("owner");
  expect(testLoginUser({ email: ` ${TEST_OWNER_EMAIL.toUpperCase()} `, secret: SECRET }, DEV)?.email).toBe(
    TEST_OWNER_EMAIL,
  );

  expect(testLoginUser({ email: TEST_OWNER_EMAIL, secret: "otro-secreto-de-prueba" }, DEV)).toBeNull();
  expect(testLoginUser({ email: TEST_OWNER_EMAIL, secret: "" }, DEV)).toBeNull();
  expect(testLoginUser({ email: TEST_OWNER_EMAIL, secret: SECRET.slice(0, -1) }, DEV)).toBeNull();
  expect(testLoginUser({ email: TEST_OWNER_EMAIL, secret: `${SECRET}x` }, DEV)).toBeNull();
  expect(testLoginUser({ email: TEST_OWNER_EMAIL, secret: ` ${SECRET}` }, DEV)).toBeNull();
  expect(testLoginUser({ email: TEST_OWNER_EMAIL }, DEV)).toBeNull();
  expect(testLoginUser({ secret: SECRET }, DEV)).toBeNull();
  expect(testLoginUser({ email: "duena@example.com", secret: SECRET }, DEV)).toBeNull();
  expect(testLoginUser({ email: `otro@${TEST_EMAIL_DOMAIN}`, secret: SECRET }, DEV)).toBeNull();
});

test("without a test sign-in nothing signs in, not even with an empty secret", () => {
  expect(testLoginUser({ email: TEST_OWNER_EMAIL, secret: "" }, {})).toBeNull();
  expect(testLoginUser({ email: TEST_OWNER_EMAIL, secret: "corto" }, { TEST_LOGIN_SECRET: "corto" })).toBeNull();
  expect(
    testLoginUser({ email: TEST_OWNER_EMAIL, secret: SECRET }, { TEST_LOGIN_SECRET: SECRET, SITE_URL: APP_URL }),
  ).toBeNull();
});
