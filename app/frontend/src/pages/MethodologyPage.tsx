import { useMeta } from "@/api/states";
import { useI18n } from "@/i18n/useI18n";
import { PageTitle, SectionTitle, Text } from "@/components/ui/Typography";
import { LoadingState } from "@/components/ui/LoadingState";
import { ErrorState } from "@/components/ui/ErrorState";

// Year each IPCA area enters the series (areas added in 2014 and 2018).
const AREA_START: Record<string, number> = {
  "3201": 2014,
  "5002704": 2014,
  "1200401": 2018,
  "2111300": 2018,
  "2800308": 2018,
};

export default function MethodologyPage() {
  const { t } = useI18n();
  const meta = useMeta();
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
  const m = meta.data;
  const regionName = (r: string | null) => (r ? t(`region.${r as "N"}`) : "");

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <PageTitle>{t("method.title")}</PageTitle>
        <p className="text-sm text-text-secondary">
          {t("method.version", { version: m.methodology_version })}
        </p>
      </div>
      <section>
        <SectionTitle>{t("method.whatTitle")}</SectionTitle>
        <Text>{t("method.what")}</Text>
      </section>
      <section>
        <SectionTitle>{t("method.formulaTitle")}</SectionTitle>
        <ul className="list-disc pl-6 space-y-1 text-text-secondary">
          <li>{t("method.f1")}</li>
          <li>{t("method.f2")}</li>
          <li>{t("method.f3")}</li>
          <li>{t("method.f4")}</li>
        </ul>
      </section>
      <section>
        <SectionTitle>{t("method.newTitle")}</SectionTitle>
        <ul className="list-disc pl-6 space-y-1 text-text-secondary">
          <li>{t("method.newMinutes")}</li>
          <li>{t("method.newDeciles")}</li>
          <li>{t("method.newWage")}</li>
          <li>{t("method.newProtein")}</li>
          <li>{t("method.newPrices")}</li>
          <li>{t("method.newCountries")}</li>
        </ul>
      </section>
      <section>
        <SectionTitle>{t("method.incomeTitle")}</SectionTitle>
        <Text>
          {t("method.income", {
            first: m.years[0],
            last: m.years[m.years.length - 1],
          })}
        </Text>
      </section>
      <section>
        <SectionTitle>{t("method.pricesTitle")}</SectionTitle>
        <Text>{t("method.prices")}</Text>
      </section>
      <section>
        <SectionTitle>{t("method.coverageTitle")}</SectionTitle>
        <Text>{t("method.coverage")}</Text>
        <div className="overflow-x-auto rounded-lg border border-border bg-surface">
          <table className="min-w-full text-sm" data-testid="coverage">
            <thead>
              <tr className="text-left text-text-secondary border-b border-border">
                <th className="py-2 px-3">{t("method.colUf")}</th>
                <th className="py-2 px-3">{t("method.colArea")}</th>
              </tr>
            </thead>
            <tbody>
              {m.states
                .filter((s) => s.uf !== "BR")
                .map((s) => (
                  <tr key={s.uf} className="border-b border-border/60">
                    <td className="py-1.5 px-3">
                      {s.name} ({s.uf})
                    </td>
                    <td className="py-1.5 px-3">
                      {s.ipca_area ? (
                        <>
                          IPCA {s.ipca_area.name}
                          {AREA_START[s.ipca_area.code] && (
                            <span className="text-text-secondary">
                              {" "}
                              ({t("method.since", { year: AREA_START[s.ipca_area.code] })})
                            </span>
                          )}
                        </>
                      ) : (
                        <span className="text-amber-800 dark:text-amber-200">
                          {t("method.regional", { region: regionName(s.region) })}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </section>
      <section>
        <SectionTitle>{t("method.limitsTitle")}</SectionTitle>
        <ul className="list-disc pl-6 space-y-1 text-text-secondary">
          <li>{t("method.limit1")}</li>
          <li>{t("method.limit2")}</li>
          <li>{t("method.limit3")}</li>
          <li>{t("method.limit4")}</li>
        </ul>
      </section>
      <section>
        <SectionTitle>{t("method.sourcesTitle")}</SectionTitle>
        <ul className="space-y-3">
          {m.sources.map((s) => (
            <li key={s.id} className="text-sm text-text-secondary">
              <a href={s.url} className="font-medium text-primary hover:underline" target="_blank" rel="noreferrer">
                {s.provider} — {s.dataset}
              </a>
              <br />
              {s.variable}. {s.geography}, {s.period}. ({s.retrieved_at})
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
