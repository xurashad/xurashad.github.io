"use client";

import { findBestMove, findHintMove } from "./ai";
import type { AIDifficulty, Board, Color, Move, Square } from "./types";

const WORKER_SOURCE = /* js */ `
const PST = {
  PAWN: [
    [0,0,0,0,0,0,0,0],
    [50,50,50,50,50,50,50,50],
    [10,10,20,30,30,20,10,10],
    [5,5,10,25,25,10,5,5],
    [0,0,0,20,20,0,0,0],
    [5,-5,-10,0,0,-10,-5,5],
    [5,10,10,-20,-20,10,10,5],
    [0,0,0,0,0,0,0,0]
  ],
  KNIGHT: [
    [-50,-40,-30,-30,-30,-30,-40,-50],
    [-40,-20,0,5,5,0,-20,-40],
    [-30,5,10,15,15,10,5,-30],
    [-30,0,15,20,20,15,0,-30],
    [-30,5,15,20,20,15,5,-30],
    [-30,0,10,15,15,10,0,-30],
    [-40,-20,0,0,0,0,-20,-40],
    [-50,-40,-30,-30,-30,-30,-40,-50]
  ],
  BISHOP: [
    [-20,-10,-10,-10,-10,-10,-10,-20],
    [-10,0,0,0,0,0,0,-10],
    [-10,0,5,10,10,5,0,-10],
    [-10,5,5,10,10,5,5,-10],
    [-10,0,10,10,10,10,0,-10],
    [-10,10,10,10,10,10,10,-10],
    [-10,5,0,0,0,0,5,-10],
    [-20,-10,-10,-10,-10,-10,-10,-20]
  ],
  ROOK: [
    [0,0,0,0,0,0,0,0],
    [5,10,10,10,10,10,10,5],
    [-5,0,0,0,0,0,0,-5],
    [-5,0,0,0,0,0,0,-5],
    [-5,0,0,0,0,0,0,-5],
    [-5,0,0,0,0,0,0,-5],
    [-5,0,0,0,0,0,0,-5],
    [0,0,0,5,5,0,0,0]
  ],
  QUEEN: [
    [-20,-10,-10,-5,-5,-10,-10,-20],
    [-10,0,0,0,0,0,0,-10],
    [-10,0,5,5,5,5,0,-10],
    [-5,0,5,5,5,5,0,-5],
    [0,0,5,5,5,5,0,-5],
    [-10,5,5,5,5,5,0,-10],
    [-10,0,5,0,0,0,0,-10],
    [-20,-10,-10,-5,-5,-10,-10,-20]
  ],
  KING: [
    [-30,-40,-40,-50,-50,-40,-40,-30],
    [-30,-40,-40,-50,-50,-40,-40,-30],
    [-30,-40,-40,-50,-50,-40,-40,-30],
    [-30,-40,-40,-50,-50,-40,-40,-30],
    [-20,-30,-30,-40,-40,-30,-30,-20],
    [-10,-20,-20,-20,-20,-20,-20,-10],
    [20,20,0,0,0,0,20,20],
    [20,30,10,0,0,10,30,20]
  ]
};
const PIECE_VALUE = { PAWN: 100, KNIGHT: 320, BISHOP: 330, ROOK: 500, QUEEN: 900, KING: 20000 };
const PIECE_IDX = { PAWN: 0, KNIGHT: 1, BISHOP: 2, ROOK: 3, QUEEN: 4, KING: 5 };

// Deterministic 32-bit Zobrist table (two halves for low collision probability)
function makeRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (t ^ (t >>> 14)) >>> 0;
  };
}
const rand = makeRand(0x9e3779b9);
const ZOBRIST_HI = new Uint32Array(2 * 6 * 64);
const ZOBRIST_LO = new Uint32Array(2 * 6 * 64);
for (let i = 0; i < ZOBRIST_HI.length; i++) {
  ZOBRIST_HI[i] = rand();
  ZOBRIST_LO[i] = rand();
}
const Z_TURN_HI = rand();
const Z_TURN_LO = rand();
const Z_CASTLE_HI = [rand(), rand(), rand(), rand()];
const Z_CASTLE_LO = [rand(), rand(), rand(), rand()];
const Z_EP_HI = Array.from({ length: 8 }, () => rand());
const Z_EP_LO = Array.from({ length: 8 }, () => rand());

function computeZobristKey(board, color, ep) {
  let hi = 0;
  let lo = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) continue;
      const side = p.color === "WHITE" ? 0 : 1;
      const idx = ((side * 6 + PIECE_IDX[p.type]) << 6) | (r * 8 + c);
      hi ^= ZOBRIST_HI[idx];
      lo ^= ZOBRIST_LO[idx];
    }
  }
  if (color === "BLACK") {
    hi ^= Z_TURN_HI;
    lo ^= Z_TURN_LO;
  }
  const wK = board[7][4];
  if (wK && wK.type === "KING" && wK.color === "WHITE" && !wK.hasMoved) {
    const wKR = board[7][7];
    const wQR = board[7][0];
    if (wKR && wKR.type === "ROOK" && !wKR.hasMoved) { hi ^= Z_CASTLE_HI[0]; lo ^= Z_CASTLE_LO[0]; }
    if (wQR && wQR.type === "ROOK" && !wQR.hasMoved) { hi ^= Z_CASTLE_HI[1]; lo ^= Z_CASTLE_LO[1]; }
  }
  const bK = board[0][4];
  if (bK && bK.type === "KING" && bK.color === "BLACK" && !bK.hasMoved) {
    const bKR = board[0][7];
    const bQR = board[0][0];
    if (bKR && bKR.type === "ROOK" && !bKR.hasMoved) { hi ^= Z_CASTLE_HI[2]; lo ^= Z_CASTLE_LO[2]; }
    if (bQR && bQR.type === "ROOK" && !bQR.hasMoved) { hi ^= Z_CASTLE_HI[3]; lo ^= Z_CASTLE_LO[3]; }
  }
  if (ep) {
    hi ^= Z_EP_HI[ep.col];
    lo ^= Z_EP_LO[ep.col];
  }
  return (hi >>> 0).toString(36) + ":" + (lo >>> 0).toString(36);
}

const TT_MAX_SIZE = 48000;
const TT_EXACT = 0;
const TT_LOWER = 1;
const TT_UPPER = 2;
const transpositionTable = new Map();

function ttSet(key, depth, score, flag, bestMove) {
  if (transpositionTable.size >= TT_MAX_SIZE) {
    transpositionTable.clear();
  }
  transpositionTable.set(key, { depth, score, flag, bestMove });
}

function inBounds(r, c) { return r >= 0 && r < 8 && c >= 0 && c < 8; }
function opponent(c) { return c === "WHITE" ? "BLACK" : "WHITE"; }

function cloneBoard(board) {
  const nb = new Array(8);
  for (let r = 0; r < 8; r++) {
    const row = new Array(8);
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      row[c] = p ? { id: p.id, type: p.type, color: p.color, hasMoved: p.hasMoved } : null;
    }
    nb[r] = row;
  }
  return nb;
}

function pseudoMoves(board, piece, pos, ep, forAttack) {
  const row = pos.row;
  const col = pos.col;
  const moves = [];
  const push = (toR, toC) => {
    if (inBounds(toR, toC)) {
      const t = board[toR][toC];
      if (!t || t.color !== piece.color) moves.push({ from: pos, to: { row: toR, col: toC } });
    }
  };
  const slide = (dirs) => {
    for (let d = 0; d < dirs.length; d++) {
      const dr = dirs[d][0], dc = dirs[d][1];
      let r = row + dr, c = col + dc;
      while (inBounds(r, c)) {
        const t = board[r][c];
        if (!t) moves.push({ from: pos, to: { row: r, col: c } });
        else {
          if (t.color !== piece.color) moves.push({ from: pos, to: { row: r, col: c } });
          break;
        }
        r += dr;
        c += dc;
      }
    }
  };

  if (piece.type === "ROOK") slide([[0,1],[0,-1],[1,0],[-1,0]]);
  else if (piece.type === "BISHOP") slide([[1,1],[1,-1],[-1,1],[-1,-1]]);
  else if (piece.type === "QUEEN") slide([[0,1],[0,-1],[1,0],[-1,0],[1,1],[1,-1],[-1,1],[-1,-1]]);
  else if (piece.type === "KNIGHT") {
    const offs = [[2,1],[2,-1],[-2,1],[-2,-1],[1,2],[1,-2],[-1,2],[-1,-2]];
    for (let i = 0; i < offs.length; i++) push(row + offs[i][0], col + offs[i][1]);
  } else if (piece.type === "KING") {
    const offs = [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
    for (let i = 0; i < offs.length; i++) push(row + offs[i][0], col + offs[i][1]);
    const homeRow = piece.color === "WHITE" ? 7 : 0;
    if (!forAttack && !piece.hasMoved && row === homeRow && col === 4 && !isInCheck(board, piece.color, ep)) {
      const opp = opponent(piece.color);
      if (!board[row][5] && !board[row][6]) {
        const r = board[row][7];
        if (r && r.type === "ROOK" && r.color === piece.color && !r.hasMoved &&
            !isSquareAttacked(board, { row, col: 5 }, opp, null) &&
            !isSquareAttacked(board, { row, col: 6 }, opp, null)) {
          moves.push({ from: pos, to: { row, col: 6 }, castlingRook: { from: { row, col: 7 }, to: { row, col: 5 } } });
        }
      }
      if (!board[row][3] && !board[row][2] && !board[row][1]) {
        const r = board[row][0];
        if (r && r.type === "ROOK" && r.color === piece.color && !r.hasMoved &&
            !isSquareAttacked(board, { row, col: 3 }, opp, null) &&
            !isSquareAttacked(board, { row, col: 2 }, opp, null)) {
          moves.push({ from: pos, to: { row, col: 2 }, castlingRook: { from: { row, col: 0 }, to: { row, col: 3 } } });
        }
      }
    }
  } else if (piece.type === "PAWN") {
    const dir = piece.color === "WHITE" ? -1 : 1;
    const startRow = piece.color === "WHITE" ? 6 : 1;
    const epRank = piece.color === "WHITE" ? 3 : 4;
    if (forAttack) {
      if (inBounds(row + dir, col - 1)) moves.push({ from: pos, to: { row: row + dir, col: col - 1 } });
      if (inBounds(row + dir, col + 1)) moves.push({ from: pos, to: { row: row + dir, col: col + 1 } });
    } else {
      if (inBounds(row + dir, col) && !board[row + dir][col]) {
        moves.push({ from: pos, to: { row: row + dir, col } });
        if (row === startRow && !board[row + 2 * dir][col]) {
          moves.push({ from: pos, to: { row: row + 2 * dir, col } });
        }
      }
      for (const dc of [-1, 1]) {
        const tr = row + dir, tc = col + dc;
        if (inBounds(tr, tc)) {
          const t = board[tr][tc];
          if (t && t.color !== piece.color) moves.push({ from: pos, to: { row: tr, col: tc } });
          if (row === epRank && ep && tr === ep.row && tc === ep.col && !t) {
            const v = board[row][tc];
            if (v && v.type === "PAWN" && v.color !== piece.color) {
              moves.push({ from: pos, to: { row: tr, col: tc }, enPassantCapture: { row, col: tc } });
            }
          }
        }
      }
    }
  }
  return moves;
}

function isSquareAttacked(board, sq, byColor, ep) {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && p.color === byColor) {
        const ms = pseudoMoves(board, p, { row: r, col: c }, ep, true);
        for (let i = 0; i < ms.length; i++) {
          if (ms[i].to.row === sq.row && ms[i].to.col === sq.col) return true;
        }
      }
    }
  }
  return false;
}

function isInCheck(board, color, ep) {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && p.type === "KING" && p.color === color) {
        return isSquareAttacked(board, { row: r, col: c }, opponent(color), ep);
      }
    }
  }
  return false;
}

function applyMove(board, move) {
  const b = cloneBoard(board);
  const piece = b[move.from.row][move.from.col];
  if (!piece) return b;
  if (move.enPassantCapture) b[move.enPassantCapture.row][move.enPassantCapture.col] = null;
  const moved = { id: piece.id, type: move.promotion || piece.type, color: piece.color, hasMoved: true };
  b[move.to.row][move.to.col] = moved;
  b[move.from.row][move.from.col] = null;
  if (move.castlingRook) {
    const r = b[move.castlingRook.from.row][move.castlingRook.from.col];
    if (r) {
      b[move.castlingRook.to.row][move.castlingRook.to.col] = { id: r.id, type: r.type, color: r.color, hasMoved: true };
      b[move.castlingRook.from.row][move.castlingRook.from.col] = null;
    }
  }
  return b;
}

function computeEnPassantTarget(move, piece) {
  if (piece.type !== "PAWN") return null;
  if (Math.abs(move.to.row - move.from.row) !== 2) return null;
  return { row: (move.from.row + move.to.row) / 2, col: move.from.col };
}

function allLegalMoves(board, color, ep) {
  const moves = [];
  const promoTypes = ["QUEEN", "ROOK", "BISHOP", "KNIGHT"];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p || p.color !== color) continue;
      const pseudo = pseudoMoves(board, p, { row: r, col: c }, ep, false);
      for (let i = 0; i < pseudo.length; i++) {
        const m = pseudo[i];
        const next = applyMove(board, m);
        if (isInCheck(next, color, null)) continue;
        const promoRow = color === "WHITE" ? 0 : 7;
        if (p.type === "PAWN" && m.to.row === promoRow) {
          for (let t = 0; t < promoTypes.length; t++) {
            moves.push({ from: m.from, to: m.to, enPassantCapture: m.enPassantCapture, castlingRook: m.castlingRook, promotion: promoTypes[t] });
          }
        } else {
          moves.push(m);
        }
      }
    }
  }
  return moves;
}

function evaluateBoard(board) {
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) continue;
      const tableRow = p.color === "WHITE" ? r : 7 - r;
      const val = PIECE_VALUE[p.type] + PST[p.type][tableRow][c];
      score += p.color === "WHITE" ? val : -val;
    }
  }
  return score;
}

function sameMove(a, b) {
  if (!a || !b) return false;
  return a.from.row === b.from.row && a.from.col === b.from.col &&
         a.to.row === b.to.row && a.to.col === b.to.col &&
         a.promotion === b.promotion;
}

function scoreMove(board, m, pvMove) {
  if (sameMove(pvMove, m)) return 100000;
  let score = 0;
  const mover = board[m.from.row][m.from.col];
  const target = board[m.to.row][m.to.col];
  if (m.promotion) score += m.promotion === "QUEEN" ? 950 : 700;
  if (target && mover) score += 1000 + PIECE_VALUE[target.type] * 10 - PIECE_VALUE[mover.type];
  else if (m.enPassantCapture) score += 1050;
  if (m.castlingRook) score += 65;
  if ((m.to.row === 3 || m.to.row === 4) && (m.to.col === 3 || m.to.col === 4)) score += 22;
  return score;
}

function orderMoves(board, moves, pvMove) {
  return moves.slice().sort((a, b) => scoreMove(board, b, pvMove) - scoreMove(board, a, pvMove));
}

function checkBudget(budget) {
  if (budget.aborted) return true;
  budget.nodes++;
  if ((budget.nodes & 63) === 0 && performance.now() >= budget.deadline) {
    budget.aborted = true;
    return true;
  }
  return false;
}

function minimax(board, depth, alpha, beta, maximising, color, ep, budget) {
  if (checkBudget(budget)) return 0;

  const alphaOrig = alpha;
  const betaOrig = beta;
  const key = computeZobristKey(board, color, ep);
  const ttEntry = transpositionTable.get(key);
  if (ttEntry && ttEntry.depth >= depth) {
    if (ttEntry.flag === TT_EXACT) return ttEntry.score;
    if (ttEntry.flag === TT_LOWER && ttEntry.score > alpha) alpha = ttEntry.score;
    else if (ttEntry.flag === TT_UPPER && ttEntry.score < beta) beta = ttEntry.score;
    if (alpha >= beta) return ttEntry.score;
  }

  if (depth === 0) return evaluateBoard(board);

  const rawMoves = allLegalMoves(board, color, ep);
  if (rawMoves.length === 0) {
    if (isInCheck(board, color, null)) return maximising ? -100000 - depth : 100000 + depth;
    return 0;
  }

  const moves = orderMoves(board, rawMoves, ttEntry ? ttEntry.bestMove : null);
  let bestMove = moves[0];
  let best = maximising ? -Infinity : Infinity;

  for (let i = 0; i < moves.length; i++) {
    const m = moves[i];
    const movingPiece = board[m.from.row][m.from.col];
    const nextEP = computeEnPassantTarget(m, movingPiece);
    const next = applyMove(board, m);
    const val = minimax(next, depth - 1, alpha, beta, !maximising, opponent(color), nextEP, budget);
    if (budget.aborted) return best;
    if (maximising) {
      if (val > best) { best = val; bestMove = m; }
      if (best > alpha) alpha = best;
    } else {
      if (val < best) { best = val; bestMove = m; }
      if (best < beta) beta = best;
    }
    if (beta <= alpha) break;
  }

  let flag = TT_EXACT;
  if (best <= alphaOrig) flag = TT_UPPER;
  else if (best >= betaOrig) flag = TT_LOWER;
  ttSet(key, depth, best, flag, bestMove);
  return best;
}

function runBoundedSearch(board, color, ep, maxDepth, timeBudgetMs) {
  const rawMoves = allLegalMoves(board, color, ep);
  if (!rawMoves.length) return { bestMove: null, scoredMoves: [] };

  const maximising = color === "WHITE";
  const deadline = performance.now() + timeBudgetMs;
  const budget = { deadline, nodes: 0, aborted: false };
  const rootKey = computeZobristKey(board, color, ep);
  const rootTT = transpositionTable.get(rootKey);

  let bestMoveOverall = (rootTT && rootTT.bestMove) || rawMoves[0];
  let bestScoredOverall = [];

  for (let depth = 1; depth <= maxDepth; depth++) {
    const ordered = orderMoves(board, rawMoves, bestMoveOverall);
    let alpha = -Infinity;
    let beta = Infinity;
    let iterBestScore = maximising ? -Infinity : Infinity;
    let iterBestMove = ordered[0];
    const iterScored = [];
    let completed = true;

    for (let i = 0; i < ordered.length; i++) {
      const m = ordered[i];
      const movingPiece = board[m.from.row][m.from.col];
      const nextEP = computeEnPassantTarget(m, movingPiece);
      const next = applyMove(board, m);
      const score = minimax(next, depth - 1, alpha, beta, !maximising, opponent(color), nextEP, budget);
      if (budget.aborted) { completed = false; break; }
      iterScored.push({ move: m, score });
      if (maximising ? score > iterBestScore : score < iterBestScore) {
        iterBestScore = score;
        iterBestMove = m;
      }
      if (maximising) { if (iterBestScore > alpha) alpha = iterBestScore; }
      else { if (iterBestScore < beta) beta = iterBestScore; }
    }

    if (completed) {
      bestMoveOverall = iterBestMove;
      bestScoredOverall = iterScored;
      ttSet(rootKey, depth, iterBestScore, TT_EXACT, iterBestMove);
      if (Math.abs(iterBestScore) >= 99000) break;
    } else {
      break;
    }
    if (performance.now() >= deadline) break;
  }

  return { bestMove: bestMoveOverall, scoredMoves: bestScoredOverall };
}

self.onmessage = function (e) {
  const { id, type, board, color, ep, difficulty } = e.data || {};
  try {
    if (type === "hint") {
      const { bestMove } = runBoundedSearch(board, color, ep, 3, 450);
      self.postMessage({ id, result: bestMove });
      return;
    }
    const maxDepth = difficulty === "easy" ? 1 : difficulty === "hard" ? 4 : 3;
    const timeBudgetMs = difficulty === "easy" ? 150 : difficulty === "hard" ? 950 : 480;
    const { bestMove, scoredMoves } = runBoundedSearch(board, color, ep, maxDepth, timeBudgetMs);
    if (!bestMove) {
      self.postMessage({ id, result: null });
      return;
    }
    if (difficulty === "easy" && scoredMoves.length > 1) {
      const maximising = color === "WHITE";
      const sorted = scoredMoves.slice().sort((a, b) => maximising ? b.score - a.score : a.score - b.score);
      const top = sorted.slice(0, Math.min(3, sorted.length));
      self.postMessage({ id, result: top[Math.floor(Math.random() * top.length)].move });
      return;
    }
    self.postMessage({ id, result: bestMove });
  } catch (err) {
    self.postMessage({ id, error: String(err) });
  }
};
`;

