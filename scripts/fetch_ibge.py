"""Download the IBGE (SIDRA) series behind the PoderBR dataset.

Refreshes the raw snapshots in data/raw that scripts/build_dataset.py reads:

  pnadc/t7531_v10824_total.csv   PNAD Contínua anual, tabela 7531 (all years)
  ipca/t7060_v69_c<cat>.csv      IPCA tabela 7060, December of each year
  ipca/t1419_t7060_v66_frango_brasil.csv  January chicken weights; the
                                 2012-2019 rows (table 1419, closed) are kept
  pnadc/t7531_v10824_decis.csv   same table 7531, one row per tenth of the
                                 population ordered by income (decis)
  pnadc/t5436_v5933_trimestral.csv  PNAD Contínua trimestral, rendimento real
                                 habitual de todos os trabalhos (tabela 5436)
  pnadc/t6371_v8190_trimestral.csv  PNAD Contínua trimestral, horas
                                 habitualmente trabalhadas por semana (6371)
  bcb/sgs1619_salario_minimo.csv Banco Central, série SGS 1619 (salário mínimo)
  worldbank/icp2021.csv          Banco Mundial, ICP 2021 (paridades de poder
                                 de compra de carnes e de leite, queijo e ovos)
  ibge/malha_uf_minima.geojson   IBGE, API de malhas v3: contorno das 27 UFs,
                                 qualidade mínima (para o mapa do site)

Table 1419 ended in December 2019, so its files never change and are not
downloaded again.

Safety rules, so a bad download never replaces good data:
  * every request must succeed and come back in the expected shape;
  * every observation already on disk must still be there (values may be
    revised by IBGE, but nothing may disappear);
  * files are rewritten only when their content changes, and the retrieval
    date in data/raw/manifest.json moves only for the source that changed.

Exit code 0 means the snapshots are current (changed or not); anything else
means nothing was written. Run: python scripts/fetch_ibge.py
"""

from __future__ import annotations

import csv
import io
import json
import os
import sys
import time
import urllib.request
from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw"
MANIFEST = RAW / "manifest.json"
SIDRA = "https://apisidra.ibge.gov.br/values"
BCB_MIN_WAGE = (
    "https://api.bcb.gov.br/dados/serie/bcdata.sgs.1619/dados"
    "?formato=json&dataInicial=01/01/2011"
)
WORLD_BANK = "https://api.worldbank.org/v2/sources/90"
# Countries compared with Brazil (ICP 2021). Picked for being neighbours or
# common references; a country without data in ICP simply has no rows.
ICP_COUNTRIES = [
    "BRA",
    "ARG",
    "BOL",
    "CHL",
    "COL",
    "MEX",
    "PRY",
    "PER",
    "URY",
    "USA",
    "PRT",
    "ESP",
    "ZAF",
    "IND",
    "CHN",
]
# 9100000 = household final consumption; 1101120 = meat;
# 1101140 = milk, cheese and eggs
ICP_SERIES = ["9100000", "1101120", "1101140"]
ICP_MEASURES = ["PCAP.PP", "PPPGlob"]
# Table 7531, classification 1019: the ten tenths of the population ordered by
# household income per person (Até o P10, P10-P20, ..., Maior que o P90).
DECILES = [str(c) for c in range(49246, 49256)]
IBGE_MESH = (
    "https://servicodados.ibge.gov.br/api/v3/malhas/paises/BR"
    "?formato=application/vnd.geo%2Bjson&qualidade=minima&intrarregiao=UF"
)
UF_CODES = [
    "11", "12", "13", "14", "15", "16", "17",
    "21", "22", "23", "24", "25", "26", "27", "28", "29",
    "31", "32", "33", "35", "41", "42", "43", "50", "51", "52", "53",
]  # fmt: skip

IPCA_CATEGORIES = ["7283", "7287", "107617", "107618", "7355"]
CHICKEN = ["107617", "107618"]
MISSING = {"...", "..", "-", "X"}

