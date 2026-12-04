import { Chess, type Color, type PieceSymbol } from 'chess.js';
import type { CapturedSummary, MoveQuality } from './types';

export const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

// Piece-Square Tables (White's perspective: index 0 = a8, index 63 = h1)
const PAWN_PST = [
  0,  0,  0,  0,  0,  0,  0,  0,
  50, 50, 50, 50, 50, 50, 50, 50,
  10, 10, 20, 30, 30, 20, 10, 10,
  5,  5, 10, 27, 27, 10,  5,  5,
  0,  0,  0, 24, 24,  0,  0,  0,
  5, -5,-10,  0,  0,-10, -5,  5,
  5, 10, 10,-22,-22, 10, 10,  5,
  0,  0,  0,  0,  0,  0,  0,  0,
];

const KNIGHT_PST = [
  -50,-40,-30,-30,-30,-30,-40,-50,
  -40,-20,  0,  0,  0,  0,-20,-40,
  -30,  0, 12, 16, 16, 12,  0,-30,
  -30,  5, 16, 22, 22, 16,  5,-30,
  -30,  0, 16, 22, 22, 16,  0,-30,
  -30,  5, 12, 16, 16, 12,  5,-30,
  -40,-20,  0,  5,  5,  0,-20,-40,
  -50,-40,-30,-30,-30,-30,-40,-50,
];

const BISHOP_PST = [
  -20,-10,-10,-10,-10,-10,-10,-20,
  -10,  0,  0,  0,  0,  0,  0,-10,
  -10,  0,  8, 12, 12,  8,  0,-10,
  -10,  6,  8, 12, 12,  8,  6,-10,
  -10,  0, 12, 12, 12, 12,  0,-10,
  -10, 10, 10, 10, 10, 10, 10,-10,
  -10,  6,  0,  0,  0,  0,  6,-10,
  -20,-10,-10,-10,-10,-10,-10,-20,
];

const ROOK_PST = [
   0,  0,  0,  0,  0,  0,  0,  0,
   6, 12, 12, 12, 12, 12, 12,  6,
  -5,  0,  0,  0,  0,  0,  0, -5,
  -5,  0,  0,  0,  0,  0,  0, -5,
  -5,  0,  0,  0,  0,  0,  0, -5,
  -5,  0,  0,  0,  0,  0,  0, -5,
  -5,  0,  0,  0,  0,  0,  0, -5,
   0,  0,  0,  6,  6,  0,  0,  0,
];

const QUEEN_PST = [
  -20,-10,-10, -5, -5,-10,-10,-20,
  -10,  0,  0,  0,  0,  0,  0,-10,
  -10,  0,  6,  6,  6,  6,  0,-10,
   -5,  0,  6,  8,  8,  6,  0, -5,
    0,  0,  6,  8,  8,  6,  0, -5,
  -10,  5,  6,  6,  6,  6,  0,-10,
  -10,  0,  5,  0,  0,  0,  0,-10,
  -20,-10,-10, -5, -5,-10,-10,-20,
];

const KING_MID_PST = [
  -30,-40,-40,-50,-50,-40,-40,-30,
  -30,-40,-40,-50,-50,-40,-40,-30,
  -30,-40,-40,-50,-50,-40,-40,-30,
  -30,-40,-40,-50,-50,-40,-40,-30,
  -20,-30,-30,-40,-40,-30,-30,-20,
  -10,-20,-20,-20,-20,-20,-20,-10,
   20, 20,  0,  0,  0,  0, 20, 20,
   20, 32, 10,  0,  0, 10, 32, 20,
];

const KING_END_PST = [
  -50,-40,-30,-20,-20,-30,-40,-50,
  -30,-20,-10,  0,  0,-10,-20,-30,
  -30,-10, 20, 30, 30, 20,-10,-30,
  -30,-10, 30, 40, 40, 30,-10,-30,
  -30,-10, 30, 40, 40, 30,-10,-30,
  -30,-10, 20, 30, 30, 20,-10,-30,
  -30,-30,  0,  0,  0,  0,-30,-30,
  -50,-30,-30,-30,-30,-30,-30,-50,
];

const PST_MAP: Record<Exclude<PieceSymbol, 'k'>, number[]> = {
  p: PAWN_PST,
  n: KNIGHT_PST,
  b: BISHOP_PST,
  r: ROOK_PST,
  q: QUEEN_PST,
};

export const MATE_SCORE = 100000;

/**
 * Static board evaluation in centipawns from White's perspective.
 * Positive favours White, negative favours Black.
 */
