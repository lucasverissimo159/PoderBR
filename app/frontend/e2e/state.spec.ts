import { test, expect, type Page } from "@playwright/test";

// The site picks English for browsers set to English; these tests read the
// Portuguese text first, so run them with a Brazilian browser.
test.use({ locale: "pt-BR" });

const P = ["beef", "pork", "chicken", "eggs"];
const meta = {
  methodology_version: "1.0.0",
  years: [2012, 2025],
  proteins: P,
  price_base: "dez/2011 = 100",
  sources: [],
  ipca_areas: {},
  states: [
    { uf: "BR", name: "Brasil", region: null, ipca_area: { code: "1", name: "Brasil" } },
    { uf: "SP", name: "São Paulo", region: "SE", ipca_area: { code: "3501", name: "São Paulo" } },
  ],
};
const basis = { methods: ["capital_area"], status: "normalized" };
const comparison = {
  uf: "SP",
  name: "São Paulo",
  base_year: 2012,
  target_year: 2025,
  income_base: 1000,
  income_target: 1500,
  proteins: P.map((p) => ({
    protein: p,
    income_change_pct: 50,
    price_change_pct: 20,
    pp_change_pct: 25,
    pp_ratio: 1.25,
    base_equivalent_factor: 0.8,
    price_basis: basis,
  })),
};
const series = {
  uf: "SP",
  name: "São Paulo",
  region: "SE",
  ipca_area: null,
  base_year: 2012,
  rows: [2012, 2025].map((year) => ({
    year,
    income: 1000,
    income_index: 100,
    proteins: Object.fromEntries(
      P.map((p) => [p, { price_index: 100, pp_index: 100, variation_pct: 0, method: "capital_area", areas: [] }]),
    ),
  })),
};
const ranking = {
  states: [{ uf: "SP", name: "São Paulo", region: "SE", income_change_pct: 50, price_change_pct: 20, pp_change_pct: 25, price_basis: basis }],
};

async function mockApi(page: Page) {
  await page.route("**/api/v1/**", async (route) => {
    const url = route.request().url();
    const json = url.includes("/meta")
      ? meta
      : url.includes("/series")
        ? series
        : url.includes("/ranking")
          ? ranking
          : comparison;
    await route.fulfill({ json });
  });
}

test("state page loads and switches language", async ({ page }) => {
  await mockApi(page);
  await page.goto("/?uf=SP");
  await expect(page.getByRole("heading", { name: "Poder de compra em São Paulo" })).toBeVisible();
  await expect(page.getByTestId("card-beef")).toBeVisible();
  await page.getByRole("button", { name: /inglês/i }).click();
  await expect(page.getByRole("heading", { name: "Purchasing power in São Paulo" })).toBeVisible();
});

test("compare page shows the ranking", async ({ page }) => {
  await mockApi(page);
  await page.goto("/compare?protein=eggs");
  await expect(page.getByTestId("ranking")).toContainText("São Paulo");
});
