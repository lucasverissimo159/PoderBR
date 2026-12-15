import importlib.util
import json
import math
from pathlib import Path

import pytest

from app.core.exceptions import NotFoundException, ValidationException
from app.services.states import (
    DATASET_PATH,
    PROTEINS,
    StateDataset,
    compare,
    get_dataset,
)

ROOT = Path(__file__).resolve().parents[2]
METHODS = {"capital_area", "regional_average", "national"}


def _load_builder():
    spec = importlib.util.spec_from_file_location(
        "build_dataset", ROOT / "scripts" / "build_dataset.py"
    )
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def test_compare_basic_ratios():
    ir, pr, ppr = compare(1000, 1500, 100, 120)
    assert ir == pytest.approx(1.5)
    assert pr == pytest.approx(1.2)
    assert ppr == pytest.approx(1.25)


def test_compare_rejects_non_positive():
    with pytest.raises(ValidationException):
        compare(0, 1, 1, 1)


def test_same_year_is_neutral():
    ds = get_dataset()
    c = ds.comparison("SP", "beef", 2018, 2018)
    assert c.pp_ratio == pytest.approx(1.0)
    assert c.base_equivalent_factor == pytest.approx(1.0)


def test_comparison_is_symmetric():
    ds = get_dataset()
    forward = ds.comparison("BA", "eggs", 2015, 2024)
    backward = ds.comparison("BA", "eggs", 2024, 2015)
    assert forward.pp_ratio * backward.pp_ratio == pytest.approx(1.0)


def test_comparison_matches_dataset_values():
    ds = get_dataset()
    s = ds.state("RJ")
    c = ds.comparison("RJ", "chicken", 2012, 2025)
    expected = (s["income"]["2025"] / s["income"]["2012"]) / (
        s["prices"]["chicken"]["2025"]["avg_index"]
        / s["prices"]["chicken"]["2012"]["avg_index"]
    )
    assert c.pp_ratio == pytest.approx(expected)
    assert c.pp_change_pct == pytest.approx((expected - 1) * 100)


def test_unknown_state_and_bad_inputs():
    ds = get_dataset()
    with pytest.raises(NotFoundException):
        ds.state("XX")
    with pytest.raises(ValidationException):
        ds.comparison("SP", "beef", 2000, 2025)
    with pytest.raises(ValidationException):
        ds.comparison("SP", "fish", 2012, 2025)


def test_dataset_covers_all_27_states_every_year():
    ds = get_dataset()
    states = ds.states()
    assert len(states) == 27
    assert len({s["uf"] for s in states}) == 27
    for s in ds.data["states"]:
        for y in ds.years:
            assert s["income"][str(y)] > 0
            for p in PROTEINS:
                cell = s["prices"][p][str(y)]
                assert cell["avg_index"] > 0
                assert cell["method"] in {
                    "capital_area",
                    "regional_average",
                    "national",
                }


def test_states_with_ipca_area_use_it_in_recent_years():
    ds = get_dataset()
    for s in ds.states():
        if s["ipca_area"]:
            for p in PROTEINS:
                assert s["prices"][p]["2025"]["method"] == "capital_area"
                assert s["prices"][p]["2025"]["areas"] == [s["ipca_area"]["code"]]
        else:
            assert s["prices"]["beef"]["2025"]["method"] == "regional_average"


def test_price_index_chain_matches_raw_variations():
    ds = get_dataset()
    beef = ds.state("SP")["prices"]["beef"]
    index = 100.0
    for y in ds.years:
        prev = index
        index *= 1 + beef[str(y)]["variation_pct"] / 100
        assert beef[str(y)]["dec_index"] == pytest.approx(index, rel=1e-5)
        assert beef[str(y)]["avg_index"] == pytest.approx(
            math.sqrt(prev * index), rel=1e-5
        )


def test_price_basis_flags_estimates():
    ds = get_dataset()
    am = ds.state("AM")
    assert ds.price_basis(am, "beef", 2012, 2025)["status"] == "estimated"
    sp = ds.state("SP")
    assert ds.price_basis(sp, "beef", 2012, 2025)["status"] == "normalized"
    # Grande Vitória only enters the IPCA in 2014
    es = ds.state("ES")
    assert ds.price_basis(es, "beef", 2012, 2025)["status"] == "estimated"
    assert ds.price_basis(es, "beef", 2014, 2025)["status"] == "normalized"


def test_ranking_sorted_and_complete():
    ranking = get_dataset().ranking("pork", 2015, 2025)
    assert len(ranking) == 27
    values = [r["pp_change_pct"] for r in ranking]
    assert values == sorted(values, reverse=True)


