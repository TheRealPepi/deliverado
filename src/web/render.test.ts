import { describe, expect, it } from "vitest";
import { APP_URL } from "../../convex/lib/origins";
import { pageAt } from "./pages";
import { PAGES, renderHead, renderPage } from "./render";

describe("the public site, as written at build", () => {
  it("has each page's own text before any JavaScript runs", () => {
    expect(renderPage("/")).toContain("no me llegó");
    expect(renderPage("/")).toContain("$1,490");
    expect(renderPage("/privacidad")).toContain("Privacidad y manejo de datos</h1>");
    expect(renderPage("/terminos")).toContain("Términos y condiciones</h1>");
  });

  it("sends who signs in to the app's address", () => {
    for (const { path } of PAGES) {
      expect(renderPage(path), path).toContain(`href="${APP_URL}/entrar"`);
      expect(renderPage(path), path).not.toContain('href="/entrar"');
    }
  });

  it("gives each page its own title and address", () => {
    expect(new Set(PAGES.map((p) => p.title)).size).toBe(PAGES.length);
    const head = renderHead(pageAt("/privacidad")!);
    expect(head).toContain("<title>Privacidad · Deliverado</title>");
    expect(head).toContain('href="https://deliverado.com/privacidad"');
    expect(head).toContain('content="https://deliverado.com/og-image.png"');
  });

  it("knows a page with or without the final slash", () => {
    expect(pageAt("/")?.file).toBe("index.html");
    expect(pageAt("/terminos/")?.file).toBe("terminos.html");
    expect(pageAt("/entregas")).toBeUndefined();
  });
});
