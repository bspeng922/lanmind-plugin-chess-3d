import type { Color, PieceSymbol, Square } from 'chess.js';

export type AppPhase = 'title' | 'playing' | 'paused' | 'gameover';

export type GameMode = 'ai' | 'lan';

export type DifficultyId = 'beginner' | 'club' | 'advanced' | 'master' | 'grandmaster';

export type CameraPresetId = 'classic' | 'overhead' | 'dramatic' | 'dynamic' | 'white' | 'black';

export type ThemeId = 'obsidian_gold' | 'walnut_classic' | 'glacial_crystal' | 'imperial_jade' | 'cyber_titanium';

export type QualityLevel = 'low' | 'balanced' | 'ultra';

export type MoveQuality = 'brilliant' | 'great' | 'good' | 'inaccuracy' | 'mistake' | 'blunder';

export interface DifficultyConfig {
  id: DifficultyId;
  name: string;
  elo: string;
  description: string;
  maxDepth: number;
  timeBudgetMs: number;
  quiescenceDepth: number;
  noiseCp: number;
  blunderChance: number;
}

export interface MoveRecord {
  ply: number; // 1-indexed ply (0 is initial board)
  san: string;
  from: Square;
  to: Square;
  color: Color;
  piece: PieceSymbol;
  captured?: PieceSymbol;
  promotion?: PieceSymbol;
  fen: string;
  evalCp: number; // From White's perspective
  whiteWinPct: number; // 0..100
  evalLabel: string; // e.g., "+1.4", "-0.3", "M3"
  quality: MoveQuality;
  isCheck: boolean;
  isCheckmate: boolean;
}

export interface ClassicGame {
  id: string;
  title: string;
  subtitle: string;
  year: number;
  white: string;
  black: string;
  result: '1-0' | '0-1' | '1/2-1/2';
  opening: string;
  description: string;
  moves: string[];
}

export interface SavedGame {
  id: string;
  title: string;
  savedAt: string;
  mode: GameMode | 'local';
  difficulty: DifficultyId;
  playerColor: Color;
  result: string;
  moves: string[];
}

export interface CapturedSummary {
  whiteCaptured: PieceSymbol[]; // Pieces captured BY White (black pieces)
  blackCaptured: PieceSymbol[]; // Pieces captured BY Black (white pieces)
  materialDiff: number; // Positive = White ahead, Negative = Black ahead
}

export interface EndOfGameSnapshot {
  winner: Color | 'draw';
  reason: string;
  totalMoves: number;
  capturesCount: number;
  brilliantCount: number;
  greatCount: number;
  finalWinPct: number;
  finalEvalLabel: string;
  playerWon: boolean | null;
  winRateSeries: number[];
}

export interface HintArrow {
  from: Square;
  to: Square;
  san: string;
  evalLabel: string;
}

export const DIFFICULTIES: DifficultyConfig[] = [
  {
    id: 'beginner',
    name: '入门',
    elo: '800',
    description: '轻松休闲，适合熟悉规则',
    maxDepth: 1,
    timeBudgetMs: 120,
    quiescenceDepth: 0,
    noiseCp: 160,
    blunderChance: 0.22,
  },
  {
    id: 'club',
    name: '进阶',
    elo: '1200',
    description: '注重基本战术与吃子',
    maxDepth: 2,
    timeBudgetMs: 220,
    quiescenceDepth: 1,
    noiseCp: 65,
    blunderChance: 0.08,
  },
  {
    id: 'advanced',
    name: '高手',
    elo: '1600',
    description: '兼顾子力布局与中局攻防',
    maxDepth: 2,
    timeBudgetMs: 360,
    quiescenceDepth: 2,
    noiseCp: 20,
    blunderChance: 0,
  },
  {
    id: 'master',
    name: '大师',
    elo: '2000',
    description: '深度剪枝计算与战术捕获',
    maxDepth: 3,
    timeBudgetMs: 520,
    quiescenceDepth: 3,
    noiseCp: 6,
    blunderChance: 0,
  },
  {
    id: 'grandmaster',
    name: '特级大师',
    elo: '2300',
    description: '全力迭代加深搜索与杀棋优先',
    maxDepth: 4,
    timeBudgetMs: 760,
    quiescenceDepth: 4,
    noiseCp: 0,
    blunderChance: 0,
  },
];

export const DIFFICULTY_MAP: Record<DifficultyId, DifficultyConfig> = DIFFICULTIES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<DifficultyId, DifficultyConfig>,
);
