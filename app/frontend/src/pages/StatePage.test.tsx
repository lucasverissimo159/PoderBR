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

function mockFetch() {
  global.fetch = vi.fn((url: string) => {
    const body = url.includes("/meta")
      ? meta
      : url.includes("/series")
        ? series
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
});
