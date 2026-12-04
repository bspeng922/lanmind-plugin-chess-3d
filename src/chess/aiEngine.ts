import { Chess, type Move, type PieceSymbol } from 'chess.js';
import { evaluatePosition, MATE_SCORE, PIECE_VALUES } from './evaluation';
import { DIFFICULTY_MAP, type DifficultyId } from './types';

interface SearchContext {
  deadline: number;
  aborted: boolean;
  nodes: number;
  quiescenceMax: number;
}

const MVV_ORDER: Record<PieceSymbol, number> = {
  p: 1,
  n: 2,
  b: 3,
  r: 4,
  q: 5,
  k: 6,
};

function scoreMove(move: Move): number {
  let score = 0;
  if (move.captured) {
    score += 1000 + MVV_ORDER[move.captured] * 100 - MVV_ORDER[move.piece] * 10;
  }
  if (move.promotion) {
    score += 800 + PIECE_VALUES[move.promotion];
  }
  if (move.san.includes('+')) {
    score += 120;
  }
  if (move.san === 'O-O' || move.san === 'O-O-O') {
    score += 65;
  }
  // Encourage central control in tie-breaks
  const file = move.to.charCodeAt(0) - 97;
  const rank = Number(move.to[1]) - 1;
  const centerDist = Math.abs(3.5 - file) + Math.abs(3.5 - rank);
  score += Math.round((7 - centerDist) * 4);
  return score;
}

function sortMoves(moves: Move[]): Move[] {
  return moves.sort((a, b) => scoreMove(b) - scoreMove(a));
}

function quiescence(
  chess: Chess,
  alpha: number,
  beta: number,
  qDepth: number,
  ctx: SearchContext,
): number {
  ctx.nodes++;
  if ((ctx.nodes & 255) === 0 && performance.now() > ctx.deadline) {
    ctx.aborted = true;
    return 0;
  }

  const turnSign = chess.turn() === 'w' ? 1 : -1;
  const standPat = evaluatePosition(chess) * turnSign;

  if (qDepth <= 0) return standPat;
  if (standPat >= beta) return beta;
  if (standPat > alpha) alpha = standPat;

  const tacticalMoves = sortMoves(
    chess.moves({ verbose: true }).filter((m) => Boolean(m.captured || m.promotion)),
  );

  for (const move of tacticalMoves) {
    chess.move(move);
    const score = -quiescence(chess, -beta, -alpha, qDepth - 1, ctx);
    chess.undo();

    if (ctx.aborted) return 0;
    if (score >= beta) return beta;
    if (score > alpha) alpha = score;
  }

  return alpha;
}

function negamax(
  chess: Chess,
  depth: number,
  alpha: number,
  beta: number,
  plyFromRoot: number,
  ctx: SearchContext,
): number {
  ctx.nodes++;
  if ((ctx.nodes & 255) === 0 && performance.now() > ctx.deadline) {
    ctx.aborted = true;
    return 0;
  }

  if (chess.isCheckmate()) {
    return -(MATE_SCORE - plyFromRoot);
  }
  if (chess.isDraw() || chess.isStalemate() || chess.isInsufficientMaterial() || chess.isThreefoldRepetition()) {
    return 0;
  }
  if (depth <= 0) {
    if (ctx.quiescenceMax > 0) {
      return quiescence(chess, alpha, beta, ctx.quiescenceMax, ctx);
    }
    const turnSign = chess.turn() === 'w' ? 1 : -1;
    return evaluatePosition(chess) * turnSign;
  }

  const moves = sortMoves(chess.moves({ verbose: true }));
  let bestScore = -Infinity;

  for (const move of moves) {
    chess.move(move);
    const score = -negamax(chess, depth - 1, -beta, -alpha, plyFromRoot + 1, ctx);
    chess.undo();

    if (ctx.aborted) return 0;
    if (score > bestScore) bestScore = score;
    if (score > alpha) alpha = score;
    if (alpha >= beta) break;
  }

  return bestScore;
}

export interface EngineSearchResult {
  move: Move | null;
  evalCp: number; // White's perspective
  depthReached: number;
  nodes: number;
}

/**
 * Deterministic-capable offline alpha-beta chess search with iterative deepening,
 * quiescence search, and calibrated difficulty personality.
 */