Getter = Callable[[str], list]


class FetchError(RuntimeError):
    pass


def http_get(path: str, attempts: int = 4) -> list:
    url = f"{SIDRA}/{path}"
    last: Exception | None = None
    for attempt in range(attempts):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "poderbr-data"})
            with urllib.request.urlopen(req, timeout=120) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except Exception as exc:  # network errors, timeouts, bad JSON
            last = exc
            time.sleep(5 * 2**attempt)
    raise FetchError(f"SIDRA request failed after {attempts} tries: {url}: {last}")


def http_get_url(url: str, attempts: int = 4):
    """GET a JSON document from a full URL (Banco Central, Banco Mundial)."""
    last: Exception | None = None
    for attempt in range(attempts):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "poderbr-data"})
            with urllib.request.urlopen(req, timeout=120) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except Exception as exc:
            last = exc
            time.sleep(5 * 2**attempt)
    raise FetchError(f"request failed after {attempts} tries: {url}: {last}")


def rows(get: Getter, path: str, variable: str, period_label: str) -> list[dict]:
    """Query SIDRA and return the data rows after checking the header.

    The query paths below always list dimensions in the same order, so SIDRA
    answers with D1 = territory, D2 = variable, D3 = period and D4 = category.
    """
    data = get(path)
    if not isinstance(data, list) or len(data) < 2:
        raise FetchError(f"empty or unexpected answer for {path}")
    header = data[0]
    if not header.get("D3C", "").startswith(period_label):
        raise FetchError(f"{path}: expected '{period_label}' in D3, got {header}")
    if not header.get("D2C", "").startswith("Variável"):
        raise FetchError(f"{path}: expected the variable in D2, got {header}")
    out = []
    for row in data[1:]:
        if row.get("D2C") != variable:
            raise FetchError(f"{path}: unexpected variable {row.get('D2C')}")
        value = row["V"].strip()
        if value not in MISSING:
            float(value)  # raises if IBGE sends something that is not a number
        out.append(
            {
                "area_code": row["D1C"],
                "period": row["D3C"],
                "category": row.get("D4C", ""),
                "value": value,
            }
        )
    return out


def ipca_december(get: Getter, category: str) -> list[dict]:
    path = f"t/7060/n1/all/n7/all/n6/all/v/69/p/all/c315/{category}"
    found = rows(get, path, "69", "Mês")
    out = [r for r in found if r["period"].endswith("12")]
    if any(r["category"] != category for r in out):
        raise FetchError(f"{path}: rows for another category")
    return out


def chicken_weights(get: Getter) -> list[dict]:
    path = "t/7060/n1/all/v/66/p/all/c315/" + ",".join(CHICKEN)
    found = rows(get, path, "66", "Mês")
    return [r for r in found if r["period"].endswith("01")]


def pnadc_income(get: Getter) -> list[dict]:
    path = "t/7531/n1/all/n3/all/v/10824/p/all/c1019/49243"
    return rows(get, path, "10824", "Ano")


def pnadc_deciles(get: Getter) -> list[dict]:
    path = "t/7531/n1/all/n3/all/v/10824/p/all/c1019/" + ",".join(DECILES)
    found = rows(get, path, "10824", "Ano")
    if any(r["category"] not in DECILES for r in found):
        raise FetchError(f"{path}: rows for an unexpected income class")
    return found


def pnadc_quarterly(get: Getter, table: str, variable: str) -> list[dict]:
    """Quarterly PNAD Contínua, Brasil and UFs, both sexes (c2 = 6794)."""
    path = f"t/{table}/n1/all/n3/all/v/{variable}/p/all/c2/6794"
    found = rows(get, path, variable, "Trimestre")
    if any(r["category"] != "6794" for r in found):
        raise FetchError(f"{path}: rows for another sex category")
    return found