def test_dataset_build_is_reproducible():
    builder = _load_builder()
    rebuilt = json.loads(
        json.dumps(builder.build(), ensure_ascii=False, sort_keys=True)
    )
    with DATASET_PATH.open(encoding="utf-8") as fh:
        committed = json.load(fh)
    assert rebuilt == committed


def test_regional_average_uses_same_region_only():
    builder = _load_builder()
    ds = StateDataset(builder.build())
    for s in ds.states():
        for p in PROTEINS:
            for y in ds.years:
                cell = s["prices"][p][str(y)]
                if cell["method"] == "regional_average":
                    regions = {
                        ds.data["ipca_areas"][a]["region"] for a in cell["areas"]
                    }
                    assert regions == {s["region"]}


# -- methodology 1.1.0 ---------------------------------------------------------


def test_deciles_use_each_tenths_income_with_the_same_prices():
    ds = get_dataset()
    out = ds.deciles("SP", 2012, 2025)
    state = ds.state("SP")
    assert [r["decile"] for r in out["deciles"]] == list(range(1, 11))
    for row in out["deciles"]:
        inc = state["income_deciles"][str(row["decile"])]
        for protein in PROTEINS:
            c = ds.comparison("SP", protein, 2012, 2025)
            expected = (inc["2025"] / inc["2012"]) / c.price_ratio
            assert row["pp_change_pct"][protein] == pytest.approx(
                (expected - 1) * 100, abs=0.01
            )
            assert out["price_change_pct"][protein] == pytest.approx(
                c.price_change_pct, abs=0.01
            )


def test_deciles_are_ordered_by_income():
    ds = get_dataset()
    for s in ds.data["states"]:
        for year in ds.years:
            values = [s["income_deciles"][str(d)][str(year)] for d in range(1, 11)]
            assert values == sorted(values), (s["uf"], year)


def test_minimum_wage_yearly_average():
    wage = get_dataset().data["minimum_wage"]["annual_average"]
    # R$ 1.039 in January 2020 and R$ 1.045 from February; R$ 1.302 until April
    # 2023 and R$ 1.320 from May (Banco Central, série 1619).
    assert wage["2020"] == pytest.approx((1039 + 11 * 1045) / 12, abs=0.01)
    assert wage["2023"] == pytest.approx((4 * 1302 + 8 * 1320) / 12, abs=0.01)
    assert wage["2012"] == 622


def test_minimum_wage_index_is_100_in_base_year_and_matches_formula():
    ds = get_dataset()
    out = ds.minimum_wage("BA", 2015)
    rows = {r["year"]: r for r in out["rows"]}
    assert all(v == 100 for v in rows[2015]["wage_pp_index"].values())
    wage = ds.data["minimum_wage"]["annual_average"]
    beef = ds.state("BA")["prices"]["beef"]
    expected = (wage["2025"] / wage["2015"]) / (
        beef["2025"]["avg_index"] / beef["2015"]["avg_index"]
    )
    assert rows[2025]["wage_pp_index"]["beef"] == pytest.approx(
        expected * 100, abs=0.01
    )


def test_hourly_earnings_formula():
    ds = get_dataset()
    for s in ds.data["states"]:
        w = s["work"]
        assert w["hourly"] == pytest.approx(
            w["earnings"] / (w["weekly_hours"] * 52 / 12), abs=0.001
        )
        assert 15 < w["weekly_hours"] < 60 and w["earnings"] > 0


def test_protein_content_from_taco():
    content = get_dataset().data["protein_content"]
    assert content["beef"]["grams_per_unit"] == 208
    assert content["pork"]["grams_per_unit"] == 201
    assert content["chicken"]["grams_per_unit"] == 164
    assert content["eggs"]["grams_per_unit"] == pytest.approx(74.4)
    assert content["eggs"]["estimated"] is True


def test_countries_are_an_estimate_with_brazil_as_100():
    out = get_dataset().countries()
    assert out["status"] == "estimated"
    assert out["years"]
    for rows in out["by_year"].values():
        brazil = next(r for r in rows if r["code"] == "BRA")
        assert brazil["meat"] == 100 and brazil["dairy_eggs"] == 100
        assert len(rows) >= 5


def test_map_covers_the_27_states_from_the_ibge_outline():
    ds = get_dataset()
    out = ds.brazil_map()
    assert len(out["states"]) == 27
    assert set(out["states"]) == {s["uf"] for s in ds.data["states"] if s["uf"] != "BR"}
    assert out["view_box"][2] == 1000
    assert any(s["id"] == "ibge_malhas" for s in ds.meta()["sources"])
