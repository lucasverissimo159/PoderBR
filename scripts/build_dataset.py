"""Build the versioned PoderBR state dataset from raw IBGE snapshots.

Input (committed snapshots, see data/raw/README.md):
  data/raw/pnadc/t7531_v10824_total.csv   PNAD Contínua anual, tabela 7531
  data/raw/ipca/t1419_v69_c*.csv          IPCA 2012-2019, variação acumulada no ano
  data/raw/ipca/t7060_v69_c*.csv          IPCA desde 2020, variação acumulada no ano
  data/raw/ipca/t1419_t7060_v66_frango_brasil.csv  pesos de janeiro (frango)

Output: app/data/poderbr_dataset.json (deterministic; rerun gives same bytes).

Run: python scripts/build_dataset.py
"""

from __future__ import annotations

import csv
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw"
OUT = ROOT / "app" / "data" / "poderbr_dataset.json"

METHODOLOGY_VERSION = "1.1.0"
FIRST_YEAR = 2012
# The last year is not fixed: it is the latest year with every input published
# (see available_years), so the automatic update adds new years by itself.
MANIFEST = RAW / "manifest.json"

# UF code, sigla, nome, grande região, área do IPCA (código SIDRA) ou None
STATES = [
    (11, "RO", "Rondônia", "N", None),
    (12, "AC", "Acre", "N", "1200401"),
    (13, "AM", "Amazonas", "N", None),
    (14, "RR", "Roraima", "N", None),
    (15, "PA", "Pará", "N", "1501"),
    (16, "AP", "Amapá", "N", None),
    (17, "TO", "Tocantins", "N", None),
    (21, "MA", "Maranhão", "NE", "2111300"),
    (22, "PI", "Piauí", "NE", None),
    (23, "CE", "Ceará", "NE", "2301"),
    (24, "RN", "Rio Grande do Norte", "NE", None),
    (25, "PB", "Paraíba", "NE", None),
    (26, "PE", "Pernambuco", "NE", "2601"),
    (27, "AL", "Alagoas", "NE", None),
    (28, "SE", "Sergipe", "NE", "2800308"),
    (29, "BA", "Bahia", "NE", "2901"),
    (31, "MG", "Minas Gerais", "SE", "3101"),
    (32, "ES", "Espírito Santo", "SE", "3201"),
    (33, "RJ", "Rio de Janeiro", "SE", "3301"),
    (35, "SP", "São Paulo", "SE", "3501"),
    (41, "PR", "Paraná", "S", "4101"),
    (42, "SC", "Santa Catarina", "S", None),
    (43, "RS", "Rio Grande do Sul", "S", "4301"),
    (50, "MS", "Mato Grosso do Sul", "CO", "5002704"),
    (51, "MT", "Mato Grosso", "CO", None),
    (52, "GO", "Goiás", "CO", "5208707"),
    (53, "DF", "Distrito Federal", "CO", "5300108"),
]

IPCA_AREAS = {
    "1501": ("Belém", "N"),
    "1200401": ("Rio Branco", "N"),
    "2301": ("Fortaleza", "NE"),
    "2601": ("Recife", "NE"),
    "2901": ("Salvador", "NE"),
    "2111300": ("São Luís", "NE"),
    "2800308": ("Aracaju", "NE"),
    "3101": ("Belo Horizonte", "SE"),
    "3201": ("Grande Vitória", "SE"),
    "3301": ("Rio de Janeiro", "SE"),
    "3501": ("São Paulo", "SE"),
    "4101": ("Curitiba", "S"),
    "4301": ("Porto Alegre", "S"),
    "5002704": ("Campo Grande", "CO"),
    "5208707": ("Goiânia", "CO"),
    "5300108": ("Brasília", "CO"),
}

