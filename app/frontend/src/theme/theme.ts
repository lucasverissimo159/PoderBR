import { createContext } from "react";
import type { Protein } from "@/lib/calc";

export type Theme = "light" | "dark";

export const THEME_STORAGE_KEY = "poderbr.theme";

/** Saved choice first; otherwise follow the operating system. */
export function initialTheme(): Theme {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    // storage unavailable
  }
  if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  return "light";
}

export interface ChartPalette {
  grid: string;
  tick: string;
  reference: string;
  incomeLine: string;
  positive: string;
  negative: string;
  proteins: Record<Protein, string>;
  tooltip: { backgroundColor: string; borderColor: string; color: string };
  mapOutline: string;
  mapTileStroke: string;
  estimatedStroke: string;
}

export const PALETTES: Record<Theme, ChartPalette> = {
  light: {
    grid: "#e2e8f0",
    tick: "#475569",
    reference: "#94a3b8",
    incomeLine: "#64748b",
    positive: "#10b981",
    negative: "#ef4444",
    proteins: { beef: "#b91c1c", pork: "#db2777", chicken: "#d97706", eggs: "#4d7c0f" },
    tooltip: { backgroundColor: "#ffffff", borderColor: "#e2e8f0", color: "#0f172a" },
    mapOutline: "#ffffff",
    mapTileStroke: "#cbd5e1",
    estimatedStroke: "#b45309",
  },
  dark: {
    grid: "#334155",
    tick: "#cbd5e1",
    reference: "#64748b",
    incomeLine: "#94a3b8",
    positive: "#34d399",
    negative: "#f87171",
    proteins: { beef: "#f87171", pork: "#f472b6", chicken: "#fbbf24", eggs: "#a3e635" },
    tooltip: { backgroundColor: "#1e293b", borderColor: "#475569", color: "#f1f5f9" },
    mapOutline: "#0f172a",
    mapTileStroke: "#475569",
    estimatedStroke: "#fbbf24",
  },
};

export interface ThemeState {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
  palette: ChartPalette;
}

export const ThemeContext = createContext<ThemeState | null>(null);