def minimum_wage(get_url) -> list[dict]:
    """Salário mínimo nominal em vigor em cada mês (R$), série SGS 1619."""
    data = get_url(BCB_MIN_WAGE)
    if not isinstance(data, list) or len(data) < 12:
        raise FetchError("unexpected answer from Banco Central (SGS 1619)")
    out = []
    for item in data:
        day, month, year = item["data"].split("/")
        if day != "01" or len(year) != 4:
            raise FetchError(f"SGS 1619: unexpected date {item['data']}")
        value = str(item["valor"]).strip()
        if float(value) <= 0:
            raise FetchError(f"SGS 1619: invalid value {value}")
        out.append({"month": f"{year}-{month}", "value": value})
    return out


def icp(get_url) -> list[dict]:
    """ICP 2021 (Banco Mundial): PPPs and per-capita household spending."""
    url = (
        f"{WORLD_BANK}/country/{';'.join(ICP_COUNTRIES)}"
        f"/series/{';'.join(ICP_SERIES)}"
        f"/classification/{';'.join(ICP_MEASURES)}"
        "/time/all?format=json&per_page=5000"
    )
    data = get_url(url)
    if not isinstance(data, dict) or "source" not in data:
        raise FetchError("unexpected answer from the World Bank API")
    if int(data.get("pages", 1)) != 1:
        raise FetchError("World Bank answer has more than one page")
    source = data["source"]
    if isinstance(source, list):
        source = source[0]
    out = []
    for item in source.get("data", []):
        dims = {v["concept"]: v["id"] for v in item["variable"]}
        value = item.get("value")
        if value is None:
            continue
        year = dims["Time"].removeprefix("YR")
        if not year.isdigit():
            raise FetchError(f"ICP: unexpected period {dims['Time']}")
        float(value)
        out.append(
            {
                "country": dims["Country"],
                "series": dims["Series"],
                "measure": dims["Classification"],
                "year": year,
                "value": repr(float(value)),
            }
        )
    if not out:
        raise FetchError("ICP: no values in the answer")
    return out


def uf_mesh(get_url) -> str:
    """IBGE outline of the 27 UFs, as compact GeoJSON text (one UF per line).

    Coordinates are rounded to 4 decimals (about 10 m) and every geometry is
    stored as a MultiPolygon, so the same download always gives the same text.
    """
    data = get_url(IBGE_MESH)
    if not isinstance(data, dict) or data.get("type") != "FeatureCollection":
        raise FetchError("IBGE malhas: unexpected answer")
    features = []
    for item in data.get("features", []):
        code = str(item["properties"]["codarea"])
        geom = item["geometry"]
        if geom["type"] == "Polygon":
            polygons = [geom["coordinates"]]
        elif geom["type"] == "MultiPolygon":
            polygons = geom["coordinates"]
        else:
            raise FetchError(f"IBGE malhas: UF {code} has a {geom['type']}")
        out = []
        for polygon in polygons:
            rings = []
            for ring in polygon:
                points = [[round(float(p[0]), 4), round(float(p[1]), 4)] for p in ring]
                if len(points) < 4:
                    raise FetchError(f"IBGE malhas: UF {code} has a broken ring")
                for lon, lat in points:
                    if not (-75 < lon < -28 and -35 < lat < 6):
                        raise FetchError(f"IBGE malhas: UF {code} outside Brazil")
                rings.append(points)
            out.append(rings)
        features.append(
            {
                "type": "Feature",
                "properties": {"codarea": code},
                "geometry": {"type": "MultiPolygon", "coordinates": out},
            }
        )
    codes = sorted(f["properties"]["codarea"] for f in features)
    if codes != sorted(UF_CODES):
        raise FetchError(f"IBGE malhas: expected the 27 UFs, got {codes}")
    features.sort(key=lambda f: int(f["properties"]["codarea"]))
    lines = ",\n".join(json.dumps(f, separators=(",", ":")) for f in features)
    return '{"type":"FeatureCollection","features":[\n' + lines + "\n]}\n"


