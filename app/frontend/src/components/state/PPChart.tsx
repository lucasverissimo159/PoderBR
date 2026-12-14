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
import type { StateSeries } from "@/api/states";
import { useI18n } from "@/i18n/useI18n";
import { PROTEINS, formatBRL, formatNumber } from "@/lib/calc";
import { PROTEIN_COLORS } from "./colors";

export function PPChart({ series }: { series: StateSeries }) {
  const { t, locale } = useI18n();
  const data = series.rows.map((r) => ({
    year: r.year,
    income: r.income_index,
    ...Object.fromEntries(PROTEINS.map((p) => [p, r.proteins[p].pp_index])),
  }));

  return (
    <section className="rounded-lg border border-border bg-surface p-5 shadow-sm">
      <h2 className="text-lg font-semibold text-text-primary">
        {t("chart.ppTitle", { base: series.base_year })}
      </h2>
      <p className="text-sm text-text-secondary mb-4">{t("chart.ppDesc")}</p>
      <div className="h-80" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
            <XAxis dataKey="year" tick={{ fontSize: 12, fill: "#475569" }} />
            <YAxis tick={{ fontSize: 12, fill: "#475569" }} width={48} domain={["auto", "auto"]} />
            <ReferenceLine y={100} stroke="#94a3b8" />
            <Tooltip
              formatter={(value, name) => [
                formatNumber(Number(value), locale, 1),
                name === "income" ? t("chart.incomeLine") : t(`protein.${name as "beef"}`),
              ]}
            />
            <Legend
              formatter={(name) =>
                name === "income" ? t("chart.incomeLine") : t(`protein.${name as "beef"}`)
              }
            />
            {PROTEINS.map((p) => (
              <Line
                key={p}
                type="monotone"
                dataKey={p}
                stroke={PROTEIN_COLORS[p]}
                strokeWidth={2}
                dot={false}
              />
            ))}
            <Line
              type="monotone"
              dataKey="income"
              stroke="#64748b"
              strokeDasharray="5 4"
              strokeWidth={1.5}
              dot={false}
            />
          </LineChart>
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
                <th className="py-2 pr-4">{t("table.year")}</th>
                <th className="py-2 pr-4">{t("table.income")}</th>
                {PROTEINS.map((p) => (
                  <th key={p} className="py-2 pr-4">
                    {t(`protein.${p}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {series.rows.map((r) => (
                <tr key={r.year} className="border-b border-border/60">
                  <td className="py-1.5 pr-4 font-medium">{r.year}</td>
                  <td className="py-1.5 pr-4">{formatBRL(r.income, locale)}</td>
                  {PROTEINS.map((p) => (
                    <td key={p} className="py-1.5 pr-4">
                      {formatNumber(r.proteins[p].pp_index, locale, 1)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
