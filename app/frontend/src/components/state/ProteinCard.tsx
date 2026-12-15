import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import type { ProteinComparison } from "@/api/states";
import { useI18n } from "@/i18n/useI18n";
import { formatPct } from "@/lib/calc";
import { EstimatedBadge } from "@/components/ui/Badge";
import { useTheme } from "@/theme/useTheme";

export function ProteinCard({ item }: { item: ProteinComparison }) {
  const { t, locale } = useI18n();
  const { palette } = useTheme();
  const change = item.pp_change_pct;
  const abs = formatPct(Math.abs(change), locale, false);
  const up = change > 0.05;
  const down = change < -0.05;
  const Icon = up ? ArrowUpRight : down ? ArrowDownRight : Minus;
  const tone = up ? "text-emerald-700 dark:text-emerald-400" : down ? "text-red-700 dark:text-red-400" : "text-text-secondary";
  const phrase = up
    ? t("card.more", { value: abs })
    : down
      ? t("card.less", { value: abs })
      : t("card.same");

  return (
    <article
      className="rounded-lg border border-border bg-surface p-5 shadow-sm flex flex-col gap-2"
      style={{ borderTopColor: palette.proteins[item.protein], borderTopWidth: 4 }}
      data-testid={`card-${item.protein}`}
    >
      <h3 className="text-base font-semibold text-text-primary">{t(`protein.${item.protein}`)}</h3>
      <p className={`flex items-center gap-1 text-3xl font-bold ${tone}`}>
        <Icon className="w-7 h-7" aria-hidden="true" />
        {formatPct(change, locale)}
      </p>
      <p className={`text-sm font-medium ${tone}`}>{phrase}</p>
      <p className="text-sm text-text-secondary">
        {t("card.detail", {
          income: formatPct(item.income_change_pct, locale),
          price: formatPct(item.price_change_pct, locale),
        })}
      </p>
      {item.price_basis.status === "estimated" && (
        <div>
          <EstimatedBadge label={t("badge.estimated")} tip={t("badge.estimatedTip")} />
        </div>
      )}
    </article>
  );
}
