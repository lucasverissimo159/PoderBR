"""Tests for scripts/fetch_ibge.py with a fake SIDRA (no network)."""

import importlib.util
import json
import shutil
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location(
    "fetch_ibge", ROOT / "scripts" / "fetch_ibge.py"
)
fetch = importlib.util.module_from_spec(spec)
spec.loader.exec_module(fetch)


def _header(period_label):
    return {
        "D1C": "Brasil (Código)",
        "D2C": "Variável (Código)",
        "D3C": f"{period_label} (Código)",
        "D4C": "Categoria (Código)",
    }


def _row(area, var, period, cat, value):
    return {"D1C": area, "D2C": var, "D3C": period, "D4C": cat, "V": value}


class FakeSidra:
    """Answers the three query shapes from the CSVs in a data/raw copy."""

    def __init__(self, raw: Path):
        self.raw = raw
        self.extra: list[tuple[str, dict]] = []
        self.drop_first = False
        self.bad_header = False

    def __call__(self, path: str) -> list:
        if path.startswith("t/7531"):
            src = fetch.read_csv(self.raw / "pnadc" / "t7531_v10824_total.csv")
            body = [
                _row(r["area_code"], "10824", r["year"], "49243", r["value"])
                for r in src
            ]
            label, key = "Ano", "pnadc"
        elif "/v/66/" in path:
            src = fetch.read_csv(
                self.raw / "ipca" / "t1419_t7060_v66_frango_brasil.csv"
            )
            body = [
                _row("1", "66", r["period"], r["category"], r["value"])
                for r in src
                if int(r["period"][:4]) >= 2020
            ]
            # a non-January month must be ignored
            body.append(_row("1", "66", "202105", "107617", "0.5"))
            label, key = "Mês", "weights"
        else:
            cat = path.rsplit("/", 1)[1]
            src = fetch.read_csv(self.raw / "ipca" / f"t7060_v69_c{cat}.csv")
            body = [
                _row(r["area_code"], "69", r["period"], cat, r["value"]) for r in src
            ]
            body.append(_row("1", "69", "202611", cat, "1.00"))  # not December
            label, key = "Mês", f"ipca{cat}"
        body += [row for k, row in self.extra if k == key]
        if self.drop_first and key == "pnadc":
            body = body[1:]
        header = _header("Período" if self.bad_header else label)
        return [header] + body


@pytest.fixture
def raw(tmp_path):
    dst = tmp_path / "raw"
    shutil.copytree(ROOT / "data" / "raw", dst)
    return dst


def test_same_data_writes_nothing(raw):
    writes, notes, changed = fetch.plan(FakeSidra(raw), raw)
    assert writes == {} and notes == [] and changed == set()


def test_new_december_is_added_and_dated(raw):
    sidra = FakeSidra(raw)
    sidra.extra.append(("ipca7355", _row("3501", "69", "202612", "7355", "3.21")))
    writes, notes, changed = fetch.plan(sidra, raw)
    assert changed == {"ipca_7060"}
    assert list(writes) == [raw / "ipca" / "t7060_v69_c7355.csv"]
    assert "3501,202612,3.21,7355" in writes[raw / "ipca" / "t7060_v69_c7355.csv"]
    fetch.apply(writes, changed, raw, today="2027-01-12")
    manifest = json.loads((raw / "manifest.json").read_text())
    assert manifest["retrieved_at"]["ipca_7060"] == "2027-01-12"
    assert manifest["retrieved_at"]["pnadc_7531"] == "2026-12-14"


def test_missing_observation_aborts(raw):
    sidra = FakeSidra(raw)
    sidra.drop_first = True
    with pytest.raises(fetch.FetchError, match="disappeared"):
        fetch.plan(sidra, raw)


def test_unexpected_shape_aborts(raw):
    sidra = FakeSidra(raw)
    sidra.bad_header = True
    with pytest.raises(fetch.FetchError):
        fetch.plan(sidra, raw)


def test_non_numeric_value_aborts(raw):
    sidra = FakeSidra(raw)
    sidra.extra.append(("pnadc", _row("35", "10824", "2026", "49243", "abc")))
    with pytest.raises(ValueError):
        fetch.plan(sidra, raw)
