import { useQuery } from "@tanstack/react-query";
import { apiClient } from "./client";
import type { Protein } from "@/lib/calc";

export type PriceMethod = "capital_area" | "regional_average" | "national";

export interface StateInfo {
  uf: string;
  name: string;
  region: string | null;
  ipca_area: { code: string; name: string } | null;
}

export interface Source {
  id: string;
  provider: string;
  dataset: string;
  variable: string;
  geography: string;
  period: string;
  url: string;
  retrieved_at: string;
}

export interface Meta {
  methodology_version: string;
  years: number[];
  proteins: Protein[];
  price_base: string;
  sources: Source[];
  ipca_areas: Record<string, { name: string; region: string }>;
  states: StateInfo[];
}

export interface PriceBasis {
  methods: PriceMethod[];
  status: "normalized" | "estimated";
}

export interface ProteinComparison {
  protein: Protein;
  income_change_pct: number;
  price_change_pct: number;
  pp_change_pct: number;
  pp_ratio: number;
  base_equivalent_factor: number;
  price_basis: PriceBasis;
}

export interface StateComparison {
  uf: string;
  name: string;
  base_year: number;
  target_year: number;
  income_base: number;
  income_target: number;
  proteins: ProteinComparison[];
}

export interface SeriesRow {
  year: number;
  income: number;
  income_index: number;
  proteins: Record<
    Protein,
    {
      price_index: number;
      pp_index: number;
      variation_pct: number;
      method: PriceMethod;
      areas: string[];
    }
  >;
}

export interface StateSeries extends StateInfo {
  base_year: number;
  rows: SeriesRow[];
}

export interface RankingRow {
  uf: string;
  name: string;
  region: string;
  income_change_pct: number;
  price_change_pct: number;
  pp_change_pct: number;
  price_basis: PriceBasis;
}

export function useMeta() {
  return useQuery({
    queryKey: ["meta"],
    queryFn: () => apiClient.fetch<Meta>("/api/v1/meta"),
    staleTime: Infinity,
  });
}

export function useStateComparison(uf: string, base: number, target: number) {
  return useQuery({
    queryKey: ["comparison", uf, base, target],
    queryFn: () =>
      apiClient.fetch<StateComparison>(`/api/v1/states/${uf}/comparison`, {
        params: { base_year: base, target_year: target },
      }),
  });
}

export function useStateSeries(uf: string, base: number) {
  return useQuery({
    queryKey: ["series", uf, base],
    queryFn: () =>
      apiClient.fetch<StateSeries>(`/api/v1/states/${uf}/series`, {
        params: { base_year: base },
      }),
  });
}

export function useRanking(protein: Protein, base: number, target: number) {
  return useQuery({
    queryKey: ["ranking", protein, base, target],
    queryFn: () =>
      apiClient.fetch<{ states: RankingRow[] }>("/api/v1/ranking", {
        params: { protein, base_year: base, target_year: target },
      }),
  });
}

export interface DecileRow {
  decile: number;
  income_base: number;
  income_target: number;
  income_change_pct: number;
  pp_change_pct: Record<Protein, number>;
}

export interface DecilesResponse {
  uf: string;
  name: string;
  base_year: number;
  target_year: number;
  price_change_pct: Record<Protein, number>;
  deciles: DecileRow[];
}

export interface MinimumWageRow {
  year: number;
  minimum_wage: number;
  income: number;
  wage_pp_index: Record<Protein, number>;
  income_pp_index: Record<Protein, number>;
}

export interface MinimumWageResponse {
  uf: string;
  name: string;
  base_year: number;
  latest: { month: string; value: number };
  rows: MinimumWageRow[];
}

export interface ProteinContent {
  grams_per_unit: number;
  unit: string;
  food: string;
  estimated: boolean;
}

export interface TodayResponse {
  uf: string;
  name: string;
  work_period: string;
  work: { earnings: number; weekly_hours: number; hourly: number };
  minimum_wage: { month: string; value: number };
  protein_content: Record<Protein, ProteinContent>;
}

export interface CountryRow {
  code: string;
  name_pt: string;
  name_en: string;
  meat: number | null;
  dairy_eggs: number | null;
}

export interface CountriesResponse {
  status: "estimated";
  years: number[];
  by_year: Record<string, CountryRow[]>;
}

export function useDeciles(uf: string, base: number, target: number) {
  return useQuery({
    queryKey: ["deciles", uf, base, target],
    queryFn: () =>
      apiClient.fetch<DecilesResponse>(`/api/v1/states/${uf}/deciles`, {
        params: { base_year: base, target_year: target },
      }),
  });
}

export function useMinimumWage(uf: string, base: number) {
  return useQuery({
    queryKey: ["minimum-wage", uf, base],
    queryFn: () =>
      apiClient.fetch<MinimumWageResponse>(`/api/v1/states/${uf}/minimum-wage`, {
        params: { base_year: base },
      }),
  });
}

export function useToday(uf: string) {
  return useQuery({
    queryKey: ["today", uf],
    queryFn: () => apiClient.fetch<TodayResponse>(`/api/v1/states/${uf}/today`),
  });
}

export function useCountries() {
  return useQuery({
    queryKey: ["countries"],
    queryFn: () => apiClient.fetch<CountriesResponse>("/api/v1/countries"),
    staleTime: Infinity,
  });
}

export interface BrazilMap {
  view_box: [number, number, number, number];
  states: Record<string, { d: string; label: [number, number] }>;
}

export function useBrazilMap() {
  return useQuery({
    queryKey: ["map"],
    queryFn: () => apiClient.fetch<BrazilMap>("/api/v1/map"),
    staleTime: Infinity,
    retry: false,
  });
}
