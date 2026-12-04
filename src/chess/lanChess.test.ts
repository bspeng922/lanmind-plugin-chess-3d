import assert from 'node:assert/strict';
import test from 'node:test';
import { readLanMatch, submitLanMove, type LanSessionApi } from './lanChess';

function session(entries: unknown[], phase: 'playing' | 'finished' = 'playing', incoming = false) {
  return {
    incoming, opponent: 'Test peer', connected: true, expiresAt: 0,
    position: { id: 'test-match', revision: entries.length + 1, entries, phase, endedBy: null },
  };
}

test('LAN replays validate standard UCI castling, en passant, and underpromotion', () => {
  const castle = readLanMatch(session(['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1e2', 'g8f6', 'e1g1']));
  assert.equal(castle.history[6]?.san, 'O-O');
  const passant = readLanMatch(session(['e2e4', 'a7a6', 'e4e5', 'd7d5', 'e5d6']));
  assert.equal(passant.history[4]?.san, 'exd6');
  assert.equal(passant.history[4]?.captured, 'p');
  const promoted = readLanMatch(session(['a2a4', 'b7b5', 'a4b5', 'h7h6', 'b5b6', 'h6h5', 'b6b7', 'h5h4', 'b7a8n']));
  assert.equal(promoted.history[8]?.promotion, 'n');
  assert.equal(promoted.history[8]?.captured, 'r');
});

test('LAN match derives the outcome from the board and preserves the last valid position', () => {
  const mate = readLanMatch(session(['f2f3', 'e7e5', 'g2g4', 'd8h4'], 'finished', true));
  assert.equal(mate.color, 'b');
  assert.deepEqual(mate.outcome, { winner: 'b', reason: 'checkmate' });
  const repetition = readLanMatch(session(['g1f3', 'g8f6', 'f3g1', 'f6g8', 'g1f3', 'g8f6', 'f3g1', 'f6g8'], 'finished'));
  assert.deepEqual(repetition.outcome, { winner: 'draw', reason: 'repetition' });
  const valid = readLanMatch(session(['e2e4']));
  const invalid = readLanMatch(session(['e2e4', 'e7e4']), valid);
  assert.equal(invalid.invalid, true);
  assert.equal(invalid.history, valid.history);
  assert.equal(readLanMatch(session(['e2e4'], 'finished')).invalid, true);
});

test('LAN move submits the indexed move and completion only after chess validation', async () => {
  const match = readLanMatch(session(['f2f3', 'e7e5', 'g2g4'], 'playing', true));
  const api = {
    append: async (id, index, move, complete) => {
      assert.equal(id, 'test-match');
      assert.equal(index, 3);
      assert.equal(move, 'd8h4');
      assert.equal(complete, true);
      return session([...match.position.entries, move], 'finished', true);
    },
  } satisfies Pick<LanSessionApi, 'append'>;
  assert.throws(() => submitLanMove(api, match, 'd8h5'));
  const result = await submitLanMove(api, match, 'd8h4');
  assert.equal(result.position.phase, 'finished');
});
