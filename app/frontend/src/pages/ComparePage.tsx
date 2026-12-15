import { Link } from "react-router-dom";
import { useMeta, useRanking, useStateComparison } from "@/api/states";
import { useI18n } from "@/i18n/useI18n";
import { PROTEINS, type Protein, formatPct } from "@/lib/calc";
import { PageTitle, Text } from "@/components/ui/Typography";
import { Select } from "@/components/ui/Select";
import { LoadingState } from "@/components/ui/LoadingState";
import { ErrorState } from "@/components/ui/ErrorState";
import { EstimatedBadge } from "@/components/ui/Badge";
import { useYearParams } from "@/components/state/YearControls";

export default function ComparePage() {
  const { t, locale } = useI18n();
  const meta = useMeta();
  const { params, base, target, set } = useYearParams(meta.data?.years);
  const raw = params.get("protein");
  const protein: Protein = PROTEINS.includes(raw as Protein) ? (raw as Protein) : "beef";
  const ranking = useRanking(protein, base, target);
  const brazil = useStateComparison("BR", base, target);

  if (meta.isLoading) return <LoadingState message={t("common.loading")} />;
  if (meta.isError || !meta.data) {
    return (
      <ErrorState
        title={t("common.error")}
        message={t("common.errorMsg")}
        retryLabel={t("common.retry")}
        onRetry={() => meta.refetch()}
      />
    );
  }

  const yearOptions = meta.data.years.map((y) => ({ value: String(y), label: String(y) }));
  const rows = ranking.data?.states ?? [];
  const maxAbs = Math.max(1, ...rows.map((r) => Math.abs(r.pp_change_pct)));
  const br = brazil.data?.proteins.find((p) => p.protein === protein);

  return (
    <div className="space-y-6">
      <div>
        <PageTitle>{t("compare.title")}</PageTitle>
        <Text>{t("compare.intro")}</Text>
      </div>
      <div className="flex flex-wrap gap-4 items-end">
        <Select
          label={t("controls.protein")}
          value={protein}
          onChange={(v) => set("protein", v)}
          options={PROTEINS.map((p) => ({ value: p, label: t(`protein.${p}`) }))}
        />
        <Select label={t("controls.baseYear")} value={String(base)} onChange={(v) => set("base", v)} options={yearOptions} />
        <Select label={t("controls.targetYear")} value={String(target)} onChange={(v) => set("target", v)} options={yearOptions} />
      </div>

      {ranking.isLoading && <LoadingState message={t("common.loading")} />}
      {ranking.isError && (
        <ErrorState
          title={t("common.error")}
          message={t("common.errorMsg")}
          retryLabel={t("common.retry")}
          onRetry={() => ranking.refetch()}
        />
      )}
      {rows.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-border bg-surface shadow-sm">
          <table className="min-w-full text-sm" data-testid="ranking">
            <thead>
              <tr className="text-left text-text-secondary border-b border-border">
                <th className="py-2 px-3">{t("compare.rank")}</th>
                <th className="py-2 px-3">{t("compare.state")}</th>
                <th className="py-2 px-3">{t("compare.income")}</th>
                <th className="py-2 px-3">{t("compare.price")}</th>
                <th className="py-2 px-3 w-1/3">{t("compare.pp")}</th>
              </tr>
            </thead>
            <tbody>
              {br && (
                <tr className="bg-slate-50 dark:bg-slate-800 border-b border-border font-medium">
                  <td className="py-2 px-3">—</td>
                  <td className="py-2 px-3">{t("compare.brazil")}</td>
                  <td className="py-2 px-3">{formatPct(br.income_change_pct, locale)}</td>
                  <td className="py-2 px-3">{formatPct(br.price_change_pct, locale)}</td>
                  <td className="py-2 px-3">{formatPct(br.pp_change_pct, locale)}</td>
                </tr>
              )}
              {rows.map((r, i) => {
                const width = `${(Math.abs(r.pp_change_pct) / maxAbs) * 100}%`;
                const positive = r.pp_change_pct >= 0;
                return (
                  <tr key={r.uf} className="border-b border-border/60">
                    <td className="py-2 px-3 text-text-secondary">{i + 1}</td>
                    <td className="py-2 px-3">
                      <Link
                        to={`/?uf=${r.uf}&base=${base}&target=${target}`}
                        className="text-primary hover:underline focus-ring rounded-sm"
                      >
                        {r.name}
                      </Link>
                      {r.price_basis.status === "estimated" && (
                        <span className="ml-2">
                          <EstimatedBadge label={t("badge.estimated")} tip={t("badge.estimatedTip")} />
                        </span>
                      )}
                    </td>
                    <td className="py-2 px-3">{formatPct(r.income_change_pct, locale)}</td>
                    <td className="py-2 px-3">{formatPct(r.price_change_pct, locale)}</td>
                    <td className="py-2 px-3">
                      <div className="flex items-center gap-2">
                        <span className={`w-16 text-right font-semibold ${positive ? "text-emerald-700 dark:text-emerald-400" : "text-red-700 dark:text-red-400"}`}>
                          {formatPct(r.pp_change_pct, locale)}
                        </span>
                        <div className="flex-1 h-2 rounded bg-slate-100 dark:bg-slate-700" aria-hidden="true">
                          <div
                            className={`h-2 rounded ${positive ? "bg-emerald-500" : "bg-red-500"}`}
                            style={{ width }}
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
      )}
    </div>
  );
}
