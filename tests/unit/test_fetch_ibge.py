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
        if path.startswith("t/7531") and "/c1019/49243" not in path:
            src = fetch.read_csv(self.raw / "pnadc" / "t7531_v10824_decis.csv") or [
                {"area_code": a, "year": y, "category": c, "value": "100"}
                for a in ("1", "35")
                for y in ("2024", "2025")
                for c in fetch.DECILES
            ]
            body = [
                _row(r["area_code"], "10824", r["year"], r["category"], r["value"])
                for r in src
            ]
            label, key = "Ano", "deciles"
        elif path.startswith(("t/5436", "t/6371")):
            table, var = path.split("/")[1], path.split("/")[7]
            src = fetch.read_csv(
                self.raw / "pnadc" / f"t{table}_v{var}_trimestral.csv"
            ) or [
                {"area_code": a, "period": p, "value": "40"}
                for a in ("1", "35")
                for p in ("202503", "202504")
            ]
            body = [
                _row(r["area_code"], var, r["period"], "6794", r["value"]) for r in src
            ]
            label, key = "Trimestre", f"q{table}"
        elif path.startswith("t/7531"):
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


class FakeUrl:
    """Answers the Banco Central and Banco Mundial requests.

    Like FakeSidra, it repeats what is already on disk when the files exist,
    so "same data" really means the same data.
    """

    def __init__(self, raw: Path | None = None):
        wage = fetch.read_csv(raw / "bcb" / "sgs1619_salario_minimo.csv") if raw else []
        self.wage = [
            {"data": f"01/{r['month'][5:]}/{r['month'][:4]}", "valor": r["value"]}
            for r in wage
        ] or [{"data": f"01/{m:02d}/2025", "valor": "1518.00"} for m in range(1, 13)]
        icp = fetch.read_csv(raw / "worldbank" / "icp2021.csv") if raw else []
        self.icp = [
            (
                r["country"],
                r["series"],
                r["measure"],
                "YR" + r["year"],
                float(r["value"]),
            )
            for r in icp
        ] or [
            ("BRA", "1101120", "PPPGlob", "YR2021", 3.06),
            ("BRA", "9100000", "PCAP.PP", "YR2021", 10000.5),
        ]
        self.icp.append(("BRA", "1101120", "PPPGlob", "YR2018", None))
        mesh = raw / "ibge" / "malha_uf_minima.geojson" if raw else None
        if mesh is not None and mesh.exists():
            self.mesh = json.loads(mesh.read_text(encoding="utf-8"))
        else:
            self.mesh = {
                "type": "FeatureCollection",
                "features": [
                    {
                        "type": "Feature",
                        "properties": {"codarea": code},
                        "geometry": {
                            "type": "Polygon",
                            "coordinates": [
                                [[-70 + i, -10], [-69.5 + i, -10], [-69.5 + i, -9.5],
                                 [-70 + i, -10]]
                            ],
                        },
                    }
                    for i, code in enumerate(fetch.UF_CODES)
                ],
            }  # fmt: skip

    def __call__(self, url: str):
        if "bcb.gov.br" in url:
            return list(self.wage)
        if "malhas" in url:
            return json.loads(json.dumps(self.mesh))
        assert "worldbank.org" in url
        data = [
            {
                "variable": [
                    {"concept": "Country", "id": c},
                    {"concept": "Series", "id": s},
                    {"concept": "Classification", "id": m},
                    {"concept": "Time", "id": y},
                ],
                "value": v,
            }
            for c, s, m, y, v in self.icp
        ]
        return {"page": 1, "pages": 1, "source": [{"id": "90", "data": data}]}


@pytest.fixture
def raw(tmp_path):
    dst = tmp_path / "raw"
    shutil.copytree(ROOT / "data" / "raw", dst)
    return dst


def test_same_data_writes_nothing(raw):
    # The first run may create files for sources added after the first
    # snapshot; a second run with the same answers must write nothing.
    sidra, url = FakeSidra(raw), FakeUrl(raw)
    writes, _notes, changed = fetch.plan(sidra, raw, get_url=url)
    fetch.apply(writes, changed, raw, today="2027-01-12")
    writes, notes, changed = fetch.plan(sidra, raw, get_url=url)
    assert writes == {} and notes == [] and changed == set()


def test_new_sources_are_written(raw, tmp_path):
    for name in ("bcb", "worldbank"):
        shutil.rmtree(raw / name, ignore_errors=True)
    writes, _notes, changed = fetch.plan(FakeSidra(raw), raw, get_url=FakeUrl())
    wage = writes[raw / "bcb" / "sgs1619_salario_minimo.csv"]
    assert wage.splitlines()[:2] == ["month,value", "2025-01,1518.00"]
    icp = writes[raw / "worldbank" / "icp2021.csv"]
    # null values from the World Bank are skipped, years lose the YR prefix
    assert icp.splitlines() == [
        "country,series,measure,year,value",
        "BRA,1101120,PPPGlob,2021,3.06",
        "BRA,9100000,PCAP.PP,2021,10000.5",
    ]
    assert {"bcb_1619", "worldbank_icp2021"} <= changed
    fetch.apply(writes, changed, raw, today="2027-01-12")
    assert (raw / "bcb" / "sgs1619_salario_minimo.csv").exists()


def test_uf_mesh_is_written_once_as_multipolygons(raw):
    shutil.rmtree(raw / "ibge", ignore_errors=True)
    writes, _notes, changed = fetch.plan(FakeSidra(raw), raw, get_url=FakeUrl(raw))
    text = writes[raw / "ibge" / "malha_uf_minima.geojson"]
    mesh = json.loads(text)
    assert [f["properties"]["codarea"] for f in mesh["features"]] == fetch.UF_CODES
    assert {f["geometry"]["type"] for f in mesh["features"]} == {"MultiPolygon"}
    assert len(text.splitlines()) == 29  # header, one line per UF, footer
    assert "ibge_malhas" in changed


def test_incomplete_uf_mesh_keeps_the_old_file_with_a_warning(raw):
    _seed_new_sources(raw)
    url = FakeUrl(raw)
    url.mesh["features"] = url.mesh["features"][:-1]
    writes, notes, changed = fetch.plan(FakeSidra(raw), raw, get_url=url)
    assert writes == {} and changed == set()
    assert any("malha das UFs" in n for n in notes)


def test_bad_minimum_wage_is_skipped_with_a_warning(raw):
    _seed_new_sources(raw)
    url = FakeUrl(raw)
    url.wage.append({"data": "15/03/2026", "valor": "1621.00"})
    writes, notes, changed = fetch.plan(FakeSidra(raw), raw, get_url=url)
    assert writes == {} and changed == set()
    assert any("unexpected date" in n for n in notes)


def test_wrong_income_class_aborts(raw):
    sidra = FakeSidra(raw)
    sidra.extra.append(("deciles", _row("35", "10824", "2025", "49255", "1")))
    sidra.extra.append(("deciles", _row("35", "10824", "2025", "49258", "1")))
    with pytest.raises(fetch.FetchError):
        fetch.plan(sidra, raw)


def _seed_new_sources(raw):
    """Create files for sources that may not have been downloaded yet."""
    writes, _notes, changed = fetch.plan(FakeSidra(raw), raw, get_url=FakeUrl(raw))
    fetch.apply(writes, changed, raw, today="2026-12-14")


def test_new_december_is_added_and_dated(raw):
    _seed_new_sources(raw)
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