# protein -> list of IPCA classification-315 categories (combined with weights)
PROTEINS = {
    "beef": {"categories": ["7283"], "label": "1107.Carnes"},
    "pork": {"categories": ["7287"], "label": "1107018.Carne de porco"},
    "chicken": {
        "categories": ["107617", "107618"],
        "label": "1110009.Frango inteiro + 1110010.Frango em pedaços",
    },
    "eggs": {"categories": ["7355"], "label": "1110044.Ovo de galinha"},
}


def _num(text: str) -> float | None:
    text = text.strip()
    if text in {"", "-", "...", "..", "X"}:
        return None
    return float(text)


def load_ipca_variations() -> dict[tuple[str, str, int], float | None]:
    """(category, area_code, year) -> variação acumulada no ano em dezembro (%)."""
    data: dict[tuple[str, str, int], float | None] = {}
    for path in sorted((RAW / "ipca").glob("t*_v69_c*.csv")):
        with path.open(encoding="utf-8") as fh:
            for row in csv.DictReader(fh):
                period = row["period"]
                if not period.endswith("12"):
                    raise ValueError(f"{path.name}: expected December, got {period}")
                key = (row["category"], row["area_code"], int(period[:4]))
                if key in data:
                    raise ValueError(f"duplicate observation {key} in {path.name}")
                data[key] = _num(row["value"])
    return data


def load_chicken_weights() -> dict[tuple[str, int], float]:
    weights: dict[tuple[str, int], float] = {}
    path = RAW / "ipca" / "t1419_t7060_v66_frango_brasil.csv"
    with path.open(encoding="utf-8") as fh:
        for row in csv.DictReader(fh):
            weights[(row["category"], int(row["period"][:4]))] = float(row["value"])
    return weights


def load_income() -> dict[tuple[str, int], float]:
    data: dict[tuple[str, int], float] = {}
    with (RAW / "pnadc" / "t7531_v10824_total.csv").open(encoding="utf-8") as fh:
        for row in csv.DictReader(fh):
            value = _num(row["value"])
            if value is not None:
                data[(row["area_code"], int(row["year"]))] = value
    return data


DECILES = {str(49246 + i): i + 1 for i in range(10)}  # tabela 7531, c1019
WEEKS_PER_MONTH = 52 / 12

# Proteína por kg (ou por dúzia, para ovos), da TACO 2ª ed. (NEPA/Unicamp, 2006),
# parte comestível crua. Ovos: dúzia de ovos "grandes" (48 a 57,99 g por
# unidade, Portaria MAPA/SDA 1.179/2024) pelo meio da faixa, 53 g, menos 10% de
# casca (estimativa nossa); 12 x 53 x 0,9 = 572,4 g comestíveis.
PROTEIN_CONTENT = {
    "beef": {
        "grams_per_unit": 208.0,
        "unit": "kg",
        "food": "Carne, bovina, acém, sem gordura, cru (TACO 282): 20,8 g/100 g",
        "estimated": False,
    },
    "pork": {
        "grams_per_unit": 201.0,
        "unit": "kg",
        "food": "Porco, pernil, cru (TACO 384): 20,1 g/100 g",
        "estimated": False,
    },
    "chicken": {
        "grams_per_unit": 164.0,
        "unit": "kg",
        "food": "Frango, inteiro, com pele, cru (TACO 352): 16,4 g/100 g; o peso "
        "dos ossos não é descontado",
        "estimated": False,
    },
    "eggs": {
        "grams_per_unit": round(12 * 53 * 0.9 * 13.0 / 100, 1),
        "unit": "dúzia",
        "food": "Ovo, de galinha, inteiro, cru (TACO 426): 13,0 g/100 g; dúzia de "
        "ovos grandes estimada em 572 g sem casca",
        "estimated": True,
    },
}

