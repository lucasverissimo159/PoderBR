import {
  baseYearEquivalent,
  cheapest,
  costPer100gProtein,
  formatPct,
  hourlyEarnings,
  minutesOfWork,
  quantitiesFromPrice,
  unitsFor,
} from "./calc";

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

describe("indicators that use typed prices", () => {
  it("computes hourly earnings with 52/12 weeks per month", () => {
    expect(hourlyEarnings(4333.33, 40)).toBeCloseTo(25, 2);
  });
  it("turns a price into minutes of work", () => {
    // R$ 45 per kg with R$ 25 per hour = 1.8 hours = 108 minutes
    expect(minutesOfWork(45, 25)).toBeCloseTo(108, 6);
    expect(() => minutesOfWork(0, 25)).toThrow();
  });
  it("counts units bought by an amount", () => {
    expect(unitsFor(1621, 40)).toBeCloseTo(40.525, 6);
  });
  it("finds the cheapest protein per gram", () => {
    const costs = {
      beef: costPer100gProtein(45, 208), // R$ 21.63 per 100 g
      chicken: costPer100gProtein(15, 164), // R$ 9.15
      eggs: costPer100gProtein(10, 74.4), // R$ 13.44
    };
    expect(costs.chicken).toBeCloseTo(9.146, 3);
    expect(cheapest(costs)).toBe("chicken");
    expect(cheapest({})).toBeNull();
  });
});