interface PendingReq {
  resolve: (m: Move | null) => void;
  fallback: () => Move | null;
}

let workerInstance: Worker | null = null;
let workerUrl: string | null = null;
let workerFailed = false;
let reqIdCounter = 0;
const pendingReqs = new Map<number, PendingReq>();

function getWorker(): Worker | null {
  if (typeof window === "undefined" || typeof Worker === "undefined" || workerFailed) {
    return null;
  }
  if (workerInstance) return workerInstance;
  try {
    const blob = new Blob([WORKER_SOURCE], { type: "application/javascript" });
    workerUrl = URL.createObjectURL(blob);
    const worker = new Worker(workerUrl);

    worker.onmessage = (e: MessageEvent<{ id: number; result?: Move | null; error?: string }>) => {
      const entry = pendingReqs.get(e.data.id);
      if (!entry) return;
      pendingReqs.delete(e.data.id);
      if (e.data.error !== undefined) entry.resolve(entry.fallback());
      else entry.resolve(e.data.result ?? null);
    };

    worker.onerror = () => {
      workerFailed = true;
      for (const [, entry] of pendingReqs) entry.resolve(entry.fallback());
      pendingReqs.clear();
      terminateChessAIWorker();
    };

    workerInstance = worker;
    return worker;
  } catch {
    workerFailed = true;
    return null;
  }
}

