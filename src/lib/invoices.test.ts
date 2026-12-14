import { expect, test } from "vitest";
import { invoiceList } from "./invoices";

test("up to one past the limit, every number is shown: '+1 más' would hide just one", () => {
  expect(invoiceList("F-1")).toEqual({ all: ["F-1"], shown: ["F-1"], hidden: 0 });
  expect(invoiceList("F-1, F-2, F-3").hidden).toBe(0);
});

test("past that, only the first ones are shown and the rest are counted", () => {
  expect(invoiceList("F-1, F-2, F-3, F-4")).toEqual({
    all: ["F-1", "F-2", "F-3", "F-4"],
    shown: ["F-1", "F-2"],
    hidden: 2,
  });
});

test("an empty value has no numbers", () => {
  expect(invoiceList("")).toEqual({ all: [], shown: [], hidden: 0 });
});
