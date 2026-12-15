import { Link } from "react-router-dom";
import type { BrazilMap, RankingRow } from "@/api/states";
import { formatPct } from "@/lib/calc";
import { useTheme } from "@/theme/useTheme";
import { TILES, tileColor, tileTextColor } from "./tiles";

interface MapProps {
  rows: RankingRow[];
  base: number;
  target: number;
  locale: string;
  ariaLabel: string;
}

// Small states get a smaller label so it stays inside (or close to) the shape.
const SMALL = new Set(["DF", "SE", "AL", "PB", "RN", "ES", "RJ", "PE"]);

function scale(rows: RankingRow[]) {
  return Math.max(1, ...rows.map((r) => Math.abs(r.pp_change_pct)));
}

function href(uf: string, base: number, target: number) {
  return `/?uf=${uf}&base=${base}&target=${target}`;
}

/** Real outline of the 27 UFs (IBGE), colored by the change in purchasing power. */
export function OutlineMap({ map, rows, base, target, locale, ariaLabel }: MapProps & { map: BrazilMap }) {
  const { palette } = useTheme();
  const maxAbs = scale(rows);
  const byUf = Object.fromEntries(rows.map((r) => [r.uf, r]));
  const [x0, y0, w, h] = map.view_box;
  const drawn = Object.entries(map.states).filter(([uf]) => byUf[uf]);

  return (
    <svg
      viewBox={`${x0} ${y0} ${w} ${h}`}
      className="mx-auto block w-full max-w-2xl"
      role="group"
      aria-label={ariaLabel}
      data-testid="map"
      data-kind="outline"
    >
      {drawn.map(([uf, shape]) => {
        const row = byUf[uf];
        const value = row.pp_change_pct;
        const label = `${row.name}: ${formatPct(value, locale)}`;
        return (
          <Link key={uf} to={href(uf, base, target)} aria-label={label} className="map-state">
            <title>{label}</title>
            <path
              d={shape.d}
              fill={tileColor(value, maxAbs)}
              stroke={palette.mapOutline}
              strokeWidth={1.2}
              strokeLinejoin="round"
              fillRule="evenodd"
            />
          </Link>
        );
      })}
      {/* Dashed outline on top for states whose prices come from the region. */}
      {drawn
        .filter(([uf]) => byUf[uf].price_basis.status === "estimated")
        .map(([uf, shape]) => (
          <path
            key={`est-${uf}`}
            d={shape.d}
            fill="none"
            stroke={palette.estimatedStroke}
            strokeWidth={1.6}
            strokeDasharray="5 4"
            pointerEvents="none"
            aria-hidden="true"
          />
        ))}
      {drawn.map(([uf, shape]) => {
        const value = byUf[uf].pp_change_pct;
        const [x, y] = shape.label;
        return (
          <text
            key={`label-${uf}`}
            x={x}
            y={y}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={SMALL.has(uf) ? 11 : 16}
            fontWeight="700"
            fill={tileTextColor(value, maxAbs)}
            stroke={tileColor(value, maxAbs)}
            strokeWidth={3}
            strokeLinejoin="round"
            paintOrder="stroke"
            pointerEvents="none"
            aria-hidden="true"
          >
            {uf}
          </text>
        );
      })}
    </svg>
  );
}

const SIZE = 64;
const GAP = 6;
const COLS = Math.max(...Object.values(TILES).map(([c]) => c)) + 1;
const ROWS = Math.max(...Object.values(TILES).map(([, r]) => r)) + 1;

/** Fallback when the outline can't be loaded: one equal square per state. */
export function TileMap({ rows, base, target, locale, ariaLabel }: MapProps) {
  const { palette } = useTheme();
  const maxAbs = scale(rows);
  const byUf = Object.fromEntries(rows.map((r) => [r.uf, r]));
  return (
    <svg
      viewBox={`0 0 ${COLS * (SIZE + GAP)} ${ROWS * (SIZE + GAP)}`}
      className="mx-auto block w-full max-w-xl"
      role="group"
      aria-label={ariaLabel}
      data-testid="map"
      data-kind="tiles"
    >
      {Object.entries(TILES).map(([uf, [c, r]]) => {
        const row = byUf[uf];
        if (!row) return null;
        const x = c * (SIZE + GAP);
        const y = r * (SIZE + GAP);
        const value = row.pp_change_pct;
        const estimated = row.price_basis.status === "estimated";
        const label = `${row.name}: ${formatPct(value, locale)}`;
        const fg = tileTextColor(value, maxAbs);
        return (
          <Link key={uf} to={href(uf, base, target)} aria-label={label} className="map-state">
            <title>{label}</title>
            <rect
              x={x}
              y={y}
              width={SIZE}
              height={SIZE}
              rx={8}
              fill={tileColor(value, maxAbs)}
              stroke={estimated ? palette.estimatedStroke : palette.mapTileStroke}
              strokeDasharray={estimated ? "4 3" : undefined}
              strokeWidth={1.5}
            />
            <text x={x + SIZE / 2} y={y + 27} textAnchor="middle" fontSize="15" fontWeight="700" fill={fg}>
              {uf}
            </text>
            <text x={x + SIZE / 2} y={y + 46} textAnchor="middle" fontSize="11" fill={fg}>
              {formatPct(value, locale)}
            </text>
          </Link>
        );
      })}
    </svg>
  );
}
