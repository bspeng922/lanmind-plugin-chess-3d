import { Chess } from 'chess.js';
import { classifyMoveQuality, cpToWinProbability, evaluatePosition } from './evaluation';
import type { ClassicGame, MoveRecord } from './types';

export const CLASSIC_GAMES: ClassicGame[] = [
  {
    id: 'opera-1858',
    title: '歌剧院之战',
    subtitle: '保罗·莫菲 vs 布伦瑞克公爵联队',
    year: 1858,
    white: 'Paul Morphy',
    black: 'Duke Karl & Count Isouard',
    result: '1-0',
    opening: '菲利多尔防御 (Philidor Defense)',
    description: '巴黎歌剧院包厢内诞生的教材级经典：出子速度、王车易位、弃后引离与底线车将杀一气呵成。',
    moves: [
      'e4', 'e5', 'Nf3', 'd6', 'd4', 'Bg4', 'dxe5', 'Bxf3',
      'Qxf3', 'dxe5', 'Bc4', 'Nf6', 'Qb3', 'Qe7', 'Nc3', 'c6',
      'Bg5', 'b5', 'Nxb5', 'cxb5', 'Bxb5+', 'Nbd7', 'O-O-O', 'Rd8',
      'Rxd7', 'Rxd7', 'Rd1', 'Qe6', 'Bxd7+', 'Nxd7', 'Qb8+', 'Nxb8',
      'Rd8#',
    ],
  },
  {
    id: 'immortal-1851',
    title: '不朽对局',
    subtitle: '阿道夫·安德森 vs 基泽里茨基',
    year: 1851,
    white: 'Adolf Anderssen',
    black: 'Lionel Kieseritzky',
    result: '1-0',
    opening: '王翼弃兵 (King\'s Gambit)',
    description: '浪漫主义时代巅峰杰作：白方连弃双车、一象与王后，仅凭三枚轻子在中心织就绝杀之网。',
    moves: [
      'e4', 'e5', 'f4', 'exf4', 'Bc4', 'Qh4+', 'Kf1', 'b5',
      'Bxb5', 'Nf6', 'Nf3', 'Qh6', 'd3', 'Nh5', 'Nh4', 'Qg5',
      'Nf5', 'c6', 'g4', 'Nf6', 'Rg1', 'cxb5', 'h4', 'Qg6',
      'h5', 'Qg5', 'Qf3', 'Ng8', 'Bxf4', 'Qf6', 'Nc3', 'Bc5',
      'Nd5', 'Qxb2', 'Bd6', 'Bxg1', 'e5', 'Qxa1+', 'Ke2', 'Na6',
      'Nxg7+', 'Kd8', 'Qf6+', 'Nxf6', 'Be7#',
    ],
  },
  {
    id: 'century-1956',
    title: '世纪对局',
    subtitle: '唐纳德·伯恩 vs 13岁鲍比·菲舍尔',
    year: 1956,
    white: 'Donald Byrne',
    black: 'Bobby Fischer',
    result: '0-1',
    opening: '格林菲尔德防御 (Grünfeld Defense)',
    description: '年仅13岁的菲舍尔走出惊世骇俗的 17...Be6!! 弃后妙手，以精密的马象双车连环配合将白王围杀。',
    moves: [
      'Nf3', 'Nf6', 'c4', 'g6', 'Nc3', 'Bg7', 'd4', 'O-O',
      'Bf4', 'd5', 'Qb3', 'dxc4', 'Qxc4', 'c6', 'e4', 'Nbd7',
      'Rd1', 'Nb6', 'Qc5', 'Bg4', 'Bg5', 'Na4', 'Qa3', 'Nxc3',
      'bxc3', 'Nxe4', 'Bxe7', 'Qb6', 'Bc4', 'Nxc3', 'Bc5', 'Rfe8+',
      'Kf1', 'Be6', 'Bxb6', 'Bxc4+', 'Kg1', 'Ne2+', 'Kf1', 'Nxd4+',
      'Kg1', 'Ne2+', 'Kf1', 'Nc3+', 'Kg1', 'axb6', 'Qb4', 'Ra4',
      'Qxb6', 'Nxd1', 'h3', 'Rxa2', 'Kh2', 'Nxf2', 'Re1', 'Rxe1',
      'Qd8+', 'Bf8', 'Nxe1', 'Bd5', 'Nf3', 'Ne4', 'Qb8', 'b5',
      'h4', 'h5', 'Ne5', 'Kg7', 'Kg1', 'Bc5+', 'Kf1', 'Ng3+',
      'Ke1', 'Bb4+', 'Kd1', 'Bb3+', 'Kc1', 'Ne2+', 'Kb1', 'Nc3+',
      'Kc1', 'Rc2#',
    ],
  },
  {
    id: 'deepblue-1997',
    title: '深蓝决胜局',
    subtitle: 'IBM 深蓝 vs 加里·卡斯帕罗夫 (第6局)',
    year: 1997,
    white: 'Deep Blue',
    black: 'Garry Kasparov',
    result: '1-0',
    opening: '卡罗-卡恩防御 (Caro-Kann Defense)',
    description: '人机对弈史上的分水岭之战：白方第8步惊艳弃马 e6，彻底摧毁黑王安全结构，19回合迫使棋王认负。',
    moves: [
      'e4', 'c6', 'd4', 'd5', 'Nc3', 'dxe4', 'Nxe4', 'Nd7',
      'Ng5', 'Ngf6', 'Bd3', 'e6', 'N1f3', 'h6', 'Nxe6', 'Qe7',
      'O-O', 'fxe6', 'Bg6+', 'Kd8', 'Bf4', 'b5', 'a4', 'Bb7',
      'Re1', 'Nd5', 'Bg3', 'Kc8', 'axb5', 'cxb5', 'Qd3', 'Bc6',
      'Bf5', 'exf5', 'Rxe7', 'Bxe7', 'c4',
    ],
  },
];

/**
 * Replays an array of SAN moves from initial position and produces a full
 * MoveRecord history with live centipawn evaluation, win-rate curve, and move classifications.
 */
export function buildReplayHistory(sans: readonly string[], chess = new Chess()): MoveRecord[] {
  const records: MoveRecord[] = [];
  let prevCp = evaluatePosition(chess);

  for (let i = 0; i < sans.length; i++) {
    const move = chess.move(sans[i]);
    if (!move) {
      throw new Error(`Invalid SAN move at ply ${i + 1}: ${sans[i]}`);
    }
    const evalCp = evaluatePosition(chess);
    const winProb = cpToWinProbability(evalCp);
    const isCheckmate = chess.isCheckmate();
    const quality = classifyMoveQuality(prevCp, evalCp, move.color, isCheckmate);

    records.push({
      ply: i + 1,
      san: move.san,
      from: move.from,
      to: move.to,
      color: move.color,
      piece: move.piece,
      captured: move.captured,
      promotion: move.promotion,
      fen: chess.fen(),
      evalCp,
      whiteWinPct: winProb.white,
      evalLabel: winProb.label,
      quality,
      isCheck: chess.inCheck(),
      isCheckmate,
    });
    prevCp = evalCp;
  }

  return records;
}