def read_csv(path: Path) -> list[dict]:
    if not path.exists():
        return []
    with path.open(encoding="utf-8") as fh:
        return list(csv.DictReader(fh))


def to_csv(records: list[dict], fields: list[str], sort_key=None) -> str:
    if sort_key is None:

        def sort_key(r):
            return (int(r["area_code"]), r[fields[1]], r.get("category", ""))

    ordered = sorted(records, key=sort_key)
    buf = io.StringIO()
    writer = csv.DictWriter(buf, fieldnames=fields, lineterminator="\n")
    writer.writeheader()
    for r in ordered:
        writer.writerow({f: r[f] for f in fields})
    return buf.getvalue()


def compare(old: list[dict], new: list[dict], key_fields: list[str], name: str):
    """Return (added, revised) and fail if an old observation is missing."""
    old_map = {tuple(r[k] for k in key_fields): r["value"] for r in old}
    new_map = {tuple(r[k] for k in key_fields): r["value"] for r in new}
    if len(new_map) != len(new):
        raise FetchError(f"{name}: duplicate observations in the download")
    gone = sorted(set(old_map) - set(new_map))
    if gone:
        raise FetchError(
            f"{name}: {len(gone)} observations disappeared, e.g. {gone[:3]}"
        )
    added = sorted(set(new_map) - set(old_map))
    revised = sorted(k for k in old_map if old_map[k] != new_map[k])
    return added, revised


