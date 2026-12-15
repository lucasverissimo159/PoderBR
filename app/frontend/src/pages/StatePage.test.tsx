import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { I18nProvider } from "@/i18n/I18nProvider";
import { routes } from "@/App";

const meta = {
  methodology_version: "1.0.0",
  years: [2012, 2025],
  proteins: ["beef", "pork", "chicken", "eggs"],
  price_base: "dez/2011 = 100",
  sources: [],
  ipca_areas: {},
  states: [
    { uf: "BR", name: "Brasil", region: null, ipca_area: { code: "1", name: "Brasil" } },
    { uf: "SP", name: "São Paulo", region: "SE", ipca_area: { code: "3501", name: "São Paulo" } },
  ],
};

const proteins = ["beef", "pork", "chicken", "eggs"].map((p, i) => ({
  protein: p,
  income_change_pct: 50,
  price_change_pct: 20,
  pp_change_pct: i === 0 ? -10 : 25,
  pp_ratio: i === 0 ? 0.9 : 1.25,
  base_equivalent_factor: i === 0 ? 1.111 : 0.8,
  price_basis: { methods: ["capital_area"], status: "normalized" },
}));

const comparison = {
  uf: "SP",
  name: "São Paulo",
  base_year: 2012,
  target_year: 2025,
  income_base: 1000,
  income_target: 1500,
  proteins,
};

const series = {
  uf: "SP",
  name: "São Paulo",
  region: "SE",
  ipca_area: null,
  base_year: 2012,
  rows: [2012, 2025].map((y) => ({
    year: y,
    income: 1000,
    income_index: 100,
    proteins: Object.fromEntries(
      ["beef", "pork", "chicken", "eggs"].map((p) => [
        p,
        { price_index: 100, pp_index: 100, variation_pct: 0, method: "capital_area", areas: [] },
      ]),
    ),
  })),
};

const pp = (v: number) => ({ beef: v, pork: v, chicken: v, eggs: v });

const today = {
  uf: "SP",
  name: "São Paulo",
  work_period: "202603",
  // 3000 / (40 × 52/12) = R$ 17,31 per hour
  work: { earnings: 3000, weekly_hours: 40, hourly: 3000 / (40 * (52 / 12)) },
  minimum_wage: { month: "2026-12", value: 1600 },
  protein_content: {
    beef: { grams_per_unit: 200, unit: "kg", food: "beef", estimated: false },
    pork: { grams_per_unit: 200, unit: "kg", food: "pork", estimated: false },
    chicken: { grams_per_unit: 160, unit: "kg", food: "chicken", estimated: false },
    eggs: { grams_per_unit: 75, unit: "dozen", food: "eggs", estimated: true },
  },
};

const deciles = {
  uf: "SP",
  name: "São Paulo",
  base_year: 2012,
  target_year: 2025,
  price_change_pct: pp(20),
  deciles: Array.from({ length: 10 }, (_, i) => ({
    decile: i + 1,
    income_base: 100 * (i + 1),
    income_target: 110 * (i + 1),
    income_change_pct: 10,
    pp_change_pct: pp(i === 0 ? -20 : -5),
  })),
};

const minimumWage = {
  uf: "SP",
  name: "São Paulo",
  base_year: 2012,
  latest: { month: "2026-12", value: 1600 },
  rows: [
    { year: 2012, minimum_wage: 622, income: 1000, wage_pp_index: pp(100), income_pp_index: pp(100) },
    { year: 2025, minimum_wage: 1518, income: 1500, wage_pp_index: pp(130), income_pp_index: pp(110) },
  ],
};

function mockFetch() {
  global.fetch = vi.fn((url: string) => {
    const body = url.includes("/meta")
      ? meta
      : url.includes("/series")
        ? series
        : url.includes("/today")
          ? today
          : url.includes("/deciles")
            ? deciles
            : url.includes("/minimum-wage")
              ? minimumWage
              : comparison;
    return Promise.resolve({ ok: true, json: () => Promise.resolve(body) } as Response);
  }) as unknown as typeof fetch;
}

function renderApp() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(routes, { initialEntries: ["/?uf=SP"] });
  return render(
    <QueryClientProvider client={client}>
      <I18nProvider lang="pt">
        <RouterProvider router={router} />
      </I18nProvider>
    </QueryClientProvider>,
  );
}

describe("StatePage", () => {
  beforeEach(() => {
    localStorage.clear();
    mockFetch();
  });

  it("shows the four proteins and the 'buy the same' calculator in Portuguese", async () => {
    renderApp();
    expect(await screen.findByText("Poder de compra em São Paulo")).toBeInTheDocument();
    expect(await screen.findByTestId("card-beef")).toHaveTextContent("compra 10,0% a menos");
    expect(screen.getByTestId("card-eggs")).toHaveTextContent("compra 25,0% a mais");
    // 5 kg beef today, pp ratio 0.9 -> 5.6 kg in 2012
    expect(screen.getByTestId("equiv-beef")).toHaveTextContent("Em 2012: 5,6 kg");
  });

  it("switches to English", async () => {
    renderApp();
    await screen.findByText("Poder de compra em São Paulo");
    fireEvent.click(screen.getByRole("button", { name: /inglês/i }));
    await waitFor(() =>
      expect(screen.getByText("Purchasing power in São Paulo")).toBeInTheDocument(),
    );
    expect(screen.getByTestId("card-beef")).toHaveTextContent("buys 10.0% less");
    expect(document.documentElement.lang).toBe("en");
  });

  it("uses the typed price for minutes of work, minimum wage and protein", async () => {
    renderApp();
    expect(await screen.findByTestId("today")).toHaveTextContent("3º trimestre de 2026");
    fireEvent.change(screen.getByLabelText("Preço de Carne bovina em R$/kg"), {
      target: { value: "40" },
    });
    fireEvent.change(screen.getByLabelText("Preço de Frango em R$/kg"), {
      target: { value: "16" },
    });
    // 40 / 17,31 × 60 = 138,7 min -> 2 h 19 min; 1600 / 40 = 40 kg; 40 / 200 g × 100 = R$ 20,00
    expect(screen.getByTestId("minutes-beef")).toHaveTextContent("2 h 19 min");
    expect(screen.getByTestId("wage-beef")).toHaveTextContent("40 kg");
    expect(screen.getByTestId("protein-beef")).toHaveTextContent("R$ 20,00");
    // chicken: 16 / 160 × 100 = R$ 10,00 per 100 g protein -> cheapest
    expect(screen.getByTestId("protein-chicken")).toHaveTextContent("R$ 10,00");
    expect(screen.getByText("mais barata").closest("tr")).toHaveTextContent("Frango");
    expect(localStorage.getItem("poderbr.pricesToday")).toContain("40");
  });

  it("compares the poorest and the richest tenth", async () => {
    renderApp();
    expect(await screen.findByTestId("deciles-summary")).toHaveTextContent("Os mais pobres perderam mais.");
    expect(await screen.findByTestId("wage-summary")).toHaveTextContent("+30,0%");
  });
});