export function evaluatePosition(chess: Chess): number {
  if (chess.isCheckmate()) {
    return chess.turn() === 'w' ? -MATE_SCORE : MATE_SCORE;
  }
  if (chess.isDraw() || chess.isStalemate() || chess.isInsufficientMaterial() || chess.isThreefoldRepetition()) {
    return 0;
  }

  const board = chess.board();
  let whiteMaterial = 0;
  let blackMaterial = 0;
  let whiteBishops = 0;
  let blackBishops = 0;
  let score = 0;

  // First pass: measure non-king material to determine endgame phase
  let nonKingMaterial = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!piece || piece.type === 'k') continue;
      nonKingMaterial += PIECE_VALUES[piece.type];
    }
  }
  // 0 = full opening/midgame, 1 = pure endgame
  const endgameFactor = Math.max(0, Math.min(1, 1 - (nonKingMaterial - 1300) / 4800));

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!piece) continue;

      const idx = piece.color === 'w' ? r * 8 + c : (7 - r) * 8 + c;
      let val = PIECE_VALUES[piece.type];

      if (piece.type === 'k') {
        val += Math.round(
          KING_MID_PST[idx] * (1 - endgameFactor) + KING_END_PST[idx] * endgameFactor,
        );
      } else {
        val += PST_MAP[piece.type][idx];
      }

      if (piece.color === 'w') {
        score += val;
        if (piece.type !== 'k') whiteMaterial += PIECE_VALUES[piece.type];
        if (piece.type === 'b') whiteBishops++;
      } else {
        score -= val;
        if (piece.type !== 'k') blackMaterial += PIECE_VALUES[piece.type];
        if (piece.type === 'b') blackBishops++;
      }
    }
  }

  // Bishop pair bonus
  if (whiteBishops >= 2) score += 32;
  if (blackBishops >= 2) score -= 32;

  // Small tempo bonus for side to move
  score += chess.turn() === 'w' ? 12 : -12;

  // Slight check pressure bonus
  if (chess.inCheck()) {
    score += chess.turn() === 'w' ? -25 : 25;
  }

  // Encourage trading down when significantly ahead
  const matDelta = whiteMaterial - blackMaterial;
  if (Math.abs(matDelta) >= 300 && endgameFactor > 0.35) {
    score += Math.round(matDelta * 0.08 * endgameFactor);
  }

  return score;
}

/**
 * Converts centipawn score (White's perspective) into White/Black win probabilities
 * using the Lichess / Stockfish logistic win-chance curve.
 */
export function cpToWinProbability(cp: number): {
  white: number;
  black: number;
  label: string;
} {
  if (Math.abs(cp) >= MATE_SCORE - 1000) {
    const whiteWins = cp > 0;
    return {
      white: whiteWins ? 100 : 0,
      black: whiteWins ? 0 : 100,
      label: whiteWins ? '白胜' : '黑胜',
    };
  }

  const clamped = Math.max(-2500, Math.min(2500, cp));
  const rawWhite = 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * clamped)) - 1);
  const white = Math.max(1, Math.min(99, Math.round(rawWhite)));
  const black = 100 - white;

  const pawns = cp / 100;
  const formatted =
    Math.abs(pawns) < 0.05
      ? '0.0'
      : `${pawns > 0 ? '+' : ''}${pawns.toFixed(1)}`;

  return { white, black, label: formatted };
}

/**
 * Classifies a move's tactical quality based on win-probability delta from mover's perspective.
 */
export function classifyMoveQuality(
  prevCp: number,
  nextCp: number,
  mover: Color,
  isCheckmate = false,
): MoveQuality {
  if (isCheckmate) return 'brilliant';

  const prevWin = cpToWinProbability(prevCp);
  const nextWin = cpToWinProbability(nextCp);
  const moverPrev = mover === 'w' ? prevWin.white : prevWin.black;
  const moverNext = mover === 'w' ? nextWin.white : nextWin.black;
  const drop = moverPrev - moverNext;

  if (drop <= -8) return 'brilliant';
  if (drop <= -2) return 'great';
  if (drop <= 5) return 'good';
  if (drop <= 12) return 'inaccuracy';
  if (drop <= 22) return 'mistake';
  return 'blunder';
}

export const MOVE_QUALITY_META: Record<
  MoveQuality,
  { label: string; symbol: string; colorClass: string }
> = {
  brilliant: { label: '妙手', symbol: '!!', colorClass: 'text-amber-300' },
  great: { label: '佳着', symbol: '!', colorClass: 'text-emerald-300' },
  good: { label: '稳健', symbol: '', colorClass: 'text-stone-300' },
  inaccuracy: { label: '不精确', symbol: '?!', colorClass: 'text-yellow-300' },
  mistake: { label: '失误', symbol: '?', colorClass: 'text-orange-400' },
  blunder: { label: '漏着', symbol: '??', colorClass: 'text-rose-400' },
};

const START_COUNTS: Record<Exclude<PieceSymbol, 'k'>, number> = {
  q: 1,
  r: 2,
  b: 2,
  n: 2,
  p: 8,
};

const DISPLAY_ORDER: Exclude<PieceSymbol, 'k'>[] = ['q', 'r', 'b', 'n', 'p'];

export function getCapturedSummary(chess: Chess): CapturedSummary {
  const counts: Record<Color, Record<Exclude<PieceSymbol, 'k'>, number>> = {
    w: { q: 0, r: 0, b: 0, n: 0, p: 0 },
    b: { q: 0, r: 0, b: 0, n: 0, p: 0 },
  };

  for (const row of chess.board()) {
    for (const sq of row) {
      if (!sq || sq.type === 'k') continue;
      counts[sq.color][sq.type]++;
    }
  }

  const whiteCaptured: PieceSymbol[] = [];
  const blackCaptured: PieceSymbol[] = [];
  let whitePts = 0;
  let blackPts = 0;

  const ptsMap: Record<Exclude<PieceSymbol, 'k'>, number> = { q: 9, r: 5, b: 3, n: 3, p: 1 };

  for (const type of DISPLAY_ORDER) {
    const missingBlack = Math.max(0, START_COUNTS[type] - counts.b[type]);
    const missingWhite = Math.max(0, START_COUNTS[type] - counts.w[type]);
    for (let i = 0; i < missingBlack; i++) whiteCaptured.push(type);
    for (let i = 0; i < missingWhite; i++) blackCaptured.push(type);
    whitePts += counts.w[type] * ptsMap[type];
    blackPts += counts.b[type] * ptsMap[type];
  }

  return {
    whiteCaptured,
    blackCaptured,
    materialDiff: whitePts - blackPts,
  };
}
