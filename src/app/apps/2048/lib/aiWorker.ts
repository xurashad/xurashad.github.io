"use client";

import { getBestMove, getHintRecommendation } from "./ai";
import type { Direction, GameState, HintRecommendation } from "./types";

const WORKER_SOURCE = /* js */ `
const DIRECTIONS = ["up", "right", "down", "left"];
const FIB_SEQUENCE = [
  1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144, 233, 377, 610, 987, 1597, 2584, 4181,
  6765, 10946, 17711, 28657, 46368, 75025, 121393, 196418, 317811, 514229,
  832040,
];
const FIB_INDEX = new Map(FIB_SEQUENCE.map((val, idx) => [val, idx]));

function canValuesMerge(a, b, variant) {
  if (a <= 0 || b <= 0) return false;
  if (variant === "fibonacci") {
    if (a === 1 && b === 1) return true;
    const idxA = FIB_INDEX.get(a);
    const idxB = FIB_INDEX.get(b);
    if (idxA === undefined || idxB === undefined) return false;
    return Math.abs(idxA - idxB) === 1;
  }
  return a === b;
}

function tileRank(value, variant) {
  if (value <= 0) return -1;
  if (variant === "fibonacci") {
    const idx = FIB_INDEX.get(value);
    if (idx !== undefined) return idx;
    return Math.max(0, Math.round(Math.log(value) / Math.log(1.6180339887)));
  }
  return Math.max(0, Math.round(Math.log2(value)) - 1);
}

function boardToMatrix(tiles, gridSize) {
  const mat = new Array(gridSize * gridSize).fill(0);
  for (let i = 0; i < tiles.length; i++) {
    const t = tiles[i];
    mat[t.row * gridSize + t.col] = t.isObstacle ? -1 : t.value;
  }
  return mat;
}

function indexForLine(lineIdx, stepIdx, dir, size) {
  if (dir === "left") return lineIdx * size + stepIdx;
  if (dir === "right") return lineIdx * size + (size - 1 - stepIdx);
  if (dir === "up") return stepIdx * size + lineIdx;
  return (size - 1 - stepIdx) * size + lineIdx;
}

function simulateMoveMatrix(mat, size, dir, variant) {
  const nextMat = new Array(size * size).fill(0);
  let moved = false;
  let scoreDelta = 0;
  let mergeCount = 0;

  for (let lineIdx = 0; lineIdx < size; lineIdx++) {
    let cursor = 0;
    while (cursor < size) {
      const idx = indexForLine(lineIdx, cursor, dir, size);
      const val = mat[idx];
      if (val === -1) {
        nextMat[idx] = -1;
        cursor++;
        continue;
      }

      const segStart = cursor;
      const segVals = [];
      const segSrcPositions = [];
      while (cursor < size) {
        const cIdx = indexForLine(lineIdx, cursor, dir, size);
        const cVal = mat[cIdx];
        if (cVal === -1) break;
        if (cVal > 0) {
          segVals.push(cVal);
          segSrcPositions.push(cursor);
        }
        cursor++;
      }

      let writeOffset = 0;
      let i = 0;
      while (i < segVals.length) {
        const destStep = segStart + writeOffset;
        const destIdx = indexForLine(lineIdx, destStep, dir, size);
        const a = segVals[i];

        if (i + 1 < segVals.length && canValuesMerge(a, segVals[i + 1], variant)) {
          const merged = a + segVals[i + 1];
          nextMat[destIdx] = merged;
          scoreDelta += merged;
          mergeCount++;
          moved = true;
          i += 2;
        } else {
          if (segSrcPositions[i] !== destStep) moved = true;
          nextMat[destIdx] = a;
          i += 1;
        }
        writeOffset++;
      }
    }
  }

  return { nextMat, moved, scoreDelta, mergeCount, freesCells: mergeCount };
}

const SNAKE_TABLES = new Map();
function getSnakeTables(size) {
  const cached = SNAKE_TABLES.get(size);
  if (cached) return cached;
  const tables = [];
  const total = size * size;
  const makeBase = (transpose, flipX, flipY) => {
    const weights = new Array(total).fill(0);
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const rr = flipY ? size - 1 - r : r;
        const cc = flipX ? size - 1 - c : c;
        const sr = transpose ? cc : rr;
        const sc = transpose ? rr : cc;
        const snakePos = sr % 2 === 0 ? sr * size + sc : sr * size + (size - 1 - sc);
        weights[r * size + c] = Math.pow(1.42, total - 1 - snakePos);
      }
    }
    return weights;
  };
  for (const transpose of [false, true]) {
    for (const flipY of [false, true]) {
      for (const flipX of [false, true]) {
        tables.push(makeBase(transpose, flipX, flipY));
      }
    }
  }
  SNAKE_TABLES.set(size, tables);
  return tables;
}

function evaluateMatrix(mat, size, variant) {
  const tables = getSnakeTables(size);
  const snakeScores = new Array(tables.length).fill(0);
  const ranks = new Array(mat.length);

  let emptyCount = 0;
  let maxRank = 0;
  let maxIdx = 0;
  let smoothness = 0;
  let mergeBonus = 0;

  for (let i = 0; i < mat.length; i++) {
    const v = mat[i];
    if (v === 0) {
      emptyCount++;
      ranks[i] = 0;
      continue;
    }
    if (v < 0) {
      ranks[i] = -1;
      continue;
    }
    const r = tileRank(v, variant) + 1;
    ranks[i] = r;
    if (r > maxRank) {
      maxRank = r;
      maxIdx = i;
    }
    const rPow = r * r * 0.55 + r;
    for (let t = 0; t < tables.length; t++) {
      snakeScores[t] += rPow * tables[t][i];
    }
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const idx = r * size + c;
      const v = mat[idx];
      if (v <= 0) continue;
      const rk = ranks[idx];

      if (c + 1 < size) {
        const rightVal = mat[idx + 1];
        if (rightVal > 0) {
          smoothness -= Math.abs(rk - ranks[idx + 1]) * 2.2;
          if (canValuesMerge(v, rightVal, variant)) {
            mergeBonus += (Math.min(rk, ranks[idx + 1]) + 2) * 4.5;
          }
        }
      }
      if (r + 1 < size) {
        const downVal = mat[idx + size];
        if (downVal > 0) {
          smoothness -= Math.abs(rk - ranks[idx + size]) * 2.2;
          if (canValuesMerge(v, downVal, variant)) {
            mergeBonus += (Math.min(rk, ranks[idx + size]) + 2) * 4.5;
          }
        }
      }
    }
  }

  let bestSnake = snakeScores[0];
  for (let t = 1; t < snakeScores.length; t++) {
    if (snakeScores[t] > bestSnake) bestSnake = snakeScores[t];
  }

  const corners = [0, size - 1, size * (size - 1), size * size - 1];
  const cornerBonus = corners.indexOf(maxIdx) !== -1 ? maxRank * 24 : 0;
  const emptyBonus = emptyCount * 46 + (emptyCount === 0 ? -380 : 0);

  return bestSnake + emptyBonus + smoothness + mergeBonus + cornerBonus;
}

function getEmptyIndices(mat) {
  const res = [];
  for (let i = 0; i < mat.length; i++) {
    if (mat[i] === 0) res.push(i);
  }
  return res;
}

function expectimax(mat, size, variant, depth, isChanceNode) {
  if (depth <= 0) return evaluateMatrix(mat, size, variant);

  if (!isChanceNode) {
    let best = -Infinity;
    let anyMoved = false;
    for (let d = 0; d < DIRECTIONS.length; d++) {
      const sim = simulateMoveMatrix(mat, size, DIRECTIONS[d], variant);
      if (!sim.moved) continue;
      anyMoved = true;
      const val = sim.mergeCount * 8 + expectimax(sim.nextMat, size, variant, depth - 1, true);
      if (val > best) best = val;
    }
    return anyMoved ? best : -1000000;
  }

  const empties = getEmptyIndices(mat);
  if (empties.length === 0) return evaluateMatrix(mat, size, variant);

  const maxSamples = size >= 5 ? 4 : 6;
  let sampled = empties;
  if (empties.length > maxSamples) {
    sampled = [];
    const step = empties.length / maxSamples;
    for (let i = 0; i < maxSamples; i++) {
      sampled.push(empties[Math.floor(i * step)]);
    }
  }

  const primaryVal = variant === "fibonacci" ? 1 : 2;
  const secondaryVal = variant === "fibonacci" ? 2 : 4;
  const primaryProb = variant === "fibonacci" ? 0.8 : 0.9;
  const includeSecondary = depth >= 2 && sampled.length <= 4;

  let expectedSum = 0;
  for (let i = 0; i < sampled.length; i++) {
    const idx = sampled[i];
    mat[idx] = primaryVal;
    const primaryScore = expectimax(mat, size, variant, depth - 1, false);
    if (includeSecondary) {
      mat[idx] = secondaryVal;
      const secondaryScore = expectimax(mat, size, variant, depth - 1, false);
      expectedSum += primaryProb * primaryScore + (1 - primaryProb) * secondaryScore;
    } else {
      expectedSum += primaryScore;
    }
    mat[idx] = 0;
  }

  return expectedSum / sampled.length;
}

function chooseSearchDepth(size, emptyCount) {
  if (size === 3) return emptyCount <= 4 ? 4 : 3;
  if (size === 4) {
    if (emptyCount <= 4) return 4;
    if (emptyCount <= 9) return 3;
    return 2;
  }
  if (size === 5) return emptyCount <= 6 ? 3 : 2;
  return emptyCount <= 4 ? 3 : 2;
}

function findMaxTileIndex(mat) {
  let maxV = 0;
  let maxI = 0;
  for (let i = 0; i < mat.length; i++) {
    if (mat[i] > maxV) {
      maxV = mat[i];
      maxI = i;
    }
  }
  return maxI;
}

function describeMoveReason(sim, size, beforeMaxIdx, afterMaxIdx) {
  const parts = [];
  if (sim.mergeCount >= 2) {
    parts.push("chains " + sim.mergeCount + " merges (+" + sim.scoreDelta + ")");
  } else if (sim.mergeCount === 1) {
    parts.push("merges for +" + sim.scoreDelta);
  }
  if (sim.freesCells > 0) {
    parts.push("frees " + sim.freesCells + (sim.freesCells === 1 ? " cell" : " cells"));
  }
  const corners = [0, size - 1, size * (size - 1), size * size - 1];
  if (corners.indexOf(afterMaxIdx) !== -1) {
    parts.push(
      corners.indexOf(beforeMaxIdx) !== -1
        ? "keeps max tile anchored in corner"
        : "tucks max tile into corner"
    );
  }
  if (parts.length === 0) {
    parts.push("preserves smooth monotonic alignment");
  }
  const joined = parts.join(" & ");
  return joined.charAt(0).toUpperCase() + joined.slice(1) + ".";
}

function computeHint(payload) {
  if (payload.lost || (payload.won && !payload.keepPlaying)) return null;
  const mat = boardToMatrix(payload.tiles, payload.gridSize);
  const emptyCount = getEmptyIndices(mat).length;
  const depth = chooseSearchDepth(payload.gridSize, emptyCount);
  const beforeMaxIdx = findMaxTileIndex(mat);

  let bestDir = null;
  let bestScore = -Infinity;
  let bestSim = null;

  for (let d = 0; d < DIRECTIONS.length; d++) {
    const dir = DIRECTIONS[d];
    const sim = simulateMoveMatrix(mat, payload.gridSize, dir, payload.variant);
    if (!sim.moved) continue;
    const score = sim.mergeCount * 10 + expectimax(sim.nextMat, payload.gridSize, payload.variant, depth - 1, true);
    if (score > bestScore) {
      bestScore = score;
      bestDir = dir;
      bestSim = sim;
    }
  }

  if (!bestDir || !bestSim) return null;
  const afterMaxIdx = findMaxTileIndex(bestSim.nextMat);

  return {
    direction: bestDir,
    score: Math.round(bestScore),
    expectedMerges: bestSim.mergeCount,
    freesCells: bestSim.freesCells,
    reason: describeMoveReason(bestSim, payload.gridSize, beforeMaxIdx, afterMaxIdx),
  };
}

self.onmessage = function (e) {
  const { id, type, payload } = e.data || {};
  try {
    const rec = computeHint(payload);
    if (type === "bestMove") {
      self.postMessage({ id, result: rec ? rec.direction : null });
    } else {
      self.postMessage({ id, result: rec });
    }
  } catch (err) {
    self.postMessage({ id, error: String(err) });
  }
};
`;

