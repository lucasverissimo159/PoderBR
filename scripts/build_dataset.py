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

METHODOLOGY_VERSION = "1.0.0"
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
    years = available_years(ipca, weights, income)
    last = years[-1]
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    pnadc_date = manifest["retrieved_at"]["pnadc_7531"]
    ipca_date = manifest["retrieved_at"]["ipca_7060"]

    def income_series(code: str) -> dict[str, float]:
        out = {}
        for year in years:
            if (code, year) not in income:
                raise ValueError(f"missing income for {code} {year}")
            out[str(year)] = income[(code, year)]
        return out

    states = [
        {
            "uf": "BR",
            "ibge_code": 1,
            "name": "Brasil",
            "region": None,
            "ipca_area": {"code": "1", "name": "Brasil"},
            "income": income_series("1"),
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
                "prices": build_price_series(area, region, ipca, weights, years),
            }
        )

    return {
        "methodology_version": METHODOLOGY_VERSION,
        "years": years,
        "price_base": "dezembro de 2011 = 100",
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
        ],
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