export function computeBestMove(
  fen: string,
  difficultyId: DifficultyId,
  rng: () => number = Math.random,
): EngineSearchResult {
  const chess = new Chess(fen);
  const legalMoves = sortMoves(chess.moves({ verbose: true }));
  if (legalMoves.length === 0) {
    return { move: null, evalCp: evaluatePosition(chess), depthReached: 0, nodes: 0 };
  }
  if (legalMoves.length === 1) {
    chess.move(legalMoves[0]);
    return { move: legalMoves[0], evalCp: evaluatePosition(chess), depthReached: 1, nodes: 1 };
  }

  const config = DIFFICULTY_MAP[difficultyId];
  const turnSign = chess.turn() === 'w' ? 1 : -1;

  // Beginner / Club occasional human-like inaccuracy
  if (config.blunderChance > 0 && rng() < config.blunderChance) {
    const topPool = legalMoves.slice(0, Math.min(legalMoves.length, 6));
    const chosen = topPool[Math.floor(rng() * topPool.length)];
    chess.move(chosen);
    return { move: chosen, evalCp: evaluatePosition(chess), depthReached: 1, nodes: topPool.length };
  }

  const startTime = performance.now();
  const ctx: SearchContext = {
    deadline: startTime + config.timeBudgetMs,
    aborted: false,
    nodes: 0,
    quiescenceMax: config.quiescenceDepth,
  };

  let bestMove: Move = legalMoves[0];
  let bestScore = -Infinity;
  let depthReached = 0;

  // Iterative deepening up to maxDepth within timeBudgetMs
  for (let depth = 1; depth <= config.maxDepth; depth++) {
    ctx.aborted = false;
    const scoredCandidates: Array<{ move: Move; score: number }> = [];
    let alpha = -Infinity;
    const beta = Infinity;

    // Move previous iteration's best move to front for strong alpha-beta cutoffs
    const ordered =
      depth > 1
        ? [bestMove, ...legalMoves.filter((m) => m.lan !== bestMove.lan)]
        : legalMoves;

    for (const move of ordered) {
      chess.move(move);
      const score = -negamax(chess, depth - 1, -beta, -alpha, 1, ctx);
      chess.undo();

      if (ctx.aborted) break;

      scoredCandidates.push({ move, score });
      if (score > alpha) {
        alpha = score;
      }
      // Immediate mate-in-1 found — stop searching
      if (score >= MATE_SCORE - 5) {
        bestMove = move;
        bestScore = score;
        depthReached = depth;
        return {
          move: bestMove,
          evalCp: bestScore * turnSign,
          depthReached,
          nodes: ctx.nodes,
        };
      }
    }

    if (!ctx.aborted && scoredCandidates.length > 0) {
      scoredCandidates.sort((a, b) => b.score - a.score);
      // Apply difficulty-calibrated jitter only when no forced mate is on the board
      if (config.noiseCp > 0 && scoredCandidates[0].score < MATE_SCORE - 1000) {
        let noisyBest = scoredCandidates[0];
        let noisyBestVal = noisyBest.score + (rng() * 2 - 1) * config.noiseCp;
        for (let i = 1; i < Math.min(5, scoredCandidates.length); i++) {
          const cand = scoredCandidates[i];
          if (scoredCandidates[0].score - cand.score > config.noiseCp * 2.5) break;
          const jittered = cand.score + (rng() * 2 - 1) * config.noiseCp;
          if (jittered > noisyBestVal) {
            noisyBestVal = jittered;
            noisyBest = cand;
          }
        }
        bestMove = noisyBest.move;
        bestScore = noisyBest.score;
      } else {
        bestMove = scoredCandidates[0].move;
        bestScore = scoredCandidates[0].score;
      }
      depthReached = depth;
    } else if (scoredCandidates.length > 0 && depth === 1) {
      scoredCandidates.sort((a, b) => b.score - a.score);
      bestMove = scoredCandidates[0].move;
      bestScore = scoredCandidates[0].score;
      depthReached = 1;
    }

    if (performance.now() - startTime > config.timeBudgetMs * 0.72) {
      break;
    }
  }

  return {
    move: bestMove,
    evalCp: Number.isFinite(bestScore) ? bestScore * turnSign : evaluatePosition(chess),
    depthReached,
    nodes: ctx.nodes,
  };
}

/**
 * Async wrapper yielding to the browser frame before running the time-budgeted search
 * so animations and UI indicators paint smoothly before AI computes.
 */
export function computeBestMoveAsync(
  fen: string,
  difficultyId: DifficultyId,
  delayMs = 240,
): Promise<EngineSearchResult> {
  return new Promise((resolve) => {
    window.setTimeout(() => {
      resolve(computeBestMove(fen, difficultyId));
    }, delayMs);
  });
}
