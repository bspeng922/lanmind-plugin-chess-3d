import { useEffect, useRef, useState } from 'react';
import { Chess, type Color } from 'chess.js';
import { buildReplayHistory } from './classicGames';
import type { MoveRecord } from './types';

export interface LanPeer {
  id: string;
  name: string;
}

interface LanSession {
  incoming: boolean;
  opponent: string;
  connected: boolean;
  expiresAt: number;
  position: {
    id: string;
    revision: number;
    phase: 'waiting' | 'playing' | 'declined' | 'cancelled' | 'expired' | 'finished' | 'interrupted';
    entries: unknown[];
    endedBy: 'host' | 'guest' | null;
  };
}

export interface LanSessionApi {
  peers: () => Promise<LanPeer[]>;
  state: () => Promise<LanSession | null>;
  invite: (peerId: string) => Promise<LanSession>;
  cancel: (id: string) => Promise<LanSession>;
  append: (id: string, index: number, uci: string, complete: boolean) => Promise<LanSession>;
  end: (id: string) => Promise<LanSession>;
  leave: (id: string) => Promise<null>;
}

type Result = {
  winner: Color | 'draw';
  reason: 'checkmate' | 'stalemate' | 'insufficientMaterial' | 'repetition' | 'fiftyMove' | 'resigned';
};

export interface LanMatch extends LanSession {
  color: Color;
  history: MoveRecord[];
  outcome: Result | null;
  invalid: boolean;
}

function outcome(board: Chess): Result | null {
  if (board.isCheckmate()) return { winner: board.turn() === 'w' ? 'b' : 'w', reason: 'checkmate' };
  if (board.isStalemate()) return { winner: 'draw', reason: 'stalemate' };
  if (board.isInsufficientMaterial()) return { winner: 'draw', reason: 'insufficientMaterial' };
  if (board.isThreefoldRepetition()) return { winner: 'draw', reason: 'repetition' };
  return board.isDrawByFiftyMoves() ? { winner: 'draw', reason: 'fiftyMove' } : null;
}

function isUci(entry: unknown): entry is string {
  return typeof entry === 'string' && /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(entry);
}

export function readLanMatch(session: LanSession, previous: LanMatch | null = null): LanMatch {
  const { position } = session;
  const sameGame = previous?.position.id === position.id;
  if (sameGame && previous.position.revision === position.revision) {
    return previous.connected === session.connected ? previous : { ...previous, connected: session.connected };
  }
  const color = session.incoming ? 'b' : 'w';
  try {
    if (!position.entries.every(isUci)) throw new Error('Invalid LAN move encoding');
    const board = new Chess();
    const history = buildReplayHistory(position.entries, board);
    const result = outcome(board) ?? (position.endedBy
      ? { winner: position.endedBy === 'host' ? 'b' : 'w', reason: 'resigned' } as const
      : null);
    if (position.phase === 'finished' && !result) throw new Error('Invalid LAN result');
    return { ...session, color, history, outcome: result, invalid: false };
  } catch {
    return { ...session, color, history: sameGame ? previous.history : [], outcome: null, invalid: true };
  }
}

export function submitLanMove(api: Pick<LanSessionApi, 'append'>, match: LanMatch, uci: string) {
  const board = new Chess();
  for (const entry of match.position.entries) {
    if (!isUci(entry)) throw new Error('PLUGIN_LAN_INVALID');
    board.move(entry);
  }
  if (board.turn() !== match.color || board.isGameOver() || !isUci(uci)) {
    throw new Error('PLUGIN_LAN_INVALID');
  }
  board.move(uci);
  return api.append(match.position.id, match.history.length, uci, board.isGameOver());
}

export function lanErrorMessage(error: unknown): string {
  const code = error instanceof Error ? (error as Error & { code?: string }).code ?? error.message : String(error);
  switch (code) {
    case 'PLUGIN_LAN_OFFLINE': return '无法连接对方，请稍后重试。';
    case 'PLUGIN_LAN_BUSY':
    case 'PLUGIN_BUSY': return '已有待处理邀请或正在进行的对局。';
    case 'PLUGIN_LAN_STALE': return '邀请已失效或棋局状态已变化。';
    case 'PLUGIN_LAN_INVALID': return '该着法无效，请重试。';
    case 'PLUGIN_LAN_UNAVAILABLE': return '局域网对战暂不可用。';
    default: return '局域网请求失败，请重试。';
  }
}

export function useLanChess(lobbyOpen: boolean) {
  const api = window.LanMind?.lanSessions;
  const [match, setMatch] = useState<LanMatch | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const locked = useRef(false);
  const generation = useRef(0);
  const polling = lobbyOpen || (!match?.invalid && (
    match?.position.phase === 'playing' || match?.position.phase === 'waiting'
  ));

  useEffect(() => {
    if (!api) return;
    let active = true;
    let running = false;
    let timer: number | undefined;
    const refresh = async () => {
      if (running) return;
      if (timer !== undefined) window.clearTimeout(timer);
      running = true;
      const stamp = generation.current;
      try {
        if (locked.current) return;
        const value = await api.state();
        if (active && stamp === generation.current) {
          setMatch(previous => value ? readLanMatch(value, previous) : null);
        }
      } catch (cause) {
        if (active && stamp === generation.current && polling) setError(lanErrorMessage(cause));
      } finally {
        running = false;
        if (active && polling) timer = window.setTimeout(() => void refresh(), 1200);
      }
    };
    const activated = () => { void refresh(); };
    window.addEventListener('lanmind:lan-session', activated);
    void refresh();
    return () => {
      active = false;
      window.removeEventListener('lanmind:lan-session', activated);
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [api, polling]);

  const run = async (action: (api: LanSessionApi) => Promise<LanSession | null>) => {
    if (!api || locked.current) return false;
    generation.current++;
    locked.current = true;
    setPending(true);
    setError('');
    try {
      const value = await action(api);
      setMatch(previous => value ? readLanMatch(value, previous) : null);
      return true;
    } catch (cause) {
      setError(lanErrorMessage(cause));
      return false;
    } finally {
      locked.current = false;
      setPending(false);
    }
  };

  return { api, match, pending, error, run };
}
