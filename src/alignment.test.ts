import test from 'node:test';
import assert from 'node:assert/strict';
import { alignOffsets } from './alignment.ts';
import { plan, type Protocol, type Strip } from './planner.ts';

const stripOf = (lengths: number[]): Strip => {
  let x = 0;
  const segments = lengths.map(length => { const seg = { x, length, pieces: [] }; x += length; return seg; });
  return { length: x, pieces: [], segments };
};

/** Deterministic PRNG (mulberry32). */
const rng = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const gainOf = (strips: Strip[], offsets: number[]) => {
  let gain = 0;
  for (let i = 0; i + 1 < strips.length; i++)
    for (const a of strips[i].segments) for (const b of strips[i + 1].segments)
      if (offsets[i] + a.x + a.length === offsets[i + 1] + b.x + b.length) gain++;
  return gain;
};

/** Exhaustive search: max gain, then min sum of offsets, then lexicographically smallest offsets. */
function bruteForce(strips: Strip[], boardLength: number): number[] {
  const max = strips.map(s => boardLength - s.length);
  let best: { gain: number; sum: number; offsets: number[] } | null = null;
  const current: number[] = [];
  const walk = (i: number) => {
    if (i === strips.length) {
      const gain = gainOf(strips, current), sum = current.reduce((a, b) => a + b, 0);
      const lexLess = best !== null && current.some((v, k) => v !== best!.offsets[k] && v < best!.offsets[k] && current.slice(0, k).every((w, j) => w === best!.offsets[j]));
      if (!best || gain > best.gain || (gain === best.gain && (sum < best.sum || (sum === best.sum && lexLess)))) best = { gain, sum, offsets: [...current] };
      return;
    }
    for (let o = 0; o <= max[i]; o++) { current[i] = o; walk(i + 1); }
  };
  walk(0);
  return best!.offsets;
}

test('alignOffsets matches an exhaustive search (gain, smallest sum, lexicographic order)', () => {
  const random = rng(20240607);
  let withGain = 0;
  for (let c = 0; c < 300; c++) {
    const boardLength = 6 + Math.floor(random() * 10);
    const lines = 2 + Math.floor(random() * 3);
    const strips: Strip[] = [];
    for (let i = 0; i < lines; i++) {
      const lengths: number[] = [];
      let total = 0;
      const count = 1 + Math.floor(random() * 3);
      for (let k = 0; k < count; k++) {
        const length = 1 + Math.floor(random() * 6);
        if (total + length > boardLength) break;
        lengths.push(length); total += length;
      }
      strips.push(stripOf(lengths.length ? lengths : [1]));
    }
    const expected = bruteForce(strips, boardLength), actual = alignOffsets(strips, boardLength);
    assert.deepEqual(actual, expected, `case ${c}: ${strips.map(s => s.segments.map(g => g.length).join('+')).join(' / ')} on ${boardLength}`);
    if (gainOf(strips, expected) > 0) withGain++;
  }
  assert.ok(withGain > 50, 'the random cases must actually exercise alignment');
});

test('alignOffsets gives up fast on a huge board and keeps valid offsets', () => {
  const strips = Array.from({ length: 40 }, (_, i) => stripOf([100 + i, 200 + (i % 7), 150]));
  const start = performance.now();
  const offsets = alignOffsets(strips, 1000);
  assert.ok(performance.now() - start < 1000);
  assert.equal(offsets.length, strips.length);
  offsets.forEach((o, i) => { assert.ok(Number.isInteger(o) && o >= 0 && o + strips[i].length <= 1000); });
});

test('plan on a huge protocol (board 1000, many lines) completes quickly with valid offsets', () => {
  const p: Protocol = { sessions: 3, roll: 4, boardLength: 1000, boardWidth: 400, alignCuts: true, bands: Array.from({ length: 30 }, (_, i) => ({ id: String(i), name: `B${i}`, length: 90 + 7 * i, side: 'both' as const })) };
  const start = performance.now();
  const result = plan(p);
  assert.ok(performance.now() - start < 1000);
  assert.deepEqual(result.errors, []);
  assert.ok(result.pages.some(page => page.length > 10));
  for (const page of result.pages) for (const pl of page) assert.ok(Number.isInteger(pl.x) && pl.x >= 0 && pl.x + pl.strip.length <= p.boardLength);
});
