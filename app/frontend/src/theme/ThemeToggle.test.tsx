import { fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@/i18n/I18nProvider";
import { MainLayout } from "@/components/layout/MainLayout";
import { ThemeProvider } from "./ThemeProvider";
import { THEME_STORAGE_KEY } from "./theme";

function mockSystem(dark: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn().mockImplementation((query: string) => ({
      matches: dark && query.includes("dark"),
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    })),
  );
}

function renderLayout() {
  const router = createMemoryRouter([
    { path: "/", element: <MainLayout />, children: [{ index: true, element: <p>conteúdo</p> }] },
  ]);
  return render(
    <ThemeProvider>
      <I18nProvider lang="pt">
        <RouterProvider router={router} />
      </I18nProvider>
    </ThemeProvider>,
  );
}

describe("theme toggle", () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove("dark");
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("starts from the system theme", () => {
    mockSystem(true);
    renderLayout();
    expect(document.documentElement).toHaveClass("dark");
    expect(screen.getByTestId("theme-toggle")).toHaveAccessibleName("Mudar para o tema claro");
  });

  it("switches and remembers the choice", () => {
    mockSystem(false);
    renderLayout();
    const button = screen.getByTestId("theme-toggle");
    expect(document.documentElement).not.toHaveClass("dark");
    expect(button).toHaveTextContent("Escuro");

    fireEvent.click(button);
    expect(document.documentElement).toHaveClass("dark");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
    expect(button).toHaveTextContent("Claro");

    fireEvent.click(button);
    expect(document.documentElement).not.toHaveClass("dark");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
  });

  it("a saved choice wins over the system theme", () => {
    mockSystem(true);
    localStorage.setItem(THEME_STORAGE_KEY, "light");
    renderLayout();
    expect(document.documentElement).not.toHaveClass("dark");
  });
});