# ICP 2021 (Banco Mundial). Measures are PPP-based so countries can be compared
# in the same year; years are not compared with each other.
ICP_GROUPS = {"meat": "1101120", "dairy_eggs": "1101140"}
ICP_HOUSEHOLD = "9100000"
COUNTRY_NAMES = {
    "BRA": ("Brasil", "Brazil"),
    "ARG": ("Argentina", "Argentina"),
    "BOL": ("Bolívia", "Bolivia"),
    "CHL": ("Chile", "Chile"),
    "COL": ("Colômbia", "Colombia"),
    "MEX": ("México", "Mexico"),
    "PRY": ("Paraguai", "Paraguay"),
    "PER": ("Peru", "Peru"),
    "URY": ("Uruguai", "Uruguay"),
    "USA": ("Estados Unidos", "United States"),
    "PRT": ("Portugal", "Portugal"),
    "ESP": ("Espanha", "Spain"),
    "ZAF": ("África do Sul", "South Africa"),
    "IND": ("Índia", "India"),
    "CHN": ("China", "China"),
}


def load_deciles() -> dict[tuple[str, int, int], float]:
    """(area_code, year, decile 1..10) -> renda domiciliar per capita (R$)."""
    data: dict[tuple[str, int, int], float] = {}
    path = RAW / "pnadc" / "t7531_v10824_decis.csv"
    with path.open(encoding="utf-8") as fh:
        for row in csv.DictReader(fh):
            value = _num(row["value"])
            if value is not None:
                data[(row["area_code"], int(row["year"]), DECILES[row["category"]])] = (
                    value
                )
    return data


def load_quarterly(name: str) -> dict[tuple[str, str], float]:
    data: dict[tuple[str, str], float] = {}
    with (RAW / "pnadc" / name).open(encoding="utf-8") as fh:
        for row in csv.DictReader(fh):
            value = _num(row["value"])
            if value is not None:
                data[(row["area_code"], row["period"])] = value
    return data


def load_minimum_wage() -> dict[str, float]:
    with (RAW / "bcb" / "sgs1619_salario_minimo.csv").open(encoding="utf-8") as fh:
        return {row["month"]: float(row["value"]) for row in csv.DictReader(fh)}


def minimum_wage_block(wage: dict[str, float], years: list[int]) -> dict:
    """Annual average of the monthly minimum wage, and the latest month."""
    annual = {}
    for year in years:
        months = [wage.get(f"{year}-{m:02d}") for m in range(1, 13)]
        if any(v is None for v in months):
            raise ValueError(f"minimum wage missing for some month of {year}")
        annual[str(year)] = round(sum(months) / 12, 2)
    latest = max(wage)
    return {
        "annual_average": annual,
        "latest": {"month": latest, "value": wage[latest]},
    }


def work_block(earnings, hours, geos: list[str]) -> dict:
    """Latest quarter with earnings and hours for every geography.

    Table 5436 is real income at prices of the latest published quarter, so in
    that quarter it equals the nominal income; that is why only the latest
    quarter is used (to pair with today's prices).
    """
    periods = sorted({p for (_a, p) in earnings} & {p for (_a, p) in hours})
    for period in reversed(periods):
        if all((g, period) in earnings and (g, period) in hours for g in geos):
            break
    else:
        raise ValueError("no quarter with PNAD earnings and hours for every UF")
    out = {}
    for g in geos:
        e, h = earnings[(g, period)], hours[(g, period)]
        out[g] = {
            "earnings": e,
            "weekly_hours": h,
            "hourly": round(e / (h * WEEKS_PER_MONTH), 4),
        }
    return {"period": period, "by_area": out}


def load_icp() -> dict[tuple[str, str, str, int], float]:
    data = {}
    with (RAW / "worldbank" / "icp2021.csv").open(encoding="utf-8") as fh:
        for row in csv.DictReader(fh):
            key = (row["country"], row["series"], row["measure"], int(row["year"]))
            data[key] = float(row["value"])
    return data


