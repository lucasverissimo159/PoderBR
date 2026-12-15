import { Info } from "lucide-react";

export function EstimatedBadge({ label, tip }: { label: string; tip: string }) {
  return (
    <span
      title={tip}
      className="inline-flex items-center gap-1 rounded-full bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 text-xs font-medium text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-800"
    >
      <Info className="w-3 h-3" aria-hidden="true" />
      {label}
      <span className="sr-only">: {tip}</span>
    </span>
  );
}
