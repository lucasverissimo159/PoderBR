from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_meta_lists_states_and_sources():
    r = client.get("/api/v1/meta")
    assert r.status_code == 200
    body = r.json()
    assert body["years"][0] == 2012 and body["years"][-1] == 2025
    assert len([s for s in body["states"] if s["uf"] != "BR"]) == 27
    assert {s["id"] for s in body["sources"]} >= {"pnadc_7531", "ipca_7060"}


def test_state_series_rebased():
    r = client.get("/api/v1/states/sp/series", params={"base_year": 2015})
    assert r.status_code == 200
    rows = {row["year"]: row for row in r.json()["rows"]}
    assert rows[2015]["income_index"] == 100
    assert rows[2015]["proteins"]["beef"]["pp_index"] == 100


def test_state_comparison():
    r = client.get(
        "/api/v1/states/MG/comparison",
        params={"base_year": 2012, "target_year": 2025},
    )
    assert r.status_code == 200
    body = r.json()
    assert [p["protein"] for p in body["proteins"]] == [
        "beef",
        "pork",
        "chicken",
        "eggs",
    ]


def test_ranking_and_errors():
    r = client.get("/api/v1/ranking", params={"protein": "eggs"})
    assert r.status_code == 200
    assert len(r.json()["states"]) == 27
    assert client.get("/api/v1/states/ZZ/series").status_code == 404
    bad = client.get("/api/v1/ranking", params={"protein": "fish"})
    assert bad.status_code == 400
    assert client.get("/api/v1/states/SP/series?base_year=1990").status_code == 400


def test_new_indicator_endpoints():
    r = client.get("/api/v1/states/rj/deciles", params={"base_year": 2015})
    assert r.status_code == 200
    assert len(r.json()["deciles"]) == 10

    r = client.get("/api/v1/states/RJ/minimum-wage")
    assert r.status_code == 200
    assert r.json()["rows"][0]["wage_pp_index"]["eggs"] == 100

    r = client.get("/api/v1/states/AM/today")
    assert r.status_code == 200
    body = r.json()
    assert body["work"]["hourly"] > 0 and body["minimum_wage"]["value"] > 0

    r = client.get("/api/v1/countries")
    assert r.status_code == 200 and r.json()["status"] == "estimated"

    assert client.get("/api/v1/states/XX/deciles").status_code == 404
    assert (
        client.get("/api/v1/states/SP/minimum-wage", params={"base_year": 1990})
    ).status_code in (400, 422)


def test_map_endpoint_returns_svg_paths():
    r = client.get("/api/v1/map")
    assert r.status_code == 200
    body = r.json()
    assert len(body["states"]) == 27
    assert body["states"]["SP"]["d"].startswith("M")
