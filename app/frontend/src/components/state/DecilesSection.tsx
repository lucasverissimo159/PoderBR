import { useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useDeciles } from "@/api/states";
import { useI18n } from "@/i18n/useI18n";
import { useTheme } from "@/theme/useTheme";
import { PROTEINS, type Protein, formatBRL, formatPct } from "@/lib/calc";
import { Select } from "@/components/ui/Select";

export function DecilesSection({ uf, base, target }: { uf: string; base: number; target: number }) {
  const { t, locale } = useI18n();
  const { palette } = useTheme();
  const [protein, setProtein] = useState<Protein>("beef");
  const q = useDeciles(uf, base, target);
  if (!q.data || base === target) return null;
  const rows = q.data.deciles;
  const data = rows.map((r) => ({ decile: r.decile, value: r.pp_change_pct[protein] }));
  const poorest = rows[0].pp_change_pct[protein];
  const richest = rows[9].pp_change_pct[protein];
  const diff = poorest - richest;
  const verdict =
    Math.abs(diff) < 1 ? "deciles.same" : diff < 0 ? "deciles.poorLost" : "deciles.richLost";

  return (
    <section className="rounded-lg border border-border bg-surface p-5 shadow-sm" data-testid="deciles">
      <h2 className="text-lg font-semibold text-text-primary">{t("deciles.title")}</h2>
      <p className="text-sm text-text-secondary mb-4">{t("deciles.intro")}</p>
      <div className="flex flex-wrap gap-4 items-end mb-4">
        <Select
          label={t("controls.protein")}
          value={protein}
          onChange={(v) => setProtein(v as Protein)}
          options={PROTEINS.map((p) => ({ value: p, label: t(`protein.${p}`) }))}
        />
      </div>
      <p className="text-base text-text-primary mb-4" data-testid="deciles-summary">
        {t("deciles.summary", {
          base,
          target,
          protein: t(`protein.${protein}`).toLowerCase(),
          poorest: formatPct(poorest, locale),
          richest: formatPct(richest, locale),
        })}{" "}
        {t(verdict)}
      </p>
      <div className="h-64" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={palette.grid} />
            <XAxis
              dataKey="decile"
              tick={{ fontSize: 12, fill: palette.tick }}
              tickFormatter={(d) => t("deciles.tick", { d })}
            />
            <YAxis tick={{ fontSize: 12, fill: palette.tick }} width={48} />
            <ReferenceLine y={0} stroke={palette.reference} />
            <Tooltip
              contentStyle={palette.tooltip}
              labelStyle={{ color: palette.tooltip.color }}
              cursor={{ fill: palette.grid, opacity: 0.4 }}
              formatter={(value) => [formatPct(Number(value), locale), t("compare.pp")]}
              labelFormatter={(d) => t("deciles.label", { d: String(d) })}
            />
            <Bar dataKey="value">
              {data.map((r) => (
                <Cell key={r.decile} fill={r.value >= 0 ? palette.positive : palette.negative} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <details className="mt-4">
        <summary className="cursor-pointer text-sm font-medium text-primary focus-ring rounded-sm">
          {t("table.show")}
        </summary>
        <div className="overflow-x-auto mt-3">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="text-left text-text-secondary border-b border-border">
                <th className="py-2 pr-4">{t("deciles.col")}</th>
                <th className="py-2 pr-4">{t("deciles.income", { year: base })}</th>
                <th className="py-2 pr-4">{t("deciles.income", { year: target })}</th>
                <th className="py-2 pr-4">{t("compare.income")}</th>
                <th className="py-2 pr-4">{t("compare.pp")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.decile} className="border-b border-border/60">
                  <td className="py-1.5 pr-4 font-medium">{t("deciles.label", { d: String(r.decile) })}</td>
                  <td className="py-1.5 pr-4">{formatBRL(r.income_base, locale)}</td>
                  <td className="py-1.5 pr-4">{formatBRL(r.income_target, locale)}</td>
                  <td className="py-1.5 pr-4">{formatPct(r.income_change_pct, locale)}</td>
                  <td className="py-1.5 pr-4">{formatPct(r.pp_change_pct[protein], locale)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <p className="text-xs text-text-secondary mt-3">{t("deciles.note")}</p>
    </section>
  );
}
