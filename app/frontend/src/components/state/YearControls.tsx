import { useSearchParams } from "react-router-dom";

export const DEFAULT_BASE = 2012;
export const DEFAULT_TARGET = 2025;

export function useYearParams(years: number[] | undefined) {
  const [params, setParams] = useSearchParams();
  const first = years?.[0] ?? DEFAULT_BASE;
  const last = years?.[years.length - 1] ?? DEFAULT_TARGET;
  const clamp = (raw: string | null, fallback: number) => {
    const n = Number(raw);
    return years?.includes(n) ? n : fallback;
  };
  const base = clamp(params.get("base"), first);
  const target = clamp(params.get("target"), last);

  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    next.set(key, value);
    setParams(next, { replace: true });
  };
  return { params, base, target, set };
}
