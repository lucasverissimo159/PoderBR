import { baseYearEquivalent, formatPct, quantitiesFromPrice } from "./calc";

describe("calc", () => {
  it("base-year equivalent divides by the purchasing power ratio", () => {
    // income +50%, price +20% -> pp ratio 1.25: 10 kg today = 8 kg back then
    expect(baseYearEquivalent(10, 1.5 / 1.2)).toBeCloseTo(8);
    expect(() => baseYearEquivalent(10, 0)).toThrow();
  });

  it("estimates base price and quantities from a typed price", () => {
    const r = quantitiesFromPrice({
      priceTarget: 50,
      priceRatio: 2,
      incomeBase: 1000,
      incomeTarget: 2400,
    });
    expect(r.priceBase).toBeCloseTo(25);
    expect(r.qtyBase).toBeCloseTo(40);
    expect(r.qtyTarget).toBeCloseTo(48);
  });

  it("formats signed percentages per locale", () => {
    expect(formatPct(12.345, "pt-BR")).toBe("+12,3%");
    expect(formatPct(-5, "en-US")).toBe("-5.0%");
  });
});
