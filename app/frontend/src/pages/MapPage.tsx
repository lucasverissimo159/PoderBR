import { Link } from "react-router-dom";
import { useBrazilMap, useMeta, useRanking } from "@/api/states";
import { useI18n } from "@/i18n/useI18n";
import { PROTEINS, type Protein } from "@/lib/calc";
import { PageTitle, Text } from "@/components/ui/Typography";
import { Select } from "@/components/ui/Select";
import { LoadingState } from "@/components/ui/LoadingState";
import { ErrorState } from "@/components/ui/ErrorState";
import { useYearParams } from "@/components/state/YearControls";
import { OutlineMap, TileMap } from "@/components/map/StateMaps";

export default function MapPage() {
  const { t, locale } = useI18n();
  const meta = useMeta();
  const { params, base, target, set } = useYearParams(meta.data?.years);
  const raw = params.get("protein");
  const protein: Protein = PROTEINS.includes(raw as Protein) ? (raw as Protein) : "beef";
  const ranking = useRanking(protein, base, target);
  const outline = useBrazilMap();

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
  const rose = rows.filter((r) => r.pp_change_pct > 0).length;
  const mapProps = { rows, base, target, locale, ariaLabel: t("map.aria") };

  return (
    <div className="space-y-6">
      <div>
        <PageTitle>{t("map.title")}</PageTitle>
        <Text>{t("map.intro")}</Text>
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

      {(ranking.isLoading || outline.isLoading) && <LoadingState message={t("common.loading")} />}
      {ranking.isError && (
        <ErrorState
          title={t("common.error")}
          message={t("common.errorMsg")}
          retryLabel={t("common.retry")}
          onRetry={() => ranking.refetch()}
        />
      )}
      {rows.length > 0 && !outline.isLoading && (
        <>
          <p className="text-lg text-text-primary" data-testid="map-summary">
            {t("map.summary", {
              rose,
              fell: rows.length - rose,
              protein: t(`protein.${protein}`).toLowerCase(),
              base,
              target,
            })}
          </p>
          <div className="rounded-lg border border-border bg-surface p-4 shadow-sm">
            {outline.data ? <OutlineMap map={outline.data} {...mapProps} /> : <TileMap {...mapProps} />}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-4 text-xs text-text-secondary">
              <span className="inline-flex items-center gap-1">
                <span className="inline-block w-4 h-4 rounded bg-red-600" aria-hidden="true" />
                {t("map.legendFell")}
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="inline-block w-4 h-4 rounded bg-emerald-600" aria-hidden="true" />
                {t("map.legendRose")}
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="inline-block w-4 h-4 rounded border-2 border-dashed border-amber-700 dark:border-amber-400" aria-hidden="true" />
                {t("map.legendEstimated")}
              </span>
            </div>
          </div>
          <p className="text-xs text-text-secondary">
            {outline.data ? t("map.noteOutline") : t("map.note")}{" "}
            <Link
              to={`/compare?protein=${protein}&base=${base}&target=${target}`}
              className="text-primary hover:underline"
            >
              {t("map.list")}
            </Link>
          </p>
        </>
      )}
    </div>
  );
}
