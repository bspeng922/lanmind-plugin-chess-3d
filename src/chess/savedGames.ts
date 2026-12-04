import type { SavedGame } from './types';
import type { LanSessionApi } from './lanChess';

declare global {
  interface Window {
    LanMind?: {
      lanSessions?: LanSessionApi;
      storage: {
        get(key: string): Promise<unknown>;
        set(key: string, value: unknown): Promise<void>;
      };
    };
  }
}

const STORAGE_KEY = 'yijing_chess_saved_games_v1';
let pendingOperation: Promise<unknown> = Promise.resolve();

async function readSavedGames(): Promise<SavedGame[]> {
  const storage = window.LanMind?.storage;
  const games = storage
    ? await storage.get(STORAGE_KEY)
    : JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? 'null');
  if (games === null) return [];
  if (!Array.isArray(games) || games.some((game) => (
    !game || typeof game.id !== 'string' || typeof game.title !== 'string'
    || !Array.isArray(game.moves) || game.moves.some((move: unknown) => typeof move !== 'string')
  ))) {
    throw new Error('Invalid saved game library');
  }
  return games;
}

function enqueue(operation: () => Promise<SavedGame[]>): Promise<SavedGame[]> {
  const result = pendingOperation.then(operation);
  pendingOperation = result.catch(() => undefined);
  return result;
}

function updateSavedGames(update: (games: SavedGame[]) => SavedGame[]): Promise<SavedGame[]> {
  return enqueue(async () => {
    const games = update(await readSavedGames());
    const storage = window.LanMind?.storage;
    if (storage) {
      await storage.set(STORAGE_KEY, games);
    } else {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(games));
    }
    return games;
  });
}

export function loadSavedGames(): Promise<SavedGame[]> {
  return enqueue(readSavedGames);
}

export function saveGameToStorage(game: SavedGame): Promise<SavedGame[]> {
  return updateSavedGames((games) => [game, ...games.filter((saved) => saved.id !== game.id)].slice(0, 20));
}

export function deleteSavedGameFromStorage(id: string): Promise<SavedGame[]> {
  return updateSavedGames((games) => games.filter((game) => game.id !== id));
}
