import { describe, expect, it } from "vitest";
import { allowedRedirect, APP_URL, LEGACY_ORIGINS } from "./origins";

const SITE = "https://app.deliverado.com";

describe("where signing in goes back to", () => {
  it("is the address one signed in at, new or old", () => {
    for (const origin of [APP_URL, ...LEGACY_ORIGINS]) {
      expect(allowedRedirect(origin, SITE)).toBe(`${origin}/`);
    }
    expect(allowedRedirect("https://deliverado.com/entregas?x=1", SITE)).toBe(
      "https://deliverado.com/entregas?x=1",
    );
  });

  it("can be the configured site, e.g. in development", () => {
    expect(allowedRedirect("http://localhost:5173", "http://localhost:5173/")).toBe(
      "http://localhost:5173/",
    );
    expect(() => allowedRedirect("http://localhost:5173", SITE)).toThrow();
  });

  it("can be a path of the configured site", () => {
    expect(allowedRedirect("/entregas", `${SITE}/`)).toBe(`${SITE}/entregas`);
    expect(allowedRedirect("?a=1", SITE)).toBe(`${SITE}?a=1`);
    // Still our site, not another one's.
    expect(new URL(allowedRedirect("//evil.com", SITE)).origin).toBe(SITE);
  });

  it("is never another site, however much it looks like ours", () => {
    for (const url of [
      "https://evil.com",
      // Ours once; the name is free for anyone to take.
      "https://bioclean-app.netlify.app",
      "https://app.deliverado.com.evil.com",
      "https://app.deliverado.com@evil.com",
      "https://evil-deliverado.com",
      "https://otra.deliverado.com",
      "http://app.deliverado.com",
      "https://app.deliverado.com:8443",
      "javascript:alert(1)",
      "",
    ]) {
      expect(() => allowedRedirect(url, SITE), url).toThrow();
    }
  });
});
