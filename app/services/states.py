"""Purchasing power of proteins by Brazilian state (methodology 1.1.0).

All numbers come from the versioned dataset in app/data/poderbr_dataset.json,
built by scripts/build_dataset.py from IBGE snapshots in data/raw/.

Definitions (see docs/METHODOLOGY.md, section "Poder de compra por UF"):
    income_ratio  = Y[t] / Y[b]            (PNAD Contínua, tabela 7531)
    price_ratio   = P[t] / P[b]            (IPCA, média anual aproximada)
    pp_ratio      = income_ratio / price_ratio
    pp_change_pct = (pp_ratio - 1) * 100
    base_equivalent_factor = 1 / pp_ratio  (kg no ano-base por kg no ano-alvo)

Methodology 1.1.0 adds (same price indices, other incomes):
    deciles: the same pp_ratio with the income of each tenth of the population
    minimum wage: the same pp_ratio with the yearly average minimum wage
    minutes of work per unit = price / hourly earnings * 60
    hourly earnings = monthly earnings / (weekly hours * 52 / 12)
    grams of protein per real = protein grams per unit / price
"""

from __future__ import annotations

import json
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

from app.core.exceptions import NotFoundException, ValidationException

DATASET_PATH = Path(__file__).resolve().parents[1] / "data" / "poderbr_dataset.json"
PROTEINS = ("beef", "pork", "chicken", "eggs")

# Price methods ranked from most to least local.
_METHOD_RANK = {"capital_area": 0, "national": 1, "regional_average": 2}


@dataclass(frozen=True)
class Comparison:
    protein: str
    income_ratio: float
    price_ratio: float
    pp_ratio: float

    @property
    def income_change_pct(self) -> float:
        return (self.income_ratio - 1) * 100

    @property
    def price_change_pct(self) -> float:
        return (self.price_ratio - 1) * 100

    @property
    def pp_change_pct(self) -> float:
        return (self.pp_ratio - 1) * 100

    @property
    def base_equivalent_factor(self) -> float:
        return 1 / self.pp_ratio


def compare(
    income_base: float, income_target: float, price_base: float, price_target: float
) -> tuple[float, float, float]:
    """Return (income_ratio, price_ratio, pp_ratio). Pure function, tested."""
    if min(income_base, income_target, price_base, price_target) <= 0:
        raise ValidationException("Income and price indices must be positive.")
    income_ratio = income_target / income_base
    price_ratio = price_target / price_base
    return income_ratio, price_ratio, income_ratio / price_ratio