def plan(
    get: Getter, raw: Path = RAW, get_url=None
) -> tuple[dict[Path, str], list[str], set[str]]:
    """Download everything and return (files to write, change notes, sources).

    Nothing is written here, so any failure leaves data/raw untouched.
    """
    writes: dict[Path, str] = {}
    notes: list[str] = []
    changed_sources: set[str] = set()

    def stage(path, old, new, keys, fields, source, label, sort_key=None):
        added, revised = compare(old, new, keys, label)
        content = to_csv(new, fields, sort_key)
        current = path.read_text(encoding="utf-8") if path.exists() else None
        if current != content:
            writes[path] = content
            if added or revised:
                changed_sources.add(source)
                notes.append(f"{label}: {len(added)} new, {len(revised)} revised")

    ipca_fields = ["area_code", "period", "value", "category"]
    for cat in IPCA_CATEGORIES:
        path = raw / "ipca" / f"t7060_v69_c{cat}.csv"
        stage(
            path,
            read_csv(path),
            ipca_december(get, cat),
            ["area_code", "period", "category"],
            ipca_fields,
            "ipca_7060",
            f"IPCA 7060 subitem {cat}",
        )

    path = raw / "ipca" / "t1419_t7060_v66_frango_brasil.csv"
    old = read_csv(path)
    kept = [r for r in old if int(r["period"][:4]) < 2020]  # table 1419, closed
    stage(
        path,
        old,
        kept + chicken_weights(get),
        ["area_code", "period", "category"],
        ipca_fields,
        "ipca_7060",
        "IPCA chicken weights",
    )

    path = raw / "pnadc" / "t7531_v10824_total.csv"
    income = [
        {"area_code": r["area_code"], "year": r["period"], "value": r["value"]}
        for r in pnadc_income(get)
    ]
    stage(
        path,
        read_csv(path),
        income,
        ["area_code", "year"],
        ["area_code", "year", "value"],
        "pnadc_7531",
        "PNAD Contínua 7531",
    )

    path = raw / "pnadc" / "t7531_v10824_decis.csv"
    deciles = [
        {
            "area_code": r["area_code"],
            "year": r["period"],
            "category": r["category"],
            "value": r["value"],
        }
        for r in pnadc_deciles(get)
    ]
    stage(
        path,
        read_csv(path),
        deciles,
        ["area_code", "year", "category"],
        ["area_code", "year", "category", "value"],
        "pnadc_7531",
        "PNAD Contínua 7531 (décimos de renda)",
    )

    for table, variable, label in (
        ("5436", "5933", "rendimento habitual de todos os trabalhos"),
        ("6371", "8190", "horas habituais em todos os trabalhos"),
    ):
        path = raw / "pnadc" / f"t{table}_v{variable}_trimestral.csv"
        quarterly = [
            {"area_code": r["area_code"], "period": r["period"], "value": r["value"]}
            for r in pnadc_quarterly(get, table, variable)
        ]
        stage(
            path,
            read_csv(path),
            quarterly,
            ["area_code", "period"],
            ["area_code", "period", "value"],
            f"pnadc_{table}",
            f"PNAD Contínua {table} ({label})",
        )

    if get_url is not None:
        # Banco Central and Banco Mundial are separate services: if one of them
        # is down, its file stays as it is and the IBGE update still goes on.
        try:
            wage = minimum_wage(get_url)
        except (FetchError, ValueError, KeyError, TypeError) as exc:
            wage = None
            notes.append(f"AVISO: salário mínimo não atualizado ({exc})")
        try:
            icp_rows = icp(get_url)
        except (FetchError, ValueError, KeyError, TypeError) as exc:
            icp_rows = None
            notes.append(f"AVISO: Banco Mundial não atualizado ({exc})")

    if get_url is not None and wage is not None:
        path = raw / "bcb" / "sgs1619_salario_minimo.csv"
        stage(
            path,
            read_csv(path),
            wage,
            ["month"],
            ["month", "value"],
            "bcb_1619",
            "Salário mínimo (BCB 1619)",
            sort_key=lambda r: r["month"],
        )

    if get_url is not None and icp_rows is not None:
        path = raw / "worldbank" / "icp2021.csv"
        fields = ["country", "series", "measure", "year", "value"]
        stage(
            path,
            read_csv(path),
            icp_rows,
            fields[:4],
            fields,
            "worldbank_icp2021",
            "Banco Mundial ICP 2021",
            sort_key=lambda r: tuple(r[f] for f in fields[:4]),
        )

    if get_url is not None:
        try:
            mesh = uf_mesh(get_url)
        except (FetchError, ValueError, KeyError, TypeError) as exc:
            mesh = None
            notes.append(f"AVISO: malha das UFs não atualizada ({exc})")
        if mesh is not None:
            path = raw / "ibge" / "malha_uf_minima.geojson"
            current = path.read_text(encoding="utf-8") if path.exists() else None
            if current != mesh:
                writes[path] = mesh
                changed_sources.add("ibge_malhas")
                notes.append("Malha das UFs (IBGE): atualizada")
    return writes, notes, changed_sources


def today_brasilia() -> str:
    return (datetime.now(UTC) - timedelta(hours=3)).date().isoformat()


def apply(writes, changed_sources, raw: Path = RAW, today: str | None = None):
    for path, content in writes.items():
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(content, encoding="utf-8")
    if changed_sources:
        manifest_path = raw / "manifest.json"
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        for source in sorted(changed_sources):
            manifest["retrieved_at"][source] = today or today_brasilia()
        manifest_path.write_text(
            json.dumps(manifest, indent=1, sort_keys=True) + "\n", encoding="utf-8"
        )


def main() -> int:
    try:
        writes, notes, changed = plan(http_get, get_url=http_get_url)
    except (FetchError, ValueError, KeyError, TypeError) as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        print("Nothing was written; the current data stays as it is.", file=sys.stderr)
        return 1
    apply(writes, changed)
    summary = "\n".join(f"- {n}" for n in notes) or "- no new data"
    print(summary)
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as fh:
            fh.write(
                "### Dados (IBGE, Banco Central, Banco Mundial)\n" + summary + "\n"
            )
    return 0


if __name__ == "__main__":
    sys.exit(main())
