import { useEffect, useState } from "react";
import { PROTEINS, type Protein } from "./calc";

const KEY = "poderbr.pricesToday";

function load(): Record<Protein, string> {
  const empty = Object.fromEntries(PROTEINS.map((p) => [p, ""])) as Record<Protein, string>;
  try {
    const saved = JSON.parse(window.localStorage.getItem(KEY) ?? "{}");
    for (const p of PROTEINS) if (typeof saved[p] === "string") empty[p] = saved[p];
  } catch {
    // ignore unreadable storage
  }
  return empty;
}

/** Prices the visitor pays today, kept only in this browser. */
export function usePricesToday() {
  const [prices, setPrices] = useState<Record<Protein, string>>(load);
  useEffect(() => {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(prices));
    } catch {
      // storage may be blocked; the inputs still work for this visit
    }
  }, [prices]);
  return [prices, setPrices] as const;
}

export function parsePrice(text: string): number {
  const n = Number(text.replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : 0;
}
