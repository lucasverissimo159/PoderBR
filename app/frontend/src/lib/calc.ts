export const PROTEINS = ["beef", "pork", "chicken", "eggs"] as const;
export type Protein = (typeof PROTEINS)[number];

/** Reference basket (ProteínaBR): 5 kg beef, 3 kg pork, 5 kg chicken, 5 dozen eggs. */
export const DEFAULT_QUANTITIES: Record<Protein, number> = {
  beef: 5,
  pork: 3,
  chicken: 5,
  eggs: 5,
};

/**
 * Amount that the same share of average income bought in the base year.
 * ppRatio = (income change) / (price change) between base and comparison year.
 */
export function baseYearEquivalent(quantity: number, ppRatio: number): number {
  if (!(ppRatio > 0)) throw new Error("ppRatio must be positive");
  return quantity / ppRatio;
}

/**
 * With a price typed by the user for the comparison year, estimate the base-year
 * price with the protein's price index and how many units average income buys.
 */
export function quantitiesFromPrice(args: {
  priceTarget: number;
  priceRatio: number; // index(target) / index(base)
  incomeBase: number;
  incomeTarget: number;
}): { priceBase: number; qtyBase: number; qtyTarget: number } {
  const { priceTarget, priceRatio, incomeBase, incomeTarget } = args;
  if (!(priceTarget > 0) || !(priceRatio > 0)) throw new Error("invalid price");
  const priceBase = priceTarget / priceRatio;
  return {
    priceBase,
    qtyBase: incomeBase / priceBase,
    qtyTarget: incomeTarget / priceTarget,
  };
}

export function formatPct(value: number, locale: string, signed = true): string {
  const text = new Intl.NumberFormat(locale, {
    maximumFractionDigits: 1,
    minimumFractionDigits: 1,
    signDisplay: signed ? "exceptZero" : "auto",
  }).format(value);
  return `${text}%`;
}

export function formatBRL(value: number, locale: string, digits = 0): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
  }).format(value);
}

export function formatNumber(value: number, locale: string, digits = 1): string {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: digits }).format(value);
}
