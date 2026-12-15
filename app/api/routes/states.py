from fastapi import APIRouter, Depends, Query, Request

from app.core.security import limiter
from app.services.states import StateDataset, get_dataset

router = APIRouter()

# None means "first year" (base) or "latest year" (target) of the dataset, so the
# defaults follow the data when the automatic update adds a new year.


@router.get("/meta")
@limiter.limit("120/minute")
def get_meta(request: Request, ds: StateDataset = Depends(get_dataset)):
    """States, years, proteins and sources covered by the dataset."""
    return ds.meta()


@router.get("/states/{uf}/series")
@limiter.limit("120/minute")
def get_state_series(
    request: Request,
    uf: str,
    base_year: int | None = Query(None),
    ds: StateDataset = Depends(get_dataset),
):
    """Yearly income, protein price index and purchasing power (base year = 100)."""
    return ds.series(uf, base_year or ds.years[0])


@router.get("/states/{uf}/comparison")
@limiter.limit("120/minute")
def get_state_comparison(
    request: Request,
    uf: str,
    base_year: int | None = Query(None),
    target_year: int | None = Query(None),
    ds: StateDataset = Depends(get_dataset),
):
    """Change in purchasing power for each protein between two years."""
    return ds.state_comparison(
        uf, base_year or ds.years[0], target_year or ds.years[-1]
    )


@router.get("/ranking")
@limiter.limit("120/minute")
def get_ranking(
    request: Request,
    protein: str = Query("beef"),
    base_year: int | None = Query(None),
    target_year: int | None = Query(None),
    ds: StateDataset = Depends(get_dataset),
):
    """All 27 states ranked by change in purchasing power for one protein."""
    base_year = base_year or ds.years[0]
    target_year = target_year or ds.years[-1]
    return {
        "protein": protein,
        "base_year": base_year,
        "target_year": target_year,
        "states": ds.ranking(protein, base_year, target_year),
    }


@router.get("/states/{uf}/deciles")
@limiter.limit("120/minute")
def get_state_deciles(
    request: Request,
    uf: str,
    base_year: int | None = Query(None),
    target_year: int | None = Query(None),
    ds: StateDataset = Depends(get_dataset),
):
    """Change in purchasing power for each tenth of the population by income."""
    return ds.deciles(uf, base_year or ds.years[0], target_year or ds.years[-1])


@router.get("/states/{uf}/minimum-wage")
@limiter.limit("120/minute")
def get_state_minimum_wage(
    request: Request,
    uf: str,
    base_year: int | None = Query(None),
    ds: StateDataset = Depends(get_dataset),
):
    """Minimum wage and average income purchasing power (base year = 100)."""
    return ds.minimum_wage(uf, base_year or ds.years[0])


@router.get("/states/{uf}/today")
@limiter.limit("120/minute")
def get_state_today(request: Request, uf: str, ds: StateDataset = Depends(get_dataset)):
    """Hourly earnings, minimum wage and protein content for price-based figures."""
    return ds.today(uf)


@router.get("/countries")
@limiter.limit("120/minute")
def get_countries(request: Request, ds: StateDataset = Depends(get_dataset)):
    """Estimate: meat and milk/cheese/eggs affordability by country (Brazil = 100)."""
    return ds.countries()


@router.get("/map")
@limiter.limit("120/minute")
def get_map(request: Request, ds: StateDataset = Depends(get_dataset)):
    """SVG paths of the 27 UFs drawn from the IBGE outline (equirectangular)."""
    return ds.brazil_map()
