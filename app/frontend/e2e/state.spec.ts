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

const pp = (v: number) => Object.fromEntries(P.map((p) => [p, v]));
const content = (g: number) => ({ grams_per_unit: g, unit: "kg", food: "x", estimated: false });
const today = {
  uf: "SP",
  name: "São Paulo",
  work_period: "202603",
  work: { earnings: 3000, weekly_hours: 40, hourly: 17.31 },
  minimum_wage: { month: "2026-12", value: 1600 },
  protein_content: { beef: content(208), pork: content(201), chicken: content(164), eggs: { ...content(74.4), estimated: true } },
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
    pp_change_pct: pp(-5),
  })),
};
const minimumWage = {
  uf: "SP",
  name: "São Paulo",
  base_year: 2012,
  latest: { month: "2026-12", value: 1600 },
  rows: [2012, 2025].map((year, i) => ({
    year,
    minimum_wage: i ? 1518 : 622,
    income: 1000,
    wage_pp_index: pp(100 + 30 * i),
    income_pp_index: pp(100 + 10 * i),
  })),
};
const countries = {
  status: "estimated",
  years: [2021],
  by_year: { "2021": [{ code: "BRA", name_pt: "Brasil", name_en: "Brazil", meat: 100, dairy_eggs: 100 }] },
};

const outline = {
  view_box: [0, 0, 1000, 980],
  states: { SP: { d: "M600,700L700,700L700,780L600,780Z", label: [650, 740] } },
};

async function mockApi(page: Page) {
  await page.route("**/api/v1/**", async (route) => {
    const url = route.request().url();
    if (url.includes("/api/v1/map")) {
      await route.fulfill({ json: outline });
      return;
    }
    const json = url.includes("/meta")
      ? meta
      : url.includes("/series")
        ? series
        : url.includes("/ranking")
          ? ranking
          : url.includes("/today")
            ? today
            : url.includes("/deciles")
              ? deciles
              : url.includes("/minimum-wage")
                ? minimumWage
                : url.includes("/countries")
                  ? countries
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

test("state page shows the new sections", async ({ page }) => {
  await mockApi(page);
  await page.goto("/?uf=SP");
  await page.getByLabel("Preço de Carne bovina em R$/kg").fill("40");
  await expect(page.getByTestId("minutes-beef")).toContainText("2 h");
  await expect(page.getByTestId("deciles-summary")).toBeVisible();
  await expect(page.getByTestId("wage-summary")).toBeVisible();
});

test("map links a state to its page", async ({ page }) => {
  await mockApi(page);
  await page.goto("/map");
  await expect(page.getByTestId("map")).toHaveAttribute("data-kind", "outline");
  await page.getByRole("link", { name: /São Paulo/ }).click();
  await expect(page.getByRole("heading", { name: "Poder de compra em São Paulo" })).toBeVisible();
});

test("countries page says it is an estimate", async ({ page }) => {
  await mockApi(page);
  await page.goto("/countries");
  await expect(page.getByTestId("countries-warning")).toContainText("estimativa");
});

test("theme follows the system and remembers the switch", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await mockApi(page);
  await page.goto("/map");
  const html = page.locator("html");
  await expect(html).toHaveClass(/dark/);
  await page.getByTestId("theme-toggle").click();
  await expect(html).not.toHaveClass(/dark/);
  await page.reload();
  await expect(html).not.toHaveClass(/dark/);
  await expect(page.getByTestId("theme-toggle")).toHaveText("Escuro");
});
