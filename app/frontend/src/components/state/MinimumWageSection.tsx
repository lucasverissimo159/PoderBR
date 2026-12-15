import { useState } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useMinimumWage } from "@/api/states";
import { useI18n } from "@/i18n/useI18n";
import { PROTEINS, type Protein, formatBRL, formatNumber, formatPct } from "@/lib/calc";
import { Select } from "@/components/ui/Select";
import { useTheme } from "@/theme/useTheme";

export function MinimumWageSection({ uf, base, target }: { uf: string; base: number; target: number }) {
  const { t, locale } = useI18n();
  const { palette } = useTheme();
  const [protein, setProtein] = useState<Protein>("beef");
  const q = useMinimumWage(uf, base);
  if (!q.data) return null;
  const rows = q.data.rows;
  const data = rows.map((r) => ({
    year: r.year,
    wage: r.wage_pp_index[protein],
    income: r.income_pp_index[protein],
  }));
  const end = rows.find((r) => r.year === target) ?? rows[rows.length - 1];
  const start = rows.find((r) => r.year === base) ?? rows[0];

  return (
    <section className="rounded-lg border border-border bg-surface p-5 shadow-sm" data-testid="minimum-wage">
      <h2 className="text-lg font-semibold text-text-primary">{t("wage.title")}</h2>
      <p className="text-sm text-text-secondary mb-4">{t("wage.intro")}</p>
      <div className="flex flex-wrap gap-4 items-end mb-4">
        <Select
          label={t("controls.protein")}
          value={protein}
          onChange={(v) => setProtein(v as Protein)}
          options={PROTEINS.map((p) => ({ value: p, label: t(`protein.${p}`) }))}
        />
      </div>
      {base !== target && (
        <p className="text-base text-text-primary mb-4" data-testid="wage-summary">
          {t("wage.summary", {
            base,
            target,
            wageBase: formatBRL(start.minimum_wage, locale),
            wageTarget: formatBRL(end.minimum_wage, locale),
            protein: t(`protein.${protein}`).toLowerCase(),
            wagePP: formatPct(end.wage_pp_index[protein] - 100, locale),
            incomePP: formatPct(end.income_pp_index[protein] - 100, locale),
          })}
        </p>
      )}
      <div className="h-72" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={palette.grid} />
            <XAxis dataKey="year" tick={{ fontSize: 12, fill: palette.tick }} />
            <YAxis tick={{ fontSize: 12, fill: palette.tick }} width={48} domain={["auto", "auto"]} />
            <ReferenceLine y={100} stroke={palette.reference} />
            <Tooltip
              contentStyle={palette.tooltip}
              labelStyle={{ color: palette.tooltip.color }}
              formatter={(value, name) => [
                formatNumber(Number(value), locale, 1),
                name === "wage" ? t("wage.line") : t("wage.incomeLine"),
              ]}
            />
            <Legend formatter={(name) => (name === "wage" ? t("wage.line") : t("wage.incomeLine"))} />
            <Line type="monotone" dataKey="wage" stroke={palette.proteins[protein]} strokeWidth={2} dot={false} />
            <Line
              type="monotone"
              dataKey="income"
              stroke={palette.incomeLine}
              strokeDasharray="5 4"
              strokeWidth={1.5}
              dot={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <p className="text-xs text-text-secondary mt-3">{t("wage.note")}</p>
    </section>
  );
}