interface PendingRequest {
  resolve: (value: unknown) => void;
  fallback: () => unknown;
}

let workerInstance: Worker | null = null;
let workerFailed = false;
let workerUrl: string | null = null;
let requestCounter = 0;
const pending = new Map<number, PendingRequest>();

function getWorker(): Worker | null {
  if (typeof window === "undefined" || typeof Worker === "undefined" || workerFailed) {
    return null;
  }
  if (workerInstance) return workerInstance;

  try {
    const blob = new Blob([WORKER_SOURCE], { type: "application/javascript" });
    workerUrl = URL.createObjectURL(blob);
    const worker = new Worker(workerUrl);

    worker.onmessage = (e: MessageEvent<{ id: number; result?: unknown; error?: string }>) => {
      const entry = pending.get(e.data.id);
      if (!entry) return;
      pending.delete(e.data.id);
      if (e.data.error !== undefined) {
        entry.resolve(entry.fallback());
      } else {
        entry.resolve(e.data.result ?? null);
      }
    };

    worker.onerror = () => {
      workerFailed = true;
      for (const [, entry] of pending) {
        entry.resolve(entry.fallback());
      }
      pending.clear();
      terminate2048AIWorker();
    };

    workerInstance = worker;
    return worker;
  } catch {
    workerFailed = true;
    return null;
  }
}

