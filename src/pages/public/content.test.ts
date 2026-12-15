import { describe, expect, it } from "vitest";
import { annualPrice, pesos, PLANS, WHATSAPP_NUMBER, whatsappLink } from "./content";

const plan = (id: string) => PLANS.find((p) => p.id === id)!;

describe("plans", () => {
  // The numbers printed in the sales presentation.
  it("charge a year as the months that are not free", () => {
    expect(annualPrice(plan("basico"))).toBe(4290);
    expect(annualPrice(plan("pro"))).toBe(4900);
    expect(annualPrice(plan("empresarial"))).toBe(13410);
  });

  it("recommend exactly one", () => {
    expect(PLANS.filter((p) => p.featured).map((p) => p.id)).toEqual(["pro"]);
  });

  it("never mark as coming what a plan leaves out", () => {
    for (const p of PLANS) {
      for (const f of p.features) expect(f.upcoming && !f.included, f.text).toBeFalsy();
    }
  });
});

describe("pesos", () => {
  it("groups the thousands", () => {
    expect(pesos(390)).toBe("$390");
    expect(pesos(13410)).toBe("$13,410");
  });
});

describe("whatsappLink", () => {
  it("opens a chat with our number and the message written", () => {
    const link = new URL(whatsappLink("Hola, ¿me interesa el plan Básico?"));
    expect(link.origin).toBe("https://wa.me");
    expect(link.pathname).toBe(`/${WHATSAPP_NUMBER}`);
    expect(link.searchParams.get("text")).toBe("Hola, ¿me interesa el plan Básico?");
  });

  it("writes to a number with its country code, digits only", () => {
    expect(WHATSAPP_NUMBER).toMatch(/^52\d{10}$/);
  });
});
