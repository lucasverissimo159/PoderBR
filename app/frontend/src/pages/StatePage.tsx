import { useMeta, useStateComparison, useStateSeries } from "@/api/states";
import { useI18n } from "@/i18n/useI18n";
import { formatBRL, formatPct } from "@/lib/calc";
import { PageTitle, Text } from "@/components/ui/Typography";
import { Select } from "@/components/ui/Select";
import { LoadingState } from "@/components/ui/LoadingState";
import { ErrorState } from "@/components/ui/ErrorState";
import { ProteinCard } from "@/components/state/ProteinCard";
import { PPChart } from "@/components/state/PPChart";
import { Calculator } from "@/components/state/Calculator";
import { useYearParams } from "@/components/state/YearControls";
import { TodaySection } from "@/components/state/TodaySection";
import { DecilesSection } from "@/components/state/DecilesSection";
import { MinimumWageSection } from "@/components/state/MinimumWageSection";

export default function StatePage() {
  const { t, locale } = useI18n();
  const meta = useMeta();
  const { params, base, target, set } = useYearParams(meta.data?.years);
  const uf = (params.get("uf") ?? "SP").toUpperCase();
  const comparison = useStateComparison(uf, base, target);
  const series = useStateSeries(uf, base);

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

  const states = meta.data.states;
  const current = states.find((s) => s.uf === uf) ?? states[0];
  const yearOptions = meta.data.years.map((y) => ({ value: String(y), label: String(y) }));
  const stateOptions = states.map((s) => ({
    value: s.uf,
    label: s.uf === "BR" ? s.name : `${s.name} (${s.uf})`,
  }));

  return (
    <div className="space-y-6">
      <div>
        <PageTitle>{t("state.title", { name: current.name })}</PageTitle>
        <Text>{t("state.intro")}</Text>
      </div>

      <div className="flex flex-wrap gap-4 items-end">
        <Select label={t("controls.state")} value={current.uf} onChange={(v) => set("uf", v)} options={stateOptions} />
        <Select label={t("controls.baseYear")} value={String(base)} onChange={(v) => set("base", v)} options={yearOptions} />
        <Select label={t("controls.targetYear")} value={String(target)} onChange={(v) => set("target", v)} options={yearOptions} />
      </div>

      {comparison.isLoading && <LoadingState message={t("common.loading")} />}
      {comparison.isError && (
        <ErrorState
          title={t("common.error")}
          message={t("common.errorMsg")}
          retryLabel={t("common.retry")}
          onRetry={() => comparison.refetch()}
        />
      )}
      {comparison.data && (
        <>
          <p className="text-lg text-text-primary" data-testid="summary">
            {t("state.summary", {
              base,
              target,
              name: comparison.data.name,
              incomeBase: formatBRL(comparison.data.income_base, locale),
              incomeTarget: formatBRL(comparison.data.income_target, locale),
              incomeChange: formatPct(comparison.data.proteins[0].income_change_pct, locale),
            })}
          </p>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {comparison.data.proteins.map((item) => (
              <ProteinCard key={item.protein} item={item} />
            ))}
          </div>
        </>
      )}

      {series.data && <PPChart series={series.data} />}
      {comparison.data && <Calculator key={`${uf}-${base}-${target}`} data={comparison.data} />}
      {comparison.data && <TodaySection uf={current.uf} />}
      {comparison.data && <DecilesSection uf={current.uf} base={base} target={target} />}
      {comparison.data && <MinimumWageSection uf={current.uf} base={base} target={target} />}
    </div>
  );
}
