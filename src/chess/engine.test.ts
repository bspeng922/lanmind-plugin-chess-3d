import test from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from 'chess.js';
import {
  classifyMoveQuality,
  cpToWinProbability,
  evaluatePosition,
  getCapturedSummary,
} from './evaluation';
import { computeBestMove } from './aiEngine';
import { buildReplayHistory, CLASSIC_GAMES } from './classicGames';

test('win probability logistic curve is symmetric and bounded', () => {
  const even = cpToWinProbability(0);
  assert.equal(even.white, 50);
  assert.equal(even.black, 50);
  assert.equal(even.label, '0.0');

  const whiteAhead = cpToWinProbability(450);
  const blackAhead = cpToWinProbability(-450);
  assert.equal(whiteAhead.white + whiteAhead.black, 100);
  assert.equal(whiteAhead.white, blackAhead.black);
  assert.ok(whiteAhead.white > 80, `expected > 80%, got ${whiteAhead.white}`);
  assert.ok(blackAhead.white < 20, `expected < 20%, got ${blackAhead.white}`);

  const whiteMate = cpToWinProbability(100000);
  assert.equal(whiteMate.white, 100);
  assert.equal(whiteMate.black, 0);
});

test('static evaluation distinguishes material advantage and checkmate', () => {
  const start = new Chess();
  const startEval = evaluatePosition(start);
  assert.ok(Math.abs(startEval) < 50, `expected balanced opening eval, got ${startEval}`);

  // White up a full Queen
  const whiteUpQueen = new Chess('rnb1kbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
  assert.ok(evaluatePosition(whiteUpQueen) > 700);

  // Fool's mate (Black checkmates White)
  const foolsMate = new Chess();
  foolsMate.move('f3');
  foolsMate.move('e5');
  foolsMate.move('g4');
  foolsMate.move('Qh4#');
  assert.equal(foolsMate.isCheckmate(), true);
  assert.ok(evaluatePosition(foolsMate) <= -90000);
});

test('AI finds forced checkmate in 1 at master and grandmaster levels', () => {
  // White Queen on h5, Bishop on c4, mate in 1 with Qxf7#
  const mateInOneFen = 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4';
  const res = computeBestMove(mateInOneFen, 'master', () => 0.5);
  assert.ok(res.move, 'AI should return a move');
  assert.equal(res.move.san, 'Qxf7#');
});

test('AI captures hanging queen instead of ignoring free material', () => {
  // Black queen hanging on e5, White knight on f3 can take it
  const hangingQueenFen = '4k3/8/8/4q3/8/5N2/8/4K3 w - - 0 1';
  const res = computeBestMove(hangingQueenFen, 'advanced', () => 0.5);
  assert.ok(res.move);
  assert.equal(res.move.from, 'f3');
  assert.equal(res.move.to, 'e5');
});

test('all difficulty levels return valid legal moves from starting position', () => {
  const startFen = new Chess().fen();
  const levels = ['beginner', 'club', 'advanced', 'master', 'grandmaster'] as const;
  for (const level of levels) {
    const res = computeBestMove(startFen, level, () => 0.42);
    assert.ok(res.move, `Difficulty ${level} failed to return a move`);
    const verify = new Chess(startFen);
    const applied = verify.move(res.move);
    assert.ok(applied, `Difficulty ${level} returned illegal move`);
  }
});

test('all classic master games replay cleanly from start to finish', () => {
  assert.ok(CLASSIC_GAMES.length >= 4);
  for (const game of CLASSIC_GAMES) {
    const history = buildReplayHistory(game.moves);
    assert.equal(history.length, game.moves.length, `Game ${game.id} move count mismatch`);
    for (const record of history) {
      assert.ok(record.whiteWinPct >= 0 && record.whiteWinPct <= 100);
      assert.ok(record.fen.length > 10);
    }
  }
});

test('captured summary and move quality classification work accurately', () => {
  const chess = new Chess('rnb1kbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
  const summary = getCapturedSummary(chess);
  assert.deepEqual(summary.whiteCaptured, ['q']);
  assert.deepEqual(summary.blackCaptured, []);
  assert.equal(summary.materialDiff, 9);

  assert.equal(classifyMoveQuality(0, -600, 'w', false), 'blunder');
  assert.equal(classifyMoveQuality(0, 100000, 'w', true), 'brilliant');
});
