import { useContext } from "react";
import { PALETTES, ThemeContext, type ThemeState } from "./theme";

const FALLBACK: ThemeState = {
  theme: "light",
  setTheme: () => {},
  toggleTheme: () => {},
  palette: PALETTES.light,
};

/** Current theme; outside a provider (e.g. isolated tests) it is light. */
export function useTheme(): ThemeState {
  return useContext(ThemeContext) ?? FALLBACK;
}
