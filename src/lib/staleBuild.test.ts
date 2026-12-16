import { expect, test } from "vitest";
import { RELOAD_COOLDOWN_MS, shouldReload } from "./staleBuild";

test("the first failure reloads", () => {
  expect(shouldReload(1_000_000, null)).toBe(true);
});

test("a failure right after a reload doesn't reload again: the file is really missing", () => {
  expect(shouldReload(1_000_000, 1_000_000 - 2_000)).toBe(false);
});

test("a failure long after the last reload (another deploy) reloads", () => {
  expect(shouldReload(1_000_000, 1_000_000 - RELOAD_COOLDOWN_MS - 1)).toBe(true);
});
