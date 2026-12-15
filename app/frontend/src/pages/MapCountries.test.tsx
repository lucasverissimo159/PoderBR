import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { I18nProvider } from "@/i18n/I18nProvider";
import { routes } from "@/App";

const meta = {
  methodology_version: "1.1.0",
  years: [2012, 2025],
  proteins: ["beef", "pork", "chicken", "eggs"],
  price_base: "dez/2011 = 100",
  sources: [],
  ipca_areas: {},
  states: [],
};

const ranking = {
  states: [
    {
      uf: "SP",
      name: "São Paulo",
      region: "SE",
      income_change_pct: 10,
      price_change_pct: 30,
      pp_change_pct: -15.4,
      price_basis: { methods: ["capital_area"], status: "normalized" },
    },
    {
      uf: "RR",
      name: "Roraima",
      region: "N",
      income_change_pct: 40,
      price_change_pct: 20,
      pp_change_pct: 16.7,
      price_basis: { methods: ["regional_average"], status: "estimated" },
    },
  ],
};

const countries = {
  status: "estimated",
  years: [2017, 2021],
  by_year: {
    "2017": [{ code: "BRA", name_pt: "Brasil", name_en: "Brazil", meat: 100, dairy_eggs: 100 }],
    "2021": [
      { code: "BRA", name_pt: "Brasil", name_en: "Brazil", meat: 100, dairy_eggs: 100 },
      { code: "ARG", name_pt: "Argentina", name_en: "Argentina", meat: 153.3, dairy_eggs: 120 },
    ],
  },
};

const outline = {
  view_box: [0, 0, 1000, 980],
  states: {
    SP: { d: "M600,700L700,700L700,780L600,780Z", label: [650, 740] },
    RR: { d: "M200,20L260,20L260,90L200,90Z", label: [230, 55] },
  },
};

function renderAt(path: string, mapOk = true) {
  global.fetch = vi.fn((url: string) => {
    if (url.includes("/api/v1/map")) {
      return Promise.resolve(
        mapOk
          ? ({ ok: true, json: () => Promise.resolve(outline) } as Response)
          : ({ ok: false, status: 404, json: () => Promise.resolve({ detail: "Map not found" }) } as Response),
      );
    }
    const body = url.includes("/meta") ? meta : url.includes("/countries") ? countries : ranking;
    return Promise.resolve({ ok: true, json: () => Promise.resolve(body) } as Response);
  }) as unknown as typeof fetch;
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  return render(
    <QueryClientProvider client={client}>
      <I18nProvider lang="pt">
        <RouterProvider router={router} />
      </I18nProvider>
    </QueryClientProvider>,
  );
}

describe("MapPage", () => {
  it("draws the real outline, colors each state and links it to its page", async () => {
    renderAt("/map");
    expect(await screen.findByTestId("map")).toHaveAttribute("data-kind", "outline");
    expect(screen.getByTestId("map-summary")).toHaveTextContent("subiu em 1 estados e caiu em 1");
    const sp = screen.getByRole("link", { name: "São Paulo: -15,4%" });
    expect(sp).toHaveAttribute("href", "/?uf=SP&base=2012&target=2025");
    const fill = sp.querySelector("path")?.getAttribute("fill");
    expect(fill?.startsWith("#")).toBe(true);
    // Roraima's prices are a regional estimate: dashed outline on top
    expect(document.querySelectorAll('path[stroke-dasharray="5 4"]')).toHaveLength(1);
  });

  it("falls back to squares when the outline can't be loaded", async () => {
    renderAt("/map", false);
    expect(await screen.findByTestId("map")).toHaveAttribute("data-kind", "tiles");
    const sp = screen.getByRole("link", { name: "São Paulo: -15,4%" });
    expect(sp).toHaveAttribute("href", "/?uf=SP&base=2012&target=2025");
  });
});

describe("CountriesPage", () => {
  it("says it is an estimate and why, with Brazil at 100", async () => {
    renderAt("/countries");
    expect(await screen.findByTestId("countries-warning")).toHaveTextContent("Isto é uma estimativa");
    expect(screen.getByTestId("countries-warning")).toHaveTextContent("2017 e 2021");
    const table = screen.getByTestId("countries");
    expect(table).toHaveTextContent("Argentina153");
    expect(table).toHaveTextContent("Brasil100");
  });
});
