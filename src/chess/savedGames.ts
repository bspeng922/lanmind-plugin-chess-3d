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

function validSavedGame(game: unknown): game is SavedGame {
  if (!game || typeof game !== 'object') return false;
  const value = game as Partial<SavedGame>;
  return typeof value.id === 'string' && value.id.length > 0 && typeof value.title === 'string'
    && typeof value.savedAt === 'string' && typeof value.result === 'string'
    && (value.mode === 'ai' || value.mode === 'lan' || value.mode === 'local')
    && ['beginner', 'club', 'advanced', 'master', 'grandmaster'].includes(value.difficulty ?? '')
    && (value.playerColor === 'w' || value.playerColor === 'b')
    && Array.isArray(value.moves) && value.moves.every((move) => typeof move === 'string');
}

async function readLibrary(): Promise<unknown[]> {
  const storage = window.LanMind?.storage;
  const games = storage
    ? await storage.get(STORAGE_KEY)
    : JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? 'null');
  if (games === null) return [];
  if (!Array.isArray(games)) {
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
    const library = await readLibrary();
    const games = update(library.filter(validSavedGame));
    const stored = [...games, ...library.filter((game) => !validSavedGame(game))];
    const storage = window.LanMind?.storage;
    if (storage) {
      await storage.set(STORAGE_KEY, stored);
    } else {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
    }
    return games;
  });
}

export function loadSavedGames(): Promise<SavedGame[]> {
  return enqueue(async () => (await readLibrary()).filter(validSavedGame));
}

export function saveGameToStorage(game: SavedGame): Promise<SavedGame[]> {
  return updateSavedGames((games) => [game, ...games.filter((saved) => saved.id !== game.id)].slice(0, 20));
}

export function deleteSavedGameFromStorage(id: string): Promise<SavedGame[]> {
  return updateSavedGames((games) => games.filter((game) => game.id !== id));
}
