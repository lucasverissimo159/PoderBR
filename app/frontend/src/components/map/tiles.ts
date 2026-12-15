/**
 * Tile map of Brazil: one equal square per state, placed close to its real
 * position as [column, row]. Equal squares keep small states visible.
 */
export const TILES: Record<string, [number, number]> = {
  RR: [1, 0],
  AP: [3, 0],
  AM: [1, 1],
  PA: [2, 1],
  MA: [3, 1],
  CE: [4, 1],
  RN: [5, 1],
  AC: [0, 2],
  RO: [1, 2],
  MT: [2, 2],
  TO: [3, 2],
  PI: [4, 2],
  PB: [5, 2],
  MS: [1, 3],
  GO: [2, 3],
  DF: [3, 3],
  BA: [4, 3],
  PE: [5, 3],
  PR: [1, 4],
  SP: [2, 4],
  MG: [3, 4],
  ES: [4, 4],
  AL: [5, 4],
  SC: [1, 5],
  RJ: [3, 5],
  SE: [5, 5],
  RS: [1, 6],
};

const GREENS = ["#d1fae5", "#a7f3d0", "#34d399", "#059669", "#065f46"];
const REDS = ["#fee2e2", "#fecaca", "#f87171", "#dc2626", "#991b1b"];

function step(value: number, maxAbs: number): number {
  const share = Math.min(1, Math.abs(value) / Math.max(maxAbs, 1));
  return Math.min(4, Math.floor(share * 5));
}

/** Diverging color: red when purchasing power fell, green when it rose. */
export function tileColor(value: number, maxAbs: number): string {
  return (value >= 0 ? GREENS : REDS)[step(value, maxAbs)];
}

export function tileTextColor(value: number, maxAbs: number): string {
  return step(value, maxAbs) >= 3 ? "#ffffff" : "#0f172a";
}
