import { NavLink, Outlet, Link } from "react-router-dom";
import { Languages, Moon, Sun } from "lucide-react";
import { useI18n } from "@/i18n/useI18n";
import { useTheme } from "@/theme/useTheme";

const navClass = ({ isActive }: { isActive: boolean }) =>
  `font-medium focus-ring rounded-sm px-2 py-1 ${
    isActive ? "text-primary" : "text-text-secondary hover:text-primary"
  }`;

export function MainLayout() {
  const { t, lang, setLang } = useI18n();
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";
  const headerButton =
    "inline-flex items-center gap-1 rounded-md border border-border px-3 py-1.5 text-sm font-medium text-text-primary hover:bg-slate-50 dark:hover:bg-slate-800 focus-ring";
  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-surface border-b border-border shadow-sm sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap justify-between items-center gap-2 py-3">
            <Link to="/" className="focus-ring rounded-sm">
              <span className="text-xl font-bold text-primary">PoderBR</span>
              <span className="hidden md:inline text-sm text-text-secondary ml-3">{t("app.tagline")}</span>
            </Link>
            <div className="flex items-center gap-2">
              <nav aria-label="Main" className="flex flex-wrap gap-1 sm:gap-3">
                <NavLink to="/" end className={navClass}>
                  {t("nav.state")}
                </NavLink>
                <NavLink to="/compare" className={navClass}>
                  {t("nav.compare")}
                </NavLink>
                <NavLink to="/map" className={navClass}>
                  {t("nav.map")}
                </NavLink>
                <NavLink to="/countries" className={navClass}>
                  {t("nav.countries")}
                </NavLink>
                <NavLink to="/methodology" className={navClass}>
                  {t("nav.methodology")}
                </NavLink>
              </nav>
              <button
                type="button"
                onClick={() => setLang(lang === "pt" ? "en" : "pt")}
                aria-label={t("lang.switchAria")}
                className={`ml-2 ${headerButton}`}
              >
                <Languages className="w-4 h-4" aria-hidden="true" />
                {t("lang.switch")}
              </button>
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={t(isDark ? "theme.toLightAria" : "theme.toDarkAria")}
                aria-pressed={isDark}
                data-testid="theme-toggle"
                className={headerButton}
              >
                {isDark ? (
                  <Sun className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Moon className="w-4 h-4" aria-hidden="true" />
                )}
                {t(isDark ? "theme.light" : "theme.dark")}
              </button>
            </div>
          </div>
        </div>
      </header>

      <main id="main-content" className="flex-grow w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Outlet />
      </main>

      <footer className="bg-surface border-t border-border mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <p className="text-sm text-text-secondary text-center">
            {t("footer.text")}{" "}
            <Link to="/methodology" className="text-primary hover:underline">
              {t("nav.methodology")}
            </Link>
          </p>
        </div>
      </footer>
    </div>
  );
}
