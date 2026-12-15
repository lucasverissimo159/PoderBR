import { Link } from "react-router-dom";
import { useMeta, useRanking } from "@/api/states";
import { useI18n } from "@/i18n/useI18n";
import { PROTEINS, type Protein, formatPct } from "@/lib/calc";
import { PageTitle, Text } from "@/components/ui/Typography";
import { Select } from "@/components/ui/Select";
import { LoadingState } from "@/components/ui/LoadingState";
import { ErrorState } from "@/components/ui/ErrorState";
import { useYearParams } from "@/components/state/YearControls";
import { TILES, tileColor, tileTextColor } from "@/components/map/tiles";

const SIZE = 64;
const GAP = 6;
const COLS = Math.max(...Object.values(TILES).map(([c]) => c)) + 1;
const ROWS = Math.max(...Object.values(TILES).map(([, r]) => r)) + 1;

export default function MapPage() {
  const { t, locale } = useI18n();
  const meta = useMeta();
  const { params, base, target, set } = useYearParams(meta.data?.years);
  const raw = params.get("protein");
  const protein: Protein = PROTEINS.includes(raw as Protein) ? (raw as Protein) : "beef";
  const ranking = useRanking(protein, base, target);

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
  const byUf = Object.fromEntries(rows.map((r) => [r.uf, r]));
  const maxAbs = Math.max(1, ...rows.map((r) => Math.abs(r.pp_change_pct)));
  const rose = rows.filter((r) => r.pp_change_pct > 0).length;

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
            <svg
              viewBox={`0 0 ${COLS * (SIZE + GAP)} ${ROWS * (SIZE + GAP)}`}
              className="mx-auto block w-full max-w-xl"
              role="group"
              aria-label={t("map.aria")}
              data-testid="map"
            >
              {Object.entries(TILES).map(([uf, [c, r]]) => {
                const row = byUf[uf];
                if (!row) return null;
                const x = c * (SIZE + GAP);
                const y = r * (SIZE + GAP);
                const value = row.pp_change_pct;
                const estimated = row.price_basis.status === "estimated";
                const label = `${row.name}: ${formatPct(value, locale)}`;
                const fg = tileTextColor(value, maxAbs);
                return (
                  <Link key={uf} to={`/?uf=${uf}&base=${base}&target=${target}`} aria-label={label}>
                    <title>{label}</title>
                    <rect
                      x={x}
                      y={y}
                      width={SIZE}
                      height={SIZE}
                      rx={8}
                      fill={tileColor(value, maxAbs)}
                      stroke={estimated ? "#b45309" : "#cbd5e1"}
                      strokeDasharray={estimated ? "4 3" : undefined}
                      strokeWidth={1.5}
                    />
                    <text x={x + SIZE / 2} y={y + 27} textAnchor="middle" fontSize="15" fontWeight="700" fill={fg}>
                      {uf}
                    </text>
                    <text x={x + SIZE / 2} y={y + 46} textAnchor="middle" fontSize="11" fill={fg}>
                      {formatPct(value, locale)}
                    </text>
                  </Link>
                );
              })}
            </svg>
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
                <span className="inline-block w-4 h-4 rounded border-2 border-dashed border-amber-700" aria-hidden="true" />
                {t("map.legendEstimated")}
              </span>
            </div>
          </div>
          <p className="text-xs text-text-secondary">{t("map.note")}</p>
        </>
      )}
    </div>
  );
}
