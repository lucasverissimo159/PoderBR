from fastapi import APIRouter, Depends, Query, Request

from app.core.security import limiter
from app.services.states import StateDataset, get_dataset

router = APIRouter()

DEFAULT_BASE = 2012
DEFAULT_TARGET = 2025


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
    base_year: int = Query(DEFAULT_BASE),
    ds: StateDataset = Depends(get_dataset),
):
    """Yearly income, protein price index and purchasing power (base year = 100)."""
    return ds.series(uf, base_year)


@router.get("/states/{uf}/comparison")
@limiter.limit("120/minute")
def get_state_comparison(
    request: Request,
    uf: str,
    base_year: int = Query(DEFAULT_BASE),
    target_year: int = Query(DEFAULT_TARGET),
    ds: StateDataset = Depends(get_dataset),
):
    """Change in purchasing power for each protein between two years."""
    return ds.state_comparison(uf, base_year, target_year)


@router.get("/ranking")
@limiter.limit("120/minute")
def get_ranking(
    request: Request,
    protein: str = Query("beef"),
    base_year: int = Query(DEFAULT_BASE),
    target_year: int = Query(DEFAULT_TARGET),
    ds: StateDataset = Depends(get_dataset),
):
    """All 27 states ranked by change in purchasing power for one protein."""
    return {
        "protein": protein,
        "base_year": base_year,
        "target_year": target_year,
        "states": ds.ranking(protein, base_year, target_year),
    }