def countries_block(icp) -> dict:
    """How much meat (and milk/cheese/eggs) average household spending buys.

    volume = household spending per person (PPP US$) x PPP(households) / PPP(group)
    i.e. spending per person in local currency divided by the group's PPP. The
    result is an index with Brazil = 100 in the same year.
    """
    years = sorted(
        {k[3] for k in icp if k[2] == "PPPGlob" and k[1] in ICP_GROUPS.values()}
    )
    out_years = {}
    for year in years:
        rows = []
        for code, (name_pt, name_en) in COUNTRY_NAMES.items():
            pcap = icp.get((code, ICP_HOUSEHOLD, "PCAP.PP", year))
            ppp_h = icp.get((code, ICP_HOUSEHOLD, "PPPGlob", year))
            if pcap is None or ppp_h is None:
                continue
            values = {}
            for group, series in ICP_GROUPS.items():
                ppp_g = icp.get((code, series, "PPPGlob", year))
                values[group] = pcap * ppp_h / ppp_g if ppp_g else None
            rows.append(
                {"code": code, "name_pt": name_pt, "name_en": name_en, **values}
            )
        brazil = next((r for r in rows if r["code"] == "BRA"), None)
        if brazil is None or any(brazil[g] is None for g in ICP_GROUPS):
            continue
        reference = {g: brazil[g] for g in ICP_GROUPS}
        for r in rows:
            for g in ICP_GROUPS:
                r[g] = None if r[g] is None else round(r[g] / reference[g] * 100, 1)
        rows.sort(key=lambda r: (r["meat"] is None, -(r["meat"] or 0)))
        out_years[str(year)] = rows
    if not out_years:
        raise ValueError("no ICP year with data for Brazil")
    return out_years


MESH = RAW / "ibge" / "malha_uf_minima.geojson"
MAP_WIDTH = 1000.0
MAP_PAD = 8.0
MAP_LAT0 = -15.0  # latitude where the projection keeps true proportions


def _ring_area_centroid(ring: list[tuple[float, float]]) -> tuple[float, float, float]:
    """Signed area and centroid of a closed ring (shoelace formula)."""
    a = cx = cy = 0.0
    for (x0, y0), (x1, y1) in zip(ring, ring[1:], strict=False):
        cross = x0 * y1 - x1 * y0
        a += cross
        cx += (x0 + x1) * cross
        cy += (y0 + y1) * cross
    a /= 2
    if a == 0:
        xs, ys = zip(*ring, strict=True)
        return 0.0, sum(xs) / len(xs), sum(ys) / len(ys)
    return a, cx / (6 * a), cy / (6 * a)


def map_block() -> dict | None:
    """SVG paths for the 27 UFs from the IBGE outline, or None if not downloaded.

    Equirectangular projection with x scaled by cos(15°S), which keeps Brazil's
    shapes close to what people expect, then fitted to a 1000-unit-wide box.
    """
    if not MESH.exists():
        return None
    data = json.loads(MESH.read_text(encoding="utf-8"))
    by_code = {str(code): uf for code, uf, *_ in STATES}
    k = math.cos(math.radians(MAP_LAT0))
    shapes = {}
    for feature in data["features"]:
        uf = by_code[feature["properties"]["codarea"]]
        shapes[uf] = [
            [[(lon * k, -lat) for lon, lat in ring] for ring in polygon]
            for polygon in feature["geometry"]["coordinates"]
        ]
    xs = [x for p in shapes.values() for poly in p for r in poly for x, _ in r]
    ys = [y for p in shapes.values() for poly in p for r in poly for _, y in r]
    scale = (MAP_WIDTH - 2 * MAP_PAD) / (max(xs) - min(xs))
    height = round((max(ys) - min(ys)) * scale + 2 * MAP_PAD, 1)

    def pt(x: float, y: float) -> tuple[float, float]:
        return (
            round((x - min(xs)) * scale + MAP_PAD, 1),
            round((y - min(ys)) * scale + MAP_PAD, 1),
        )

    states = {}
    for uf in sorted(shapes):
        parts = []
        best = (0.0, 0.0, 0.0)
        for polygon in shapes[uf]:
            for i, ring in enumerate(polygon):
                points = []
                for x, y in ring:
                    p = pt(x, y)
                    if not points or points[-1] != p:
                        points.append(p)
                if len(points) < 3:
                    continue
                parts.append("M" + "L".join(f"{x:g},{y:g}" for x, y in points) + "Z")
                if i == 0:
                    area, cx, cy = _ring_area_centroid(points)
                    if abs(area) >= abs(best[0]):
                        best = (area, cx, cy)
        states[uf] = {
            "d": "".join(parts),
            "label": [round(best[1], 1), round(best[2], 1)],
        }
    if sorted(states) != sorted(uf for _, uf, *_ in STATES):
        raise ValueError("the UF outline must cover the 27 UFs")
    return {"view_box": [0, 0, MAP_WIDTH, height], "states": states}


