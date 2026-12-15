import { useState } from "react";
import { useCountries } from "@/api/states";
import { useI18n } from "@/i18n/useI18n";
import { formatNumber } from "@/lib/calc";
import { PageTitle, Text } from "@/components/ui/Typography";
import { Select } from "@/components/ui/Select";
import { LoadingState } from "@/components/ui/LoadingState";
import { ErrorState } from "@/components/ui/ErrorState";
import { EstimatedBadge } from "@/components/ui/Badge";

type Group = "meat" | "dairy_eggs";

export default function CountriesPage() {
  const { t, locale, lang } = useI18n();
  const q = useCountries();
  const [year, setYear] = useState<string | null>(null);
  const [group, setGroup] = useState<Group>("meat");

  if (q.isLoading) return <LoadingState message={t("common.loading")} />;
  if (q.isError || !q.data) {
    return (
      <ErrorState
        title={t("common.error")}
        message={t("common.errorMsg")}
        retryLabel={t("common.retry")}
        onRetry={() => q.refetch()}
      />
    );
  }

  const years = q.data.years.map(String);
  const selected = year ?? years[years.length - 1];
  const rows = (q.data.by_year[selected] ?? [])
    .filter((r) => r[group] !== null)
    .sort((a, b) => (b[group] as number) - (a[group] as number));
  const max = Math.max(1, ...rows.map((r) => r[group] as number));

  return (
    <div className="space-y-6">
      <div>
        <PageTitle>{t("countries.title")}</PageTitle>
        <div className="mt-1">
          <EstimatedBadge label={t("badge.estimatedShort")} tip={t("countries.why")} />
        </div>
        <Text>{t("countries.intro")}</Text>
      </div>
      <div
        className="rounded-md border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-4 text-sm text-amber-900 dark:text-amber-100 space-y-1"
        data-testid="countries-warning"
      >
        <p className="font-semibold">{t("countries.warnTitle")}</p>
        <p>{t("countries.why")}</p>
      </div>
      <div className="flex flex-wrap gap-4 items-end">
        <Select
          label={t("countries.group")}
          value={group}
          onChange={(v) => setGroup(v as Group)}
          options={[
            { value: "meat", label: t("countries.meat") },
            { value: "dairy_eggs", label: t("countries.dairyEggs") },
          ]}
        />
        <Select
          label={t("countries.year")}
          value={selected}
          onChange={setYear}
          options={years.map((y) => ({ value: y, label: y }))}
        />
      </div>
      <div className="overflow-x-auto rounded-lg border border-border bg-surface shadow-sm">
        <table className="min-w-full text-sm" data-testid="countries">
          <thead>
            <tr className="text-left text-text-secondary border-b border-border">
              <th className="py-2 px-3">{t("countries.country")}</th>
              <th className="py-2 px-3 w-2/3">{t("countries.index")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const value = r[group] as number;
              const isBrazil = r.code === "BRA";
              return (
                <tr
                  key={r.code}
                  className={`border-b border-border/60 ${isBrazil ? "bg-slate-50 dark:bg-slate-800 font-semibold" : ""}`}
                >
                  <td className="py-2 px-3">{lang === "pt" ? r.name_pt : r.name_en}</td>
                  <td className="py-2 px-3">
                    <div className="flex items-center gap-2">
                      <span className="w-14 text-right tabular-nums">{formatNumber(value, locale, 0)}</span>
                      <div className="flex-1 h-2 rounded bg-slate-100 dark:bg-slate-700" aria-hidden="true">
                        <div
                          className={`h-2 rounded ${isBrazil ? "bg-primary" : "bg-slate-400 dark:bg-slate-500"}`}
                          style={{ width: `${(value / max) * 100}%` }}
                        />
                      </div>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-text-secondary">{t("countries.note")}</p>
    </div>
  );
}
