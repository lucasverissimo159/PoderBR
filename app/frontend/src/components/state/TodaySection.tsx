import { useToday } from "@/api/states";
import { useI18n } from "@/i18n/useI18n";
import {
  PROTEINS,
  type Protein,
  cheapest,
  costPer100gProtein,
  formatBRL,
  formatNumber,
  minutesOfWork,
  unitsFor,
} from "@/lib/calc";
import { parsePrice, usePricesToday } from "@/lib/usePrices";
import { EstimatedBadge } from "@/components/ui/Badge";

function quarterLabel(period: string, t: ReturnType<typeof useI18n>["t"]) {
  return t("today.quarter", { q: Number(period.slice(4)), year: period.slice(0, 4) });
}

function formatDuration(minutes: number, locale: string, t: ReturnType<typeof useI18n>["t"]) {
  if (minutes < 60) return t("today.minutes", { value: formatNumber(minutes, locale, 0) });
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes - h * 60);
  return t("today.hoursMinutes", { h, m });
}

/** Indicators that need a price in reais: typed by the visitor, never invented. */
export function TodaySection({ uf }: { uf: string }) {
  const { t, locale } = useI18n();
  const today = useToday(uf);
  const [prices, setPrices] = usePricesToday();
  if (!today.data) return null;
  const d = today.data;
  const typed = Object.fromEntries(PROTEINS.map((p) => [p, parsePrice(prices[p])])) as Record<
    Protein,
    number
  >;
  const costs: Partial<Record<Protein, number>> = {};
  for (const p of PROTEINS) {
    if (typed[p] > 0) costs[p] = costPer100gProtein(typed[p], d.protein_content[p].grams_per_unit);
  }
  const best = cheapest(costs);
  const wageMonth = d.minimum_wage.month;

  return (
    <section className="rounded-lg border border-border bg-surface p-5 shadow-sm" data-testid="today">
      <h2 className="text-lg font-semibold text-text-primary">{t("today.title")}</h2>
      <p className="text-sm text-text-secondary mb-2">{t("today.intro")}</p>
      <p className="text-sm text-text-secondary mb-4">
        {t("today.work", {
          name: d.name,
          quarter: quarterLabel(d.work_period, t),
          earnings: formatBRL(d.work.earnings, locale),
          hours: formatNumber(d.work.weekly_hours, locale, 1),
          hourly: formatBRL(d.work.hourly, locale, 2),
        })}{" "}
        {t("today.wage", {
          value: formatBRL(d.minimum_wage.value, locale),
          month: `${wageMonth.slice(5)}/${wageMonth.slice(0, 4)}`,
        })}
      </p>
      <div className="overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="text-left text-text-secondary border-b border-border">
              <th className="py-2 pr-4">{t("controls.protein")}</th>
              <th className="py-2 pr-4">{t("today.colPrice")}</th>
              <th className="py-2 pr-4">{t("today.colMinutes")}</th>
              <th className="py-2 pr-4">{t("today.colWage")}</th>
              <th className="py-2 pr-4">{t("today.colProtein")}</th>
            </tr>
          </thead>
          <tbody>
            {PROTEINS.map((p) => {
              const price = typed[p];
              return (
                <tr key={p} className="border-b border-border/60 align-top">
                  <td className="py-2 pr-4 font-medium">
                    {t(`protein.${p}`)}
                    {best === p && (
                      <span className="ml-2 rounded-full bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 text-xs font-medium text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800">
                        {t("today.cheapest")}
                      </span>
                    )}
                  </td>
                  <td className="py-2 pr-4">
                    <label className="sr-only" htmlFor={`today-${p}`}>
                      {t("today.priceLabel", { protein: t(`protein.${p}`), unit: t(`unitPrice.${p}`) })}
                    </label>
                    <div className="flex items-center gap-1">
                      <input
                        id={`today-${p}`}
                        inputMode="decimal"
                        placeholder={t(`unitPrice.${p}`)}
                        value={prices[p]}
                        onChange={(e) => setPrices({ ...prices, [p]: e.target.value })}
                        className="h-9 w-28 rounded-md border border-border px-2 focus-ring"
                      />
                    </div>
                  </td>
                  <td className="py-2 pr-4" data-testid={`minutes-${p}`}>
                    {price > 0 ? formatDuration(minutesOfWork(price, d.work.hourly), locale, t) : "—"}
                  </td>
                  <td className="py-2 pr-4" data-testid={`wage-${p}`}>
                    {price > 0
                      ? `${formatNumber(unitsFor(d.minimum_wage.value, price), locale, 1)} ${t(`unit.${p}`)}`
                      : "—"}
                  </td>
                  <td className="py-2 pr-4" data-testid={`protein-${p}`}>
                    {price > 0 ? formatBRL(costs[p] as number, locale, 2) : "—"}
                    {p === "eggs" && (
                      <span className="ml-2">
                        <EstimatedBadge label={t("badge.estimatedShort")} tip={t("today.eggsTip")} />
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-text-secondary mt-3">{t("today.note")}</p>
    </section>
  );
}