def protein_variation(
    protein: str,
    area: str,
    year: int,
    ipca: dict[tuple[str, str, int], float | None],
    weights: dict[tuple[str, int], float],
) -> float | None:
    """Annual variation (%) of one protein in one IPCA area, or None if missing."""
    cats = PROTEINS[protein]["categories"]
    values = [ipca.get((c, area, year)) for c in cats]
    if any(v is None for v in values):
        return None
    if len(cats) == 1:
        return values[0]
    w = [weights[(c, year)] for c in cats]
    return sum(wi * vi for wi, vi in zip(w, values, strict=True)) / sum(w)


def choose_variation(protein, own_area, region, year, ipca, weights):
    """Pick the price change applied to a state in one year.

    1. the state's own IPCA area (capital metro area);
    2. else the simple mean of IPCA areas of the same macro-region;
    3. else the Brazil-wide IPCA.
    Returns (variation_pct, method, [area codes used]).
    """
    if own_area:
        v = protein_variation(protein, own_area, year, ipca, weights)
        if v is not None:
            return v, "capital_area", [own_area]
    regional = []
    for code, (_name, reg) in IPCA_AREAS.items():
        if reg != region:
            continue
        v = protein_variation(protein, code, year, ipca, weights)
        if v is not None:
            regional.append((code, v))
    if regional:
        mean = sum(v for _c, v in regional) / len(regional)
        return mean, "regional_average", [c for c, _v in regional]
    v = protein_variation(protein, "1", year, ipca, weights)
    if v is None:
        raise ValueError(f"no national IPCA for {protein} {year}")
    return v, "national", ["1"]


def available_years(ipca, weights, income) -> list[int]:
    """Consecutive years from FIRST_YEAR that have every input the method needs.

    A year enters only when IBGE has published: December IPCA for Brazil in all
    five subitems, the January chicken weights and PNAD income for Brazil and
    all 27 UFs. IPCA for December comes out in January; annual PNAD income
    comes out mid-year, so a new year shows up once both exist.
    """
    geos = ["1"] + [str(code) for code, *_ in STATES]
    categories = {c for p in PROTEINS.values() for c in p["categories"]}
    years = []
    year = FIRST_YEAR
    while (
        all(ipca.get((c, "1", year)) is not None for c in categories)
        and all((c, year) in weights for c in ("107617", "107618"))
        and all((g, year) in income for g in geos)
    ):
        years.append(year)
        year += 1
    if len(years) < 2:
        raise ValueError("not enough complete years to build the dataset")
    return years


def build_price_series(own_area, region, ipca, weights, years):
    series = {}
    for protein in PROTEINS:
        dec_index = 100.0  # dezembro de 2011 = 100
        rows = {}
        for year in years:
            if own_area == "1":
                v = protein_variation(protein, "1", year, ipca, weights)
                method, used = "national", ["1"]
            else:
                v, method, used = choose_variation(
                    protein, own_area, region, year, ipca, weights
                )
            prev = dec_index
            dec_index = prev * (1 + v / 100)
            rows[str(year)] = {
                "variation_pct": round(v, 4),
                "dec_index": round(dec_index, 4),
                # annual-average proxy: geometric mean of Dec(t-1) and Dec(t)
                "avg_index": round(math.sqrt(prev * dec_index), 4),
                "method": method,
                "areas": used,
            }
        series[protein] = rows
    return series


