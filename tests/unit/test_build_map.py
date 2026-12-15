"""The map drawn from the IBGE outline of the UFs (scripts/build_dataset.py)."""

import importlib.util
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location(
    "build_dataset", ROOT / "scripts" / "build_dataset.py"
)
build = importlib.util.module_from_spec(spec)
spec.loader.exec_module(build)


def _mesh(path: Path) -> None:
    """One square per UF on a 7-column grid, plus a small island for RJ."""
    features = []
    for i, (code, uf, *_rest) in enumerate(build.STATES):
        lon, lat = -70 + 3 * (i % 7), 4 - 3 * (i // 7)
        polygons = [
            [
                [
                    [lon, lat],
                    [lon + 2, lat],
                    [lon + 2, lat - 2],
                    [lon, lat - 2],
                    [lon, lat],
                ]
            ]
        ]
        if uf == "RJ":
            polygons.append([[[-30, -20], [-29.9, -20], [-29.9, -20.1], [-30, -20]]])
        features.append(
            {
                "type": "Feature",
                "properties": {"codarea": str(code)},
                "geometry": {"type": "MultiPolygon", "coordinates": polygons},
            }
        )
    path.write_text(json.dumps({"type": "FeatureCollection", "features": features}))


def test_map_has_a_path_and_a_label_for_each_uf(tmp_path, monkeypatch):
    mesh = tmp_path / "malha.geojson"
    _mesh(mesh)
    monkeypatch.setattr(build, "MESH", mesh)
    block = build.map_block()
    assert sorted(block["states"]) == sorted(uf for _, uf, *_ in build.STATES)
    _, _, width, height = block["view_box"]
    assert width == 1000
    for uf, shape in block["states"].items():
        assert re.fullmatch(r"(M[-\d.,L]+Z)+", shape["d"]), uf
        x, y = shape["label"]
        assert 0 <= x <= width and 0 <= y <= height
    # the island is a second subpath; the label stays on the main square
    rj = block["states"]["RJ"]
    assert rj["d"].count("M") == 2
    assert rj["label"][0] < width * 0.8


def test_map_keeps_north_up_and_proportions(tmp_path, monkeypatch):
    mesh = tmp_path / "malha.geojson"
    _mesh(mesh)
    monkeypatch.setattr(build, "MESH", mesh)
    states = build.map_block()["states"]
    # Roraima (row 0) is drawn above Rio Grande do Sul (row 3)
    assert states["RR"]["label"][1] < states["RS"]["label"][1]
    # squares of 2° keep width/height = cos(15°) after projection
    nums = [float(n) for n in re.findall(r"-?\d+\.?\d*", states["SP"]["d"])]
    xs, ys = nums[0::2], nums[1::2]
    ratio = (max(xs) - min(xs)) / (max(ys) - min(ys))
    assert abs(ratio - 0.966) < 0.01


def test_no_outline_means_no_map(tmp_path, monkeypatch):
    monkeypatch.setattr(build, "MESH", tmp_path / "missing.geojson")
    assert build.map_block() is None
