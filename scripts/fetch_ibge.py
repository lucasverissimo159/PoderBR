"""Download the IBGE (SIDRA) series behind the PoderBR dataset.

Refreshes the raw snapshots in data/raw that scripts/build_dataset.py reads:

  pnadc/t7531_v10824_total.csv   PNAD Contínua anual, tabela 7531 (all years)
  ipca/t7060_v69_c<cat>.csv      IPCA tabela 7060, December of each year
  ipca/t1419_t7060_v66_frango_brasil.csv  January chicken weights; the
                                 2012-2019 rows (table 1419, closed) are kept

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


def read_csv(path: Path) -> list[dict]:
    with path.open(encoding="utf-8") as fh:
        return list(csv.DictReader(fh))


def to_csv(records: list[dict], fields: list[str]) -> str:
    ordered = sorted(
        records,
        key=lambda r: (int(r["area_code"]), r[fields[1]], r.get("category", "")),
    )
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


def plan(get: Getter, raw: Path = RAW) -> tuple[dict[Path, str], list[str], set[str]]:
    """Download everything and return (files to write, change notes, sources).

    Nothing is written here, so any failure leaves data/raw untouched.
    """
    writes: dict[Path, str] = {}
    notes: list[str] = []
    changed_sources: set[str] = set()

    def stage(path, old, new, keys, fields, source, label):
        added, revised = compare(old, new, keys, label)
        content = to_csv(new, fields)
        if path.read_text(encoding="utf-8") != content:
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
    return writes, notes, changed_sources


def today_brasilia() -> str:
    return (datetime.now(UTC) - timedelta(hours=3)).date().isoformat()


def apply(writes, changed_sources, raw: Path = RAW, today: str | None = None):
    for path, content in writes.items():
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
        writes, notes, changed = plan(http_get)
    except (FetchError, ValueError, KeyError) as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        print("Nothing was written; the current data stays as it is.", file=sys.stderr)
        return 1
    apply(writes, changed)
    summary = "\n".join(f"- {n}" for n in notes) or "- no new data from IBGE"
    print(summary)
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as fh:
            fh.write("### IBGE data\n" + summary + "\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
