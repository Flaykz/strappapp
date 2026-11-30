import type { Strip } from './planner.ts';

/** Above this many offset pairs summed over the consecutive lines of a pass (the DP cost), alignment is skipped (everything stays at 0). */
const MAX_TOTAL_PAIRS = 2_000_000;

type Score = { gain: number; sum: number };
const better = (a: Score, b: Score) => a.gain > b.gain || (a.gain === b.gain && a.sum < b.sum);

/** Positions of the vertical cuts of a line, from its start. */
const endsOf = (strip: Strip) => strip.segments.map(seg => seg.x + seg.length);

/**
 * Start offset of each line of a pass (in [0, boardLength - strip.length]) maximising the number of vertical cuts
 * shared by consecutive lines (same absolute x: one cutter stroke). Exact dynamic programming, offset as the state.
 * Ties: smallest sum of offsets, then smallest offsets for the first lines. Without any gain, every offset is 0.
 */
export function alignOffsets(strips: Strip[], boardLength: number): number[] {
  const n = strips.length;
  const zeros = strips.map(() => 0);
  if (n < 2) return zeros;
  const maxOffset = strips.map(s => Math.max(0, Math.floor(boardLength - s.length + 1e-8)));
  let pairs = 0;
  for (let i = 0; i + 1 < n; i++) pairs += (maxOffset[i] + 1) * (maxOffset[i + 1] + 1);
  if (pairs > MAX_TOTAL_PAIRS) return zeros;
  // shared[i]: for line i at offset o and line i+1 at offset o2, the number of equal cuts depends on d = o2 - o only.
  const shared = Array.from({ length: n - 1 }, (_, i) => {
    const byDelta = new Map<number, number>();
    for (const e of endsOf(strips[i])) for (const f of endsOf(strips[i + 1])) byDelta.set(e - f, (byDelta.get(e - f) ?? 0) + 1);
    return byDelta;
  });
  // best[i][o]: best score of lines i..n-1 when line i starts at o.
  const best: Score[][] = Array.from({ length: n }, () => []);
  for (let o = 0; o <= maxOffset[n - 1]; o++) best[n - 1][o] = { gain: 0, sum: o };
  for (let i = n - 2; i >= 0; i--) {
    for (let o = 0; o <= maxOffset[i]; o++) {
      let top: Score | null = null;
      for (let o2 = 0; o2 <= maxOffset[i + 1]; o2++) {
        const next = best[i + 1][o2];
        const candidate = { gain: next.gain + (shared[i].get(o2 - o) ?? 0), sum: next.sum + o };
        if (!top || better(candidate, top)) top = candidate;
      }
      best[i][o] = top!;
    }
  }
  const offsets: number[] = [];
  let target: Score | null = null;
  for (let o = 0; o <= maxOffset[0]; o++) if (!target || better(best[0][o], target)) { target = best[0][o]; offsets[0] = o; }
  for (let i = 1; i < n; i++) {
    const previous = offsets[i - 1], wanted = best[i - 1][previous];
    for (let o2 = 0; o2 <= maxOffset[i]; o2++) {
      const next = best[i][o2];
      if (next.gain + (shared[i - 1].get(o2 - previous) ?? 0) === wanted.gain && next.sum + previous === wanted.sum) { offsets[i] = o2; break; }
    }
  }
  return offsets;
}