export function terminateChessAIWorker(): void {
  if (workerInstance) {
    workerInstance.terminate();
    workerInstance = null;
  }
  if (workerUrl) {
    URL.revokeObjectURL(workerUrl);
    workerUrl = null;
  }
  for (const [, entry] of pendingReqs) entry.resolve(null);
  pendingReqs.clear();
}

export function findBestMoveAsync(
  board: Board,
  color: Color,
  enPassantTarget: Square | null,
  difficulty: AIDifficulty = "medium"
): Promise<Move | null> {
  const worker = getWorker();
  if (!worker) {
    return Promise.resolve(findBestMove(board, color, enPassantTarget, difficulty));
  }
  const id = ++reqIdCounter;
  return new Promise((resolve) => {
    pendingReqs.set(id, {
      resolve,
      fallback: () => findBestMove(board, color, enPassantTarget, difficulty),
    });
    worker.postMessage({ id, type: "bestMove", board, color, ep: enPassantTarget, difficulty });
  });
}

export function findHintMoveAsync(
  board: Board,
  color: Color,
  enPassantTarget: Square | null
): Promise<Move | null> {
  const worker = getWorker();
  if (!worker) {
    return Promise.resolve(findHintMove(board, color, enPassantTarget));
  }
  const id = ++reqIdCounter;
  return new Promise((resolve) => {
    pendingReqs.set(id, {
      resolve,
      fallback: () => findHintMove(board, color, enPassantTarget),
    });
    worker.postMessage({ id, type: "hint", board, color, ep: enPassantTarget });
  });
}
