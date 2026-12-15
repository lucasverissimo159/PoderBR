import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { PALETTES, THEME_STORAGE_KEY, ThemeContext, initialTheme, type Theme, type ThemeState } from "./theme";

export function ThemeProvider({ children, theme: forced }: { children: ReactNode; theme?: Theme }) {
  const [theme, setThemeState] = useState<Theme>(forced ?? initialTheme);

  const setTheme = useCallback((next: Theme) => {
    setThemeState(next);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", theme === "dark");
    root.style.colorScheme = theme;
  }, [theme]);

  const value = useMemo<ThemeState>(
    () => ({
      theme,
      setTheme,
      toggleTheme: () => setTheme(theme === "dark" ? "light" : "dark"),
      palette: PALETTES[theme],
    }),
    [theme, setTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
