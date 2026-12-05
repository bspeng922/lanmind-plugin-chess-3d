import assert from 'node:assert/strict';
import test from 'node:test';
import { deleteSavedGameFromStorage, loadSavedGames, saveGameToStorage } from './savedGames';
import type { SavedGame } from './types';

const game: SavedGame = {
  id: 'old', title: 'First game', savedAt: '2026-12-01', mode: 'local',
  difficulty: 'club', playerColor: 'w', result: '', moves: ['e4'],
};

test('a damaged record stays recoverable while valid games can be loaded and edited', async (t) => {
  const corrupt = { id: 'corrupt', title: 'Damaged', moves: [99] };
  let stored: unknown = [corrupt, game];
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', { configurable: true, value: {
    LanMind: { storage: {
      async get() { return stored; },
      async set(_key: string, value: unknown) { stored = value; },
    } },
  } });
  t.after(() => {
    if (descriptor) Object.defineProperty(globalThis, 'window', descriptor);
    else Reflect.deleteProperty(globalThis, 'window');
  });
  assert.deepEqual(await loadSavedGames(), [game]);
  const next = { ...game, id: 'new' };
  assert.deepEqual(await saveGameToStorage(next), [next, game]);
  assert.deepEqual(await deleteSavedGameFromStorage(game.id), [next]);
  assert.deepEqual(stored, [next, corrupt]);
  stored = { unreadable: true };
  await assert.rejects(saveGameToStorage(next), /Invalid saved game library/);
  assert.deepEqual(stored, { unreadable: true });
});