class StateDataset:
    def __init__(self, data: dict):
        self.data = data
        self.years: list[int] = data["years"]
        self._by_uf = {s["uf"]: s for s in data["states"]}

    # -- lookups -------------------------------------------------------------
    def state(self, uf: str) -> dict:
        state = self._by_uf.get(uf.upper())
        if state is None:
            raise NotFoundException(f"State {uf}")
        return state

    def states(self) -> list[dict]:
        return [s for s in self.data["states"] if s["uf"] != "BR"]

    def _check_years(self, *years: int) -> None:
        for y in years:
            if y not in self.years:
                raise ValidationException(
                    f"Year {y} not available ({self.years[0]}-{self.years[-1]})."
                )

    def _check_protein(self, protein: str) -> None:
        if protein not in PROTEINS:
            raise ValidationException(
                f"Unknown protein {protein}. Use one of {', '.join(PROTEINS)}."
            )

    # -- analytics -----------------------------------------------------------
    def price_basis(self, state: dict, protein: str, base: int, target: int) -> dict:
        """Which price method was used across the years that drive base..target."""
        lo, hi = sorted((base, target))
        years = [y for y in self.years if lo <= y <= hi]
        methods = sorted(
            {state["prices"][protein][str(y)]["method"] for y in years},
            key=_METHOD_RANK.__getitem__,
        )
        estimated = state["uf"] != "BR" and any(m != "capital_area" for m in methods)
        return {
            "methods": methods,
            "status": "estimated" if estimated else "normalized",
        }

    def comparison(self, uf: str, protein: str, base: int, target: int) -> Comparison:
        self._check_years(base, target)
        self._check_protein(protein)
        s = self.state(uf)
        p = s["prices"][protein]
        ir, pr, ppr = compare(
            s["income"][str(base)],
            s["income"][str(target)],
            p[str(base)]["avg_index"],
            p[str(target)]["avg_index"],
        )
        return Comparison(protein, ir, pr, ppr)

    def state_comparison(self, uf: str, base: int, target: int) -> dict:
        s = self.state(uf)
        self._check_years(base, target)
        items = []
        for protein in PROTEINS:
            c = self.comparison(uf, protein, base, target)
            items.append(
                {
                    "protein": protein,
                    "income_change_pct": round(c.income_change_pct, 2),
                    "price_change_pct": round(c.price_change_pct, 2),
                    "pp_change_pct": round(c.pp_change_pct, 2),
                    "pp_ratio": round(c.pp_ratio, 4),
                    "base_equivalent_factor": round(c.base_equivalent_factor, 4),
                    "price_basis": self.price_basis(s, protein, base, target),
                }
            )
        return {
            "uf": s["uf"],
            "name": s["name"],
            "base_year": base,
            "target_year": target,
            "income_base": s["income"][str(base)],
            "income_target": s["income"][str(target)],
            "proteins": items,
        }

    def series(self, uf: str, base: int) -> dict:
        self._check_years(base)
        s = self.state(uf)
        rows = []
        for y in self.years:
            row = {"year": y, "income": s["income"][str(y)], "proteins": {}}
            for protein in PROTEINS:
                cell = s["prices"][protein][str(y)]
                _ir, pr, ppr = compare(
                    s["income"][str(base)],
                    s["income"][str(y)],
                    s["prices"][protein][str(base)]["avg_index"],
                    cell["avg_index"],
                )
                row["proteins"][protein] = {
                    "price_index": round(pr * 100, 2),
                    "pp_index": round(ppr * 100, 2),
                    "variation_pct": cell["variation_pct"],
                    "method": cell["method"],
                    "areas": cell["areas"],
                }
            row["income_index"] = round(
                s["income"][str(y)] / s["income"][str(base)] * 100, 2
            )
            rows.append(row)
        return {
            "uf": s["uf"],
            "name": s["name"],
            "region": s["region"],
            "ipca_area": s["ipca_area"],
            "base_year": base,
            "rows": rows,
        }

    def ranking(self, protein: str, base: int, target: int) -> list[dict]:
        out = []
        for s in self.states():
            c = self.comparison(s["uf"], protein, base, target)
            out.append(
                {
                    "uf": s["uf"],
                    "name": s["name"],
                    "region": s["region"],
                    "income_change_pct": round(c.income_change_pct, 2),
                    "price_change_pct": round(c.price_change_pct, 2),
                    "pp_change_pct": round(c.pp_change_pct, 2),
                    "price_basis": self.price_basis(s, protein, base, target),
                }
            )
        out.sort(key=lambda r: r["pp_change_pct"], reverse=True)
        return out

    def deciles(self, uf: str, base: int, target: int) -> dict:
        """Purchasing power change for each tenth of the population by income.

        Prices are the same for every tenth (IPCA has no index by income), so
        differences between tenths come only from their incomes.
        """
        self._check_years(base, target)
        s = self.state(uf)
        price_ratios = {
            p: self.comparison(uf, p, base, target).price_ratio for p in PROTEINS
        }
        rows = []
        for d in range(1, 11):
            inc = s["income_deciles"][str(d)]
            ib, it = inc[str(base)], inc[str(target)]
            ir = it / ib
            rows.append(
                {
                    "decile": d,
                    "income_base": ib,
                    "income_target": it,
                    "income_change_pct": round((ir - 1) * 100, 2),
                    "pp_change_pct": {
                        p: round((ir / pr - 1) * 100, 2)
                        for p, pr in price_ratios.items()
                    },
                }
            )
        return {
            "uf": s["uf"],
            "name": s["name"],
            "base_year": base,
            "target_year": target,
            "price_change_pct": {
                p: round((pr - 1) * 100, 2) for p, pr in price_ratios.items()
            },
            "deciles": rows,
        }

    def minimum_wage(self, uf: str, base: int) -> dict:
        """Yearly purchasing power of the minimum wage vs. average income."""
        self._check_years(base)
        s = self.state(uf)
        wage = self.data["minimum_wage"]["annual_average"]
        rows = []
        for y in self.years:
            row = {
                "year": y,
                "minimum_wage": wage[str(y)],
                "income": s["income"][str(y)],
                "wage_pp_index": {},
                "income_pp_index": {},
            }
            for p in PROTEINS:
                prices = s["prices"][p]
                pb, pt = prices[str(base)]["avg_index"], prices[str(y)]["avg_index"]
                _ir, _pr, wage_pp = compare(wage[str(base)], wage[str(y)], pb, pt)
                _ir, _pr, inc_pp = compare(
                    s["income"][str(base)], s["income"][str(y)], pb, pt
                )
                row["wage_pp_index"][p] = round(wage_pp * 100, 2)
                row["income_pp_index"][p] = round(inc_pp * 100, 2)
            rows.append(row)
        return {
            "uf": s["uf"],
            "name": s["name"],
            "base_year": base,
            "latest": self.data["minimum_wage"]["latest"],
            "rows": rows,
        }

    def today(self, uf: str) -> dict:
        """Inputs for the indicators that use prices typed by the visitor."""
        s = self.state(uf)
        return {
            "uf": s["uf"],
            "name": s["name"],
            "work_period": self.data["work_period"],
            "work": s["work"],
            "minimum_wage": self.data["minimum_wage"]["latest"],
            "protein_content": self.data["protein_content"],
        }

    def countries(self) -> dict:
        return {
            "status": "estimated",
            "years": sorted(int(y) for y in self.data["countries"]),
            "by_year": self.data["countries"],
        }

    def brazil_map(self) -> dict:
        """SVG paths of the 27 UFs (IBGE outline), for the map page."""
        block = self.data.get("map")
        if not block:
            raise NotFoundException("Map")
        return block

    def meta(self) -> dict:
        d = self.data
        return {
            "methodology_version": d["methodology_version"],
            "years": d["years"],
            "proteins": list(PROTEINS),
            "price_base": d["price_base"],
            "sources": d["sources"],
            "ipca_areas": d["ipca_areas"],
            "states": [
                {
                    "uf": s["uf"],
                    "name": s["name"],
                    "region": s["region"],
                    "ipca_area": s["ipca_area"],
                }
                for s in d["states"]
            ],
        }


@lru_cache(maxsize=1)
def get_dataset() -> StateDataset:
    with DATASET_PATH.open(encoding="utf-8") as fh:
        return StateDataset(json.load(fh))
