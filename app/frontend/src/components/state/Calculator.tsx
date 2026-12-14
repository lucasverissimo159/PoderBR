import { useState } from "react";
import type { StateComparison } from "@/api/states";
import { useI18n } from "@/i18n/useI18n";
import {
  DEFAULT_QUANTITIES,
  PROTEINS,
  type Protein,
  baseYearEquivalent,
  formatBRL,
  formatNumber,
  quantitiesFromPrice,
} from "@/lib/calc";

function parse(text: string): number {
  const n = Number(text.replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export function Calculator({ data }: { data: StateComparison }) {
  const { t, locale } = useI18n();
  const [qty, setQty] = useState<Record<Protein, string>>(
    Object.fromEntries(PROTEINS.map((p) => [p, String(DEFAULT_QUANTITIES[p])])) as Record<
      Protein,
      string
    >,
  );
  const [price, setPrice] = useState<Record<Protein, string>>(
    Object.fromEntries(PROTEINS.map((p) => [p, ""])) as Record<Protein, string>,
  );
  const base = data.base_year;
  const target = data.target_year;

  return (
    <section className="rounded-lg border border-border bg-surface p-5 shadow-sm">
      <h2 className="text-lg font-semibold text-text-primary">{t("calc.title")}</h2>
      <p className="text-sm text-text-secondary mb-4">{t("calc.intro")}</p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {data.proteins.map((item) => {
          const p = item.protein;
          const q = parse(qty[p]);
          const eq = q ? baseYearEquivalent(q, item.pp_ratio) : 0;
          const unit = t(`unit.${p}`);
          const typedPrice = parse(price[p]);
          const priceRatio = 1 + item.price_change_pct / 100;
          const fromPrice =
            typedPrice > 0
              ? quantitiesFromPrice({
                  priceTarget: typedPrice,
                  priceRatio,
                  incomeBase: data.income_base,
                  incomeTarget: data.income_target,
                })
              : null;
          return (
            <div key={p} className="rounded-md border border-border p-4 flex flex-col gap-2">
              <h3 className="font-semibold">{t(`protein.${p}`)}</h3>
              <label className="text-sm text-text-secondary" htmlFor={`qty-${p}`}>
                {t("calc.qty", { year: target })} ({unit})
              </label>
              <input
                id={`qty-${p}`}
                inputMode="decimal"
                value={qty[p]}
                onChange={(e) => setQty({ ...qty, [p]: e.target.value })}
                className="h-10 rounded-md border border-border px-3 focus-ring"
              />
              {q > 0 && (
                <>
                  <p className="text-base font-semibold" data-testid={`equiv-${p}`}>
                    {t("calc.result", {
                      year: base,
                      value: `${formatNumber(eq, locale, 1)} ${unit}`,
                    })}
                  </p>
                  {base !== target && Math.abs(eq - q) > 0.01 && (
                    <p className="text-xs text-text-secondary">
                      {eq > q ? t("calc.verdictMore", { base }) : t("calc.verdictLess", { base })}
                    </p>
                  )}
                </>
              )}
              <label className="text-sm text-text-secondary mt-2" htmlFor={`price-${p}`}>
                {t("calc.price", { year: target })} ({t(`unitPrice.${p}`)})
              </label>
              <input
                id={`price-${p}`}
                inputMode="decimal"
                placeholder="—"
                value={price[p]}
                onChange={(e) => setPrice({ ...price, [p]: e.target.value })}
                className="h-10 rounded-md border border-border px-3 focus-ring"
              />
              {fromPrice && (
                <p className="text-xs text-text-secondary">
                  {t("calc.priceResult", {
                    target,
                    base,
                    qtyTarget: `${formatNumber(fromPrice.qtyTarget, locale, 1)} ${unit}`,
                    qtyBase: `${formatNumber(fromPrice.qtyBase, locale, 1)} ${unit}`,
                    priceBase: formatBRL(fromPrice.priceBase, locale, 2),
                  })}
                </p>
              )}
            </div>
          );
        })}
      </div>
      <p className="text-xs text-text-secondary mt-4">{t("calc.priceIntro")}</p>
    </section>
  );
}