def build() -> dict:
    ipca = load_ipca_variations()
    weights = load_chicken_weights()
    income = load_income()
    deciles = load_deciles()
    earnings = load_quarterly("t5436_v5933_trimestral.csv")
    hours = load_quarterly("t6371_v8190_trimestral.csv")
    years = available_years(ipca, weights, income)
    geos = ["1"] + [str(code) for code, *_ in STATES]
    work = work_block(earnings, hours, geos)
    last = years[-1]
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    brazil_map = map_block()
    pnadc_date = manifest["retrieved_at"]["pnadc_7531"]
    ipca_date = manifest["retrieved_at"]["ipca_7060"]

    def income_series(code: str) -> dict[str, float]:
        out = {}
        for year in years:
            if (code, year) not in income:
                raise ValueError(f"missing income for {code} {year}")
            out[str(year)] = income[(code, year)]
        return out

    def decile_series(code: str) -> dict[str, dict[str, float]]:
        out = {}
        for d in range(1, 11):
            row = {}
            for year in years:
                if (code, year, d) not in deciles:
                    raise ValueError(f"missing income tenth {d} for {code} {year}")
                row[str(year)] = deciles[(code, year, d)]
            out[str(d)] = row
        return out

    states = [
        {
            "uf": "BR",
            "ibge_code": 1,
            "name": "Brasil",
            "region": None,
            "ipca_area": {"code": "1", "name": "Brasil"},
            "income": income_series("1"),
            "income_deciles": decile_series("1"),
            "work": work["by_area"]["1"],
            "prices": build_price_series("1", None, ipca, weights, years),
        }
    ]
    for code, uf, name, region, area in STATES:
        states.append(
            {
                "uf": uf,
                "ibge_code": code,
                "name": name,
                "region": region,
                "ipca_area": (
                    {"code": area, "name": IPCA_AREAS[area][0]} if area else None
                ),
                "income": income_series(str(code)),
                "income_deciles": decile_series(str(code)),
                "work": work["by_area"][str(code)],
                "prices": build_price_series(area, region, ipca, weights, years),
            }
        )

    return {
        "methodology_version": METHODOLOGY_VERSION,
        "years": years,
        "price_base": "dezembro de 2011 = 100",
        "work_period": work["period"],
        "minimum_wage": minimum_wage_block(load_minimum_wage(), years),
        "protein_content": PROTEIN_CONTENT,
        "countries": countries_block(load_icp()),
        "map": brazil_map,
        "ipca_areas": {c: {"name": n, "region": r} for c, (n, r) in IPCA_AREAS.items()},
        "proteins": {
            p: {"ipca_categories": v["categories"], "ipca_label": v["label"]}
            for p, v in PROTEINS.items()
        },
        "sources": [
            {
                "id": "pnadc_7531",
                "provider": "IBGE",
                "dataset": "PNAD Contínua anual — Tabela 7531",
                "variable": "10824 — Rendimento médio mensal real domiciliar per "
                "capita, a preços médios do ano (R$)",
                "classification": "1019 = 49243 (Total)",
                "geography": "Brasil e 27 UFs",
                "period": f"{FIRST_YEAR}–{last}, anual",
                "url": "https://sidra.ibge.gov.br/tabela/7531",
                "retrieved_at": pnadc_date,
            },
            {
                "id": "ipca_1419",
                "provider": "IBGE",
                "dataset": "IPCA — Tabela 1419 (jan/2012 a dez/2019)",
                "variable": "69 — Variação acumulada no ano (%), dezembro",
                "geography": "Brasil e áreas de pesquisa do IPCA",
                "period": "2012–2019",
                "url": "https://sidra.ibge.gov.br/tabela/1419",
                "retrieved_at": manifest["retrieved_at"]["ipca_1419"],
            },
            {
                "id": "ipca_7060",
                "provider": "IBGE",
                "dataset": "IPCA — Tabela 7060 (a partir de jan/2020)",
                "variable": "69 — Variação acumulada no ano (%), dezembro; "
                "66 — Peso mensal (%), janeiro, para combinar os dois subitens "
                "de frango",
                "geography": "Brasil e áreas de pesquisa do IPCA",
                "period": f"2020–{last}",
                "url": "https://sidra.ibge.gov.br/tabela/7060",
                "retrieved_at": ipca_date,
            },
            {
                "id": "pnadc_7531_decis",
                "provider": "IBGE",
                "dataset": "PNAD Contínua anual — Tabela 7531, por décimos",
                "variable": "10824 — mesma renda, para cada décimo da população "
                "ordenada pela renda domiciliar per capita",
                "classification": "1019 = 49246 a 49255",
                "geography": "Brasil e 27 UFs",
                "period": f"{FIRST_YEAR}–{last}, anual",
                "url": "https://sidra.ibge.gov.br/tabela/7531",
                "retrieved_at": pnadc_date,
            },
            {
                "id": "pnadc_5436_6371",
                "provider": "IBGE",
                "dataset": "PNAD Contínua trimestral — Tabelas 5436 e 6371",
                "variable": "5933 — Rendimento médio mensal real habitual de todos "
                "os trabalhos; 8190 — Média de horas habitualmente trabalhadas por "
                "semana em todos os trabalhos",
                "classification": "Sexo = Total",
                "geography": "Brasil e 27 UFs",
                "period": f"trimestre {work['period'][4:]}/{work['period'][:4]}",
                "url": "https://sidra.ibge.gov.br/tabela/5436",
                "retrieved_at": manifest["retrieved_at"]["pnadc_5436"],
            },
            {
                "id": "bcb_1619",
                "provider": "Banco Central do Brasil",
                "dataset": "SGS — série 1619",
                "variable": "Salário mínimo nominal (R$), média dos 12 meses de "
                "cada ano",
                "geography": "Brasil",
                "period": f"{FIRST_YEAR}–{last}",
                "url": "https://www3.bcb.gov.br/sgspub/",
                "retrieved_at": manifest["retrieved_at"]["bcb_1619"],
            },
            {
                "id": "worldbank_icp2021",
                "provider": "Banco Mundial",
                "dataset": "International Comparison Program (ICP) 2021",
                "variable": "PPPs de carnes (1101120), de leite, queijo e ovos "
                "(1101140) e do consumo das famílias (9100000); gasto per capita "
                "das famílias em dólares PPP",
                "geography": f"{len(COUNTRY_NAMES)} países",
                "period": "2017 e 2021",
                "url": "https://www.worldbank.org/en/programs/icp",
                "retrieved_at": manifest["retrieved_at"]["worldbank_icp2021"],
            },
            {
                "id": "taco",
                "provider": "NEPA/Unicamp",
                "dataset": "TACO — Tabela Brasileira de Composição de Alimentos, "
                "2ª edição (2006)",
                "variable": "Proteína (g por 100 g, cru)",
                "geography": "Brasil",
                "period": "2006",
                "url": "https://www.nepa.unicamp.br/taco/",
                "retrieved_at": "2026-12-14",
            },
        ]
        + (
            [
                {
                    "id": "ibge_malhas",
                    "provider": "IBGE",
                    "dataset": "API de malhas geográficas, versão 3",
                    "variable": "Contorno das Unidades da Federação, qualidade "
                    "mínima (usado só no mapa)",
                    "geography": "27 UFs",
                    "period": "malha vigente",
                    "url": "https://servicodados.ibge.gov.br/api/docs/malhas?versao=3",
                    "retrieved_at": manifest["retrieved_at"].get("ibge_malhas", ""),
                }
            ]
            if brazil_map
            else []
        ),
        "states": states,
    }


def main() -> None:
    dataset = build()
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(
        json.dumps(dataset, ensure_ascii=False, indent=1, sort_keys=True) + "\n",
        encoding="utf-8",
    )
    print(f"wrote {OUT.relative_to(ROOT)} ({len(dataset['states'])} geographies)")


if __name__ == "__main__":
    main()
