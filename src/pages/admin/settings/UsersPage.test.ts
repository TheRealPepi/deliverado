import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import type { Me } from "../../../lib/me";
import { UsersPage } from "./UsersPage";

vi.mock("convex/react", () => ({
  useQuery: () => [{ _id: "d", role: "driver", email: "driver@example.com", isMe: false }],
  useMutation: () => vi.fn(),
}));

const render = (support: Me["support"]) => renderToStaticMarkup(createElement(UsersPage, { support }));
const live = { canEdit: false, setup: false, phoneApp: false, expiresAt: Date.now() + 60_000 };

test("read-only support sees how to enable editing instead of the form", () => {
  const markup = render(live);
  expect(markup).toContain("Permitir editar");
  expect(markup).not.toMatch(/<form|<select|Quitar/);
});

test("editing support can add users and change roles but cannot remove anyone", () => {
  const markup = render({ ...live, canEdit: true });
  expect(markup).toContain("<form");
  expect(markup).toContain('value="admin"');
  expect(markup).toContain('value="driver"');
  expect(markup).toContain("Rol de driver");
  expect(markup).not.toMatch(/value="owner"|Quitar/);
});

test("company admins and support during setup retain full controls", () => {
  for (const support of [null, { ...live, setup: true, canEdit: true }]) {
    const markup = render(support);
    expect(markup).toContain("<form");
    expect(markup).toContain("Rol de driver");
    expect(markup).toContain("Quitar");
  }
});