export function terminate2048AIWorker(): void {
  if (workerInstance) {
    workerInstance.terminate();
    workerInstance = null;
  }
  if (workerUrl) {
    URL.revokeObjectURL(workerUrl);
    workerUrl = null;
  }
  for (const [, entry] of pending) {
    entry.resolve(null);
  }
  pending.clear();
}

function minimalPayload(state: GameState) {
  return {
    gridSize: state.gridSize,
    variant: state.variant,
    lost: state.lost,
    won: state.won,
    keepPlaying: state.keepPlaying,
    tiles: state.tiles.map((t) => ({
      row: t.row,
      col: t.col,
      value: t.value,
      isObstacle: Boolean(t.isObstacle),
    })),
  };
}

export function requestHintAsync(state: GameState): Promise<HintRecommendation | null> {
  const worker = getWorker();
  if (!worker) {
    return Promise.resolve(getHintRecommendation(state));
  }
  const id = ++requestCounter;
  return new Promise((resolve) => {
    pending.set(id, {
      resolve: (val) => resolve(val as HintRecommendation | null),
      fallback: () => getHintRecommendation(state),
    });
    worker.postMessage({ id, type: "hint", payload: minimalPayload(state) });
  });
}

export function requestBestMoveAsync(state: GameState): Promise<Direction | null> {
  const worker = getWorker();
  if (!worker) {
    return Promise.resolve(getBestMove(state));
  }
  const id = ++requestCounter;
  return new Promise((resolve) => {
    pending.set(id, {
      resolve: (val) => resolve(val as Direction | null),
      fallback: () => getBestMove(state),
    });
    worker.postMessage({ id, type: "bestMove", payload: minimalPayload(state) });
  });
}
