import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Color, type Move, type PieceSymbol, type Square } from 'chess.js';
import { soundEngine } from './audio/soundEngine';
import { computeBestMove, computeBestMoveAsync } from './chess/aiEngine';
import { buildReplayHistory } from './chess/classicGames';
import { submitLanMove, useLanChess, type LanMatch } from './chess/lanChess';
import {
  deleteSavedGameFromStorage,
  loadSavedGames,
  saveGameToStorage,
} from './chess/savedGames';
import {
  classifyMoveQuality,
  cpToWinProbability,
  evaluatePosition,
  getCapturedSummary,
} from './chess/evaluation';
import {
  DIFFICULTY_MAP,
  type AppPhase,
  type CameraPresetId,
  type ClassicGame,
  type DifficultyId,
  type EndOfGameSnapshot,
  type GameMode,
  type HintArrow,
  type MoveRecord,
  type QualityLevel,
  type SavedGame,
  type ThemeId,
} from './chess/types';
import { BottomDock } from './components/BottomDock';
import { ChessViewport, type ChessViewportHandle } from './components/ChessViewport';
import { GameHud } from './components/GameHud';
import { GameOverModal, PauseModal, PromotionModal } from './components/GameModals';
import { LanLobby } from './components/LanLobby';
import { ReplayDrawer } from './components/ReplayDrawer';
import { TitleOverlay } from './components/TitleOverlay';
import { isComposingKeyboardEvent } from './keyboard';
import type { MoveAnimationSpec, SceneBoardState } from './scene/ChessSceneController';
import { useEnvironmentPreferences } from './scene/useEnvironmentPreferences';

const INITIAL_FEN = new Chess().fen();
type MoveInput = { from: Square; to: Square; promotion?: PieceSymbol };

const LAN_END_REASON = {
  checkmate: '将死',
  stalemate: '逼和（无合法着法）',
  insufficientMaterial: '子力不足判和',
  repetition: '三次重复局面判和',
  fiftyMove: '五十回合规则判和',
  resigned: '认输',
} satisfies Record<NonNullable<LanMatch['outcome']>['reason'], string>;

function findKingSquare(chess: Chess, color: Color): Square | null {
  const board = chess.board();
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const cell = board[r][c];
      if (cell && cell.type === 'k' && cell.color === color) {
        return cell.square;
      }
    }
  }
  return null;
}

export default function App() {
  const autoStart = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('autostart') === '1';
  }, []);

  const [phase, setPhase] = useState<AppPhase>(autoStart ? 'playing' : 'title');
  const [gameMode, setGameMode] = useState<GameMode>('ai');
  const lan = useLanChess(phase === 'title' && gameMode === 'lan');
  const environment = useEnvironmentPreferences();
  const [playerColor, setPlayerColor] = useState<Color>('w');
  const [difficulty, setDifficulty] = useState<DifficultyId>('advanced');
  const [themeId, setThemeId] = useState<ThemeId>('obsidian_gold');
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('classic');
  const [quality, setQuality] = useState<QualityLevel>('balanced');
  const [showCoords, setShowCoords] = useState(true);
  const [muted, setMuted] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Core game & replay state
  const [history, setHistory] = useState<MoveRecord[]>([]);
  const [currentPly, setCurrentPly] = useState(0);
  const [activeReplayLabel, setActiveReplayLabel] = useState<string | null>(null);
  const [isAutoPlaying, setIsAutoPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [savedGames, setSavedGames] = useState<SavedGame[]>([]);
  const [storageError, setStorageError] = useState('');

  // Live board interaction state
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{ from: Square; to: Square } | null>(
    null,
  );
  const [lastAnimation, setLastAnimation] = useState<MoveAnimationSpec | null>(null);
  const [hintArrow, setHintArrow] = useState<HintArrow | null>(null);
  const [isAiThinking, setIsAiThinking] = useState(false);
  const [endSnapshot, setEndSnapshot] = useState<EndOfGameSnapshot | null>(null);

  const viewportRef = useRef<ChessViewportHandle | null>(null);
  const aiTokenRef = useRef(0);
  const gameOverTimerRef = useRef<number | null>(null);
  const appliedLanMatch = useRef<{ id: string; ply: number; finished: boolean } | null>(null);

  useEffect(() => {
    let active = true;
    void loadSavedGames().then(
      (games) => { if (active) setSavedGames(games); },
      () => { if (active) setStorageError('棋谱读取失败'); },
    );
    return () => { active = false; };
  }, []);

  const applyStorageUpdate = useCallback(async (update: Promise<SavedGame[]>, errorMessage: string) => {
    try {
      setSavedGames(await update);
      setStorageError('');
      return true;
    } catch {
      setStorageError(errorMessage);
      return false;
    }
  }, []);

  // Sync document.body.dataset.state for deterministic game shell state visibility
  useEffect(() => {
    document.body.dataset.state = phase;
  }, [phase]);

  // Derived active FEN & Chess instance for the currently viewed ply
  const currentFen = currentPly === 0 ? INITIAL_FEN : history[currentPly - 1]?.fen ?? INITIAL_FEN;
  const chessInstance = useMemo(() => new Chess(currentFen), [currentFen]);
  const isReplayBrowsing = currentPly < history.length || activeReplayLabel !== null;

  const currentEval = useMemo(() => {
    if (currentPly > 0 && history[currentPly - 1]) {
      const rec = history[currentPly - 1];
      return { cp: rec.evalCp, whiteWinPct: rec.whiteWinPct, label: rec.evalLabel };
    }
    const cp = evaluatePosition(chessInstance);
    const prob = cpToWinProbability(cp);
    return { cp, whiteWinPct: prob.white, label: prob.label };
  }, [chessInstance, currentPly, history]);

  const capturedSummary = useMemo(() => getCapturedSummary(chessInstance), [chessInstance]);

  // Legal targets for the currently selected square
  const legalTargets = useMemo(() => {
    if (!selectedSquare || isReplayBrowsing || phase !== 'playing') return [];
    const moves = chessInstance.moves({ square: selectedSquare, verbose: true });
    const seen = new Set<Square>();
    const list: Array<{ square: Square; isCapture: boolean }> = [];
    for (const m of moves) {
      if (seen.has(m.to)) continue;
      seen.add(m.to);
      list.push({ square: m.to, isCapture: Boolean(m.captured) });
    }
    return list;
  }, [chessInstance, isReplayBrowsing, phase, selectedSquare]);

  const checkSquare = useMemo(() => {
    if (!chessInstance.inCheck()) return null;
    return findKingSquare(chessInstance, chessInstance.turn());
  }, [chessInstance]);

  const lastMoveHighlight = useMemo(() => {
    if (currentPly === 0 || !history[currentPly - 1]) return null;
    const rec = history[currentPly - 1];
    return { from: rec.from, to: rec.to };
  }, [currentPly, history]);

  const sceneBoardState: SceneBoardState = useMemo(
    () => ({
      fen: currentFen,
      selectedSquare,
      legalTargets,
      lastMove: lastMoveHighlight,
      checkSquare,
      hintArrow,
      lastAnimation,
    }),
    [checkSquare, currentFen, hintArrow, lastAnimation, lastMoveHighlight, legalTargets, selectedSquare],
  );

  const cancelPendingAsync = useCallback(() => {
    aiTokenRef.current++;
    setIsAiThinking(false);
    setIsAutoPlaying(false);
    if (gameOverTimerRef.current !== null) {
      window.clearTimeout(gameOverTimerRef.current);
      gameOverTimerRef.current = null;
    }
  }, []);

  const persistFinishedMatch = useCallback(
    (finalHistory: MoveRecord[], resultText: string, match?: LanMatch) => {
      if (finalHistory.length === 0) return;
      const now = new Date();
      const stamp = `${now.getMonth() + 1}/${now.getDate()} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const diffName = DIFFICULTY_MAP[difficulty].name;
      const saved: SavedGame = {
        id: match ? `lan_${match.position.id}` : `match_${Date.now()}`,
        title: match ? `局域网 · ${match.opponent}` : `人机对局 · ${diffName}`,
        savedAt: stamp,
        mode: match ? 'lan' : 'ai',
        difficulty,
        playerColor: match?.color ?? playerColor,
        result: resultText,
        moves: finalHistory.map((m) => m.san),
      };
      void applyStorageUpdate(saveGameToStorage(saved), '棋谱自动保存失败');
    },
    [applyStorageUpdate, difficulty, playerColor],
  );

  const triggerGameOver = useCallback(
    (
      winner: Color | 'draw',
      reason: string,
      finalHistory: MoveRecord[],
      finalWinPct: number,
      finalEvalLabel: string,
      boardForKing: Chess,
      match?: LanMatch,
    ) => {
      const capturesCount = finalHistory.filter((m) => Boolean(m.captured)).length;
      const brilliantCount = finalHistory.filter((m) => m.quality === 'brilliant').length;
      const greatCount = finalHistory.filter((m) => m.quality === 'great').length;
      const playerWon = winner === 'draw' ? null : winner === (match?.color ?? playerColor);
      const snapshot: EndOfGameSnapshot = {
        winner,
        reason,
        totalMoves: Math.ceil(finalHistory.length / 2),
        capturesCount,
        brilliantCount,
        greatCount,
        finalWinPct,
        finalEvalLabel,
        playerWon,
        winRateSeries: finalHistory.map((m) => m.whiteWinPct),
      };
      const resultCode = winner === 'draw' ? '1/2-1/2' : winner === 'w' ? '1-0' : '0-1';
      persistFinishedMatch(finalHistory, resultCode, match);

      const outcome: 'victory' | 'defeat' | 'draw' =
        winner === 'draw' ? 'draw' : playerWon === false ? 'defeat' : 'victory';
      soundEngine.playGameOver(outcome);

      // Launch dramatic 3D King topple + sweeping camera + golden particle celebration
      const losingColor: Color | null = winner === 'draw' ? null : winner === 'w' ? 'b' : 'w';
      const losingKingSq = losingColor ? findKingSquare(boardForKing, losingColor) : null;
      viewportRef.current?.triggerSettlementShow(winner, losingKingSq);

      gameOverTimerRef.current = window.setTimeout(() => {
        setEndSnapshot(snapshot);
        setPhase('gameover');
      }, 650);
    },
    [persistFinishedMatch, playerColor],
  );

  useEffect(() => {
    const match = lan.match;
    if (!match) return;
    const { id, phase: matchPhase } = match.position;
    if (matchPhase === 'waiting' && phase === 'title') setGameMode('lan');
    if (matchPhase !== 'playing' && matchPhase !== 'finished') return;
    const previous = appliedLanMatch.current;
    const joining = previous?.id !== id;
    const finished = Boolean(match.outcome);
    const records = match.history;
    if (!joining && previous.ply === records.length && previous.finished === finished) return;
    const last = records[records.length - 1];
    appliedLanMatch.current = { id, ply: records.length, finished };
    if (joining) {
      cancelPendingAsync();
      viewportRef.current?.clearSettlementShow();
      viewportRef.current?.setCameraPreset(cameraPreset, match.color);
      setGameMode('lan');
      setPlayerColor(match.color);
      setActiveReplayLabel(null);
      setEndSnapshot(null);
      setDrawerOpen(false);
      setPhase('playing');
    }
    setHistory(records);
    setCurrentPly(ply => joining || ply >= previous.ply || finished ? records.length : ply);
    setSelectedSquare(null);
    setPendingPromotion(null);
    setHintArrow(null);
    if (!joining && !finished && last && records.length === previous.ply + 1) {
      setLastAnimation({
        from: last.from,
        to: last.to,
        piece: last.piece,
        color: last.color,
        isCastle: last.san.startsWith('O-O'),
        isPromotion: Boolean(last.promotion),
        isCapture: Boolean(last.captured),
        capturedPiece: last.captured,
        capturedColor: last.captured ? (last.color === 'w' ? 'b' : 'w') : undefined,
        isCheck: last.isCheck,
        checkKingSquare: last.isCheck ? findKingSquare(new Chess(last.fen), last.color === 'w' ? 'b' : 'w') : null,
      });
      if (last.promotion) soundEngine.playPromotion();
      else if (last.san.startsWith('O-O')) soundEngine.playCastle();
      else if (last.isCheck) soundEngine.playCheck();
      else if (last.captured) soundEngine.playCapture();
      else soundEngine.playMove(last.piece);
    } else {
      setLastAnimation(null);
    }
    if (match.outcome) {
      const { winner, reason } = match.outcome;
      const board = new Chess(last?.fen ?? INITIAL_FEN);
      const winPct = winner === 'draw' ? 50 : winner === 'w' ? 100 : 0;
      const resultLabel = reason === 'resigned' && winner !== 'draw'
        ? (winner === 'w' ? '黑方认输' : '白方认输')
        : LAN_END_REASON[reason];
      triggerGameOver(winner, resultLabel, records, winPct, last?.evalLabel ?? '0.0', board, match);
    }
  }, [lan.match, cameraPreset, cancelPendingAsync, phase, triggerGameOver]);

  const commitMove = useCallback(
    (moveInput: MoveInput | Move) => {
      const nextChess = new Chess(currentFen);
      const prevCp = evaluatePosition(nextChess);
      const executed = nextChess.move(moveInput);
      if (!executed) return false;

      const evalCp = evaluatePosition(nextChess);
      const winProb = cpToWinProbability(evalCp);
      const isCheckmate = nextChess.isCheckmate();
      const isCheck = nextChess.inCheck();
      const isCastle = executed.san === 'O-O' || executed.san === 'O-O-O';
      const isPromotion = Boolean(executed.promotion);
      const qualityTag = classifyMoveQuality(prevCp, evalCp, executed.color, isCheckmate);

      const newRecord: MoveRecord = {
        ply: history.length + 1,
        san: executed.san,
        from: executed.from,
        to: executed.to,
        color: executed.color,
        piece: executed.piece,
        captured: executed.captured,
        promotion: executed.promotion,
        fen: nextChess.fen(),
        evalCp,
        whiteWinPct: winProb.white,
        evalLabel: winProb.label,
        quality: qualityTag,
        isCheck,
        isCheckmate,
      };

      const nextHistory = [...history, newRecord];
      setHistory(nextHistory);
      setCurrentPly(nextHistory.length);
      setSelectedSquare(null);
      setPendingPromotion(null);
      setHintArrow(null);

      const checkKingSq = isCheck ? findKingSquare(nextChess, nextChess.turn()) : null;
      setLastAnimation({
        from: executed.from,
        to: executed.to,
        piece: executed.piece,
        color: executed.color,
        isCapture: Boolean(executed.captured),
        capturedPiece: executed.captured,
        capturedColor: executed.captured ? (executed.color === 'w' ? 'b' : 'w') : undefined,
        isCastle,
        isPromotion,
        isCheck,
        checkKingSquare: checkKingSq,
      });

      // Distinct SFX per action type
      if (isPromotion) {
        soundEngine.playPromotion();
      } else if (isCastle) {
        soundEngine.playCastle();
      } else if (isCheck) {
        soundEngine.playCheck();
      } else if (executed.captured) {
        soundEngine.playCapture();
      } else {
        soundEngine.playMove(executed.piece);
      }

      // Check terminal FIDE outcomes
      if (isCheckmate) {
        triggerGameOver(
          executed.color,
          `${executed.color === 'w' ? '白方' : '黑方'} 将死对手`,
          nextHistory,
          winProb.white,
          winProb.label,
          nextChess,
        );
      } else if (nextChess.isStalemate()) {
        triggerGameOver('draw', '逼和（无合法着法）', nextHistory, 50, '0.0', nextChess);
      } else if (nextChess.isInsufficientMaterial()) {
        triggerGameOver('draw', '子力不足判和', nextHistory, 50, '0.0', nextChess);
      } else if (nextChess.isThreefoldRepetition()) {
        triggerGameOver('draw', '三次重复局面判和', nextHistory, 50, '0.0', nextChess);
      } else if (nextChess.isDraw()) {
        triggerGameOver('draw', '五十回合规则判和', nextHistory, 50, '0.0', nextChess);
      }

      return true;
    },
    [currentFen, history, triggerGameOver],
  );

  const playMove = (move: MoveInput) => {
    if (gameMode !== 'lan') {
      commitMove(move);
      return;
    }
    const match = lan.match;
    if (!match?.connected || match.invalid || match.position.phase !== 'playing' || match.history.length !== history.length) return;
    setPendingPromotion(null);
    const uci = move.from + move.to + (move.promotion ?? '');
    void lan.run(api => submitLanMove(api, match, uci));
  };

  // Trigger AI response automatically when it is AI's turn
  useEffect(() => {
    if (phase !== 'playing' || gameMode !== 'ai' || isReplayBrowsing) return;
    if (chessInstance.isGameOver()) return;
    if (chessInstance.turn() === playerColor) return;

    const token = ++aiTokenRef.current;
    setIsAiThinking(true);

    computeBestMoveAsync(currentFen, difficulty, 280).then((res) => {
      if (aiTokenRef.current !== token) return;
      setIsAiThinking(false);
      if (res.move) {
        commitMove(res.move);
      }
    });
  }, [chessInstance, commitMove, currentFen, difficulty, gameMode, isReplayBrowsing, phase, playerColor]);

  // Replay Auto-Play loop
  useEffect(() => {
    if (!isAutoPlaying) return;
    if (currentPly >= history.length) {
      setIsAutoPlaying(false);
      return;
    }
    const intervalMs = Math.round(950 / playbackSpeed);
    const id = window.setInterval(() => {
      setCurrentPly((prev) => {
        const next = prev + 1;
        if (next > history.length) {
          setIsAutoPlaying(false);
          return prev;
        }
        const rec = history[next - 1];
        if (rec) {
          const isCastle = rec.san === 'O-O' || rec.san === 'O-O-O';
          const isPromo = Boolean(rec.promotion);
          const replayChess = new Chess(rec.fen);
          setLastAnimation({
            from: rec.from,
            to: rec.to,
            piece: rec.piece,
            color: rec.color,
            isCapture: Boolean(rec.captured),
            capturedPiece: rec.captured,
            capturedColor: rec.captured ? (rec.color === 'w' ? 'b' : 'w') : undefined,
            isCastle,
            isPromotion: isPromo,
            isCheck: rec.isCheck,
            checkKingSquare: rec.isCheck ? findKingSquare(replayChess, replayChess.turn()) : null,
          });
          if (isPromo) soundEngine.playPromotion();
          else if (isCastle) soundEngine.playCastle();
          else if (rec.isCheck) soundEngine.playCheck();
          else if (rec.captured) soundEngine.playCapture();
          else soundEngine.playMove(rec.piece);
        }
        if (next >= history.length) {
          setIsAutoPlaying(false);
        }
        return next;
      });
    }, intervalMs);

    return () => window.clearInterval(id);
  }, [currentPly, history, isAutoPlaying, playbackSpeed]);

  const startNewGame = useCallback(() => {
    if (gameMode !== 'ai' || lan.match?.position.phase === 'waiting' || lan.pending) return;
    cancelPendingAsync();
    viewportRef.current?.clearSettlementShow();
    setHistory([]);
    setCurrentPly(0);
    setActiveReplayLabel(null);
    setSelectedSquare(null);
    setPendingPromotion(null);
    setLastAnimation(null);
    setHintArrow(null);
    setEndSnapshot(null);
    setDrawerOpen(false);
    setPhase('playing');
    document.body.dataset.state = 'playing';
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    soundEngine.playCameraSwitch();
    viewportRef.current?.setCameraPreset(cameraPreset, playerColor);
  }, [cameraPreset, cancelPendingAsync, gameMode, lan.match?.position.phase, lan.pending, playerColor]);

  const handleSquareClick = useCallback(
    (square: Square) => {
      if (phase !== 'playing' || isAiThinking || isReplayBrowsing || pendingPromotion) return;
      if (chessInstance.isGameOver()) return;
      if (chessInstance.turn() !== playerColor) return;
      if (gameMode === 'lan' && (!lan.match?.connected || lan.match.invalid || lan.pending || lan.match.position.phase !== 'playing')) return;

      // If a square is already selected, try moving there
      if (selectedSquare) {
        if (selectedSquare === square) {
          setSelectedSquare(null);
          return;
        }

        const candidateMoves = chessInstance.moves({ square: selectedSquare, verbose: true });
        const matching = candidateMoves.filter((m) => m.to === square);
        if (matching.length > 0) {
          // Check if pawn promotion
          if (matching.some((m) => m.promotion)) {
            setPendingPromotion({ from: selectedSquare, to: square });
            return;
          }
          playMove({ from: selectedSquare, to: square });
          return;
        }
      }

      // Otherwise select piece if it belongs to side to move
      const piece = chessInstance.get(square);
      if (piece && piece.color === chessInstance.turn()) {
        setSelectedSquare(square);
        soundEngine.playSelect();
      } else {
        setSelectedSquare(null);
      }
    },
    [
      chessInstance,
      gameMode,
      isAiThinking,
      isReplayBrowsing,
      pendingPromotion,
      phase,
      lan.match,
      lan.pending,
      playMove,
      playerColor,
      selectedSquare,
    ],
  );

  const handleUndo = useCallback(() => {
    if (gameMode !== 'ai' || history.length === 0 || isAiThinking || isReplayBrowsing) return;
    cancelPendingAsync();
    const stepsBack = chessInstance.turn() === playerColor && history.length >= 2 ? 2 : 1;
    const sliced = history.slice(0, Math.max(0, history.length - stepsBack));
    setHistory(sliced);
    setCurrentPly(sliced.length);
    setSelectedSquare(null);
    setHintArrow(null);
    setLastAnimation(null);
    soundEngine.playUndo();
  }, [cancelPendingAsync, chessInstance, gameMode, history, isAiThinking, isReplayBrowsing, playerColor]);

  const handleRequestHint = useCallback(() => {
    if (phase !== 'playing' || isAiThinking || isReplayBrowsing || chessInstance.isGameOver()) return;
    const res = computeBestMove(currentFen, 'master', () => 0.5);
    if (res.move) {
      const prob = cpToWinProbability(res.evalCp);
      setHintArrow({
        from: res.move.from,
        to: res.move.to,
        san: res.move.san,
        evalLabel: prob.label,
      });
      soundEngine.playHint();
    }
  }, [chessInstance, currentFen, isAiThinking, isReplayBrowsing, phase]);

  const handleResign = useCallback(() => {
    if (phase !== 'playing' || isReplayBrowsing) return;
    if (gameMode === 'lan') {
      const match = lan.match;
      if (match?.position.phase === 'playing' && !match.invalid) void lan.run(api => api.end(match.position.id));
      return;
    }
    cancelPendingAsync();
    const loser = playerColor;
    const winner: Color = loser === 'w' ? 'b' : 'w';
    triggerGameOver(
      winner,
      `${loser === 'w' ? '白方' : '黑方'} 主动认输`,
      history,
      winner === 'w' ? 100 : 0,
      winner === 'w' ? '白胜' : '黑胜',
      chessInstance,
    );
  }, [cancelPendingAsync, chessInstance, gameMode, history, isReplayBrowsing, lan, phase, playerColor, triggerGameOver]);

  const returnToLobby = async () => {
    const match = lan.match;
    if (match && !await lan.run(api => api.leave(match.position.id))) return;
    cancelPendingAsync();
    viewportRef.current?.clearSettlementShow();
    appliedLanMatch.current = null;
    setDrawerOpen(false);
    setEndSnapshot(null);
    setPhase('title');
  };

  const handleSeekPly = useCallback(
    (ply: number) => {
      const clamped = Math.max(0, Math.min(history.length, ply));
      const isSingleForward = clamped === currentPly + 1;
      setIsAutoPlaying(false);
      setSelectedSquare(null);
      setHintArrow(null);
      setCurrentPly(clamped);

      if (isSingleForward && history[clamped - 1]) {
        const rec = history[clamped - 1];
        const isCastle = rec.san === 'O-O' || rec.san === 'O-O-O';
        const isPromo = Boolean(rec.promotion);
        const replayChess = new Chess(rec.fen);
        setLastAnimation({
          from: rec.from,
          to: rec.to,
          piece: rec.piece,
          color: rec.color,
          isCapture: Boolean(rec.captured),
          capturedPiece: rec.captured,
          capturedColor: rec.captured ? (rec.color === 'w' ? 'b' : 'w') : undefined,
          isCastle,
          isPromotion: isPromo,
          isCheck: rec.isCheck,
          checkKingSquare: rec.isCheck ? findKingSquare(replayChess, replayChess.turn()) : null,
        });
        if (isPromo) soundEngine.playPromotion();
        else if (isCastle) soundEngine.playCastle();
        else if (rec.isCheck) soundEngine.playCheck();
        else if (rec.captured) soundEngine.playCapture();
        else soundEngine.playMove(rec.piece);
      } else {
        setLastAnimation(null);
      }
    },
    [currentPly, history],
  );

  const handleLoadClassicGame = useCallback(
    (game: ClassicGame) => {
      cancelPendingAsync();
      const built = buildReplayHistory(game.moves);
      setHistory(built);
      setCurrentPly(0);
      setActiveReplayLabel(`${game.title} (${game.year})`);
      setSelectedSquare(null);
      setHintArrow(null);
      setLastAnimation(null);
      setEndSnapshot(null);
      setPhase('playing');
      setDrawerOpen(true);
      document.body.dataset.state = 'playing';
      viewportRef.current?.setCameraPreset('classic', 'w');
    },
    [cancelPendingAsync],
  );

  const handleLoadSavedGame = useCallback(
    (game: SavedGame) => {
      let built: MoveRecord[];
      try {
        built = buildReplayHistory(game.moves);
      } catch {
        setStorageError('这份棋谱无法复盘');
        return;
      }
      setStorageError('');
      cancelPendingAsync();
      setHistory(built);
      setCurrentPly(0);
      setActiveReplayLabel(game.title);
      setSelectedSquare(null);
      setHintArrow(null);
      setLastAnimation(null);
      setEndSnapshot(null);
      setPhase('playing');
      setDrawerOpen(true);
      document.body.dataset.state = 'playing';
    },
    [cancelPendingAsync],
  );

  const handleResumeFromCurrentPly = useCallback(() => {
    cancelPendingAsync();
    const sliced = history.slice(0, currentPly);
    setHistory(sliced);
    setCurrentPly(sliced.length);
    setActiveReplayLabel(null);
    setSelectedSquare(null);
    setHintArrow(null);
    setLastAnimation(null);
    setDrawerOpen(false);
    soundEngine.playSelect();
  }, [cancelPendingAsync, currentPly, history]);

  const handleSaveCurrentGame = useCallback(async () => {
    if (history.length === 0) return false;
    const now = new Date();
    const stamp = `${now.getMonth() + 1}/${now.getDate()} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const saved: SavedGame = {
      id: `save_${Date.now()}`,
      title: activeReplayLabel ?? (gameMode === 'ai' ? `人机存档 · ${DIFFICULTY_MAP[difficulty].name}` : `局域网 · ${lan.match?.opponent || '棋友'}`),
      savedAt: stamp,
      mode: gameMode,
      difficulty,
      playerColor,
      result: chessInstance.isCheckmate()
        ? chessInstance.turn() === 'w'
          ? '0-1'
          : '1-0'
        : '进行中',
      moves: history.map((m) => m.san),
    };
    return applyStorageUpdate(saveGameToStorage(saved), '棋谱保存失败');
  }, [activeReplayLabel, applyStorageUpdate, chessInstance, difficulty, gameMode, history, lan.match?.opponent, playerColor]);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      soundEngine.setMuted(next);
      return next;
    });
  }, []);

  // Global keyboard shortcuts (Title Enter/Space, Pause Esc/P, Dock H, Mute M, Restart R, Replay Arrows)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || isComposingKeyboardEvent(e)) return;
      const target = e.target;
      if (target instanceof HTMLElement && target !== document.body && !target.closest('#root')) return;
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) return;

      if (phase === 'title') {
        if (gameMode === 'ai' && (e.key === 'Enter' || e.key === ' ') && !(target instanceof HTMLButtonElement)) {
          e.preventDefault();
          startNewGame();
        }
        return;
      }

      if (e.key === 'Escape' || e.key.toLowerCase() === 'p') {
        if (gameMode === 'lan') return;
        if (phase === 'playing') {
          e.preventDefault();
          setIsAutoPlaying(false);
          setPhase('paused');
        } else if (phase === 'paused') {
          e.preventDefault();
          setPhase('playing');
        }
        return;
      }

      if (phase !== 'playing') return;

      const key = e.key.toLowerCase();
      if (key === 'h') {
        e.preventDefault();
        setDockCollapsed((c) => !c);
      } else if (key === 'm') {
        e.preventDefault();
        handleToggleMute();
      } else if (key === 'r' && gameMode === 'ai' && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        startNewGame();
      } else if (drawerOpen && e.key === 'ArrowLeft') {
        e.preventDefault();
        handleSeekPly(currentPly - 1);
      } else if (drawerOpen && e.key === 'ArrowRight') {
        e.preventDefault();
        handleSeekPly(currentPly + 1);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentPly, drawerOpen, gameMode, handleSeekPly, handleToggleMute, phase, startNewGame]);

  const matchPhase = lan.match?.position.phase;
  const lanInterrupted = lan.match?.invalid || matchPhase === 'interrupted' || matchPhase === 'cancelled';
  const lanCanLeave = lanInterrupted || matchPhase === 'finished' || lan.match?.connected === false;
  const invitePending = lan.pending || lan.match?.position.phase === 'waiting';

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#0b0e15]">
      {/* Isolated Full-Viewport 3D Three.js Canvas */}
      <ChessViewport
        boardState={sceneBoardState}
        themeId={themeId}
        quality={quality}
        backgroundConfig={environment.background}
        starlightConfig={environment.starlight}
        isTitleMode={phase === 'title'}
        playerColor={playerColor}
        showCoords={showCoords}
        onSquareClick={handleSquareClick}
        viewportRef={viewportRef}
      />

      {/* Title Screen Overlay */}
      {phase === 'title' && (
        <TitleOverlay
          difficulty={difficulty}
          playerColor={playerColor}
          gameMode={gameMode}
          invitePending={invitePending}
          lanLobby={
            <LanLobby
              api={lan.api}
              match={lan.match}
              pending={lan.pending}
              error={lan.error}
              onInvite={id => { void lan.run(api => api.invite(id)); }}
              onCancel={() => {
                const match = lan.match;
                if (match) void lan.run(api => api.cancel(match.position.id));
              }}
            />
          }
          onSelectDifficulty={setDifficulty}
          onSelectColor={setPlayerColor}
          onSelectMode={setGameMode}
          onStartGame={startNewGame}
          onOpenClassicReplays={() => {
            if (invitePending) return;
            setGameMode('ai');
            setPhase('playing');
            document.body.dataset.state = 'playing';
            setDrawerOpen(true);
            viewportRef.current?.setCameraPreset('classic', 'w');
          }}
        />
      )}

      {/* Playing HUD & Collapsible Bottom Control Dock */}
      {phase !== 'title' && (
        <>
          <GameHud
            turn={chessInstance.turn()}
            gameMode={gameMode}
            opponent={lan.match?.opponent}
            lanStatus={gameMode === 'lan' ? lan.error || (lanInterrupted ? '对局已中断'
              : lan.match?.connected === false ? '对方已离线，等待重新连接…' : lan.pending ? '正在同步…' : '') : ''}
            canReturnToLobby={gameMode === 'lan' && lanCanLeave && phase !== 'gameover'}
            onReturnToLobby={() => void returnToLobby()}
            playerColor={playerColor}
            difficulty={difficulty}
            isAiThinking={isAiThinking}
            isCheck={chessInstance.inCheck()}
            isReplayBrowsing={isReplayBrowsing}
            replayTitle={activeReplayLabel}
            currentPly={currentPly}
            totalPlies={history.length}
            whiteWinPct={currentEval.whiteWinPct}
            evalLabel={currentEval.label}
            captured={capturedSummary}
            muted={muted}
            drawerOpen={drawerOpen}
            onToggleDrawer={() => setDrawerOpen((o) => !o)}
            onToggleMute={handleToggleMute}
            onPause={() => {
              setIsAutoPlaying(false);
              setPhase('paused');
            }}
            onRestart={startNewGame}
          />

          <BottomDock
            collapsed={dockCollapsed}
            onToggleCollapse={() => setDockCollapsed((c) => !c)}
            gameMode={gameMode}
            difficulty={difficulty}
            cameraPreset={cameraPreset}
            themeId={themeId}
            quality={quality}
            showCoords={showCoords}
            backgroundConfig={environment.background}
            starlightConfig={environment.starlight}
            environmentError={environment.error}
            lanPending={gameMode === 'lan' && lan.pending}
            canResign={gameMode === 'ai' || (matchPhase === 'playing' && !lan.match?.invalid)}
            canUndo={history.length > 0}
            isAiThinking={isAiThinking}
            isReplayBrowsing={isReplayBrowsing}
            hintArrow={hintArrow}
            onChangeDifficulty={setDifficulty}
            onUndo={handleUndo}
            onRequestHint={handleRequestHint}
            onResign={handleResign}
            onSelectCamera={(preset) => {
              setCameraPreset(preset);
              soundEngine.playCameraSwitch();
              viewportRef.current?.setCameraPreset(preset, playerColor);
            }}
            onFlipBoard={() => {
              soundEngine.playCameraSwitch();
              viewportRef.current?.flipBoardCamera();
            }}
            onSelectTheme={(nextTheme) => {
              setThemeId(nextTheme);
              soundEngine.playThemeSwitch();
            }}
            onChangeBackground={environment.setBackground}
            onChangeStarlight={environment.setStarlight}
            onSelectQuality={setQuality}
            onToggleCoords={() => setShowCoords((s) => !s)}
          />

          <ReplayDrawer
            open={drawerOpen}
            onClose={() => setDrawerOpen(false)}
            history={history}
            currentPly={currentPly}
            isAutoPlaying={isAutoPlaying}
            playbackSpeed={playbackSpeed}
            activeReplayLabel={activeReplayLabel}
            savedGames={savedGames}
            storageError={storageError}
            canLoadReplay={gameMode !== 'lan'}
            onSeekPly={handleSeekPly}
            onToggleAutoPlay={() => {
              if (currentPly >= history.length) {
                setCurrentPly(0);
              }
              setIsAutoPlaying((p) => !p);
            }}
            onChangeSpeed={setPlaybackSpeed}
            onResumeFromCurrentPly={handleResumeFromCurrentPly}
            onLoadClassicGame={handleLoadClassicGame}
            onLoadSavedGame={handleLoadSavedGame}
            onSaveCurrentGame={handleSaveCurrentGame}
            onDeleteSavedGame={(id) => {
              void applyStorageUpdate(deleteSavedGameFromStorage(id), '棋谱删除失败');
            }}
          />
        </>
      )}

      {/* Pawn Promotion Dialog */}
      {pendingPromotion && (
        <PromotionModal
          color={chessInstance.turn()}
          onSelect={(piece) => {
            playMove({
              from: pendingPromotion.from,
              to: pendingPromotion.to,
              promotion: piece,
            });
          }}
          onCancel={() => setPendingPromotion(null)}
        />
      )}

      {/* Pause Modal */}
      {phase === 'paused' && (
        <PauseModal
          onResume={() => setPhase('playing')}
          onRestart={startNewGame}
          onReturnTitle={() => {
            cancelPendingAsync();
            setDrawerOpen(false);
            setPhase('title');
          }}
        />
      )}

      {/* Victory / Defeat / Draw Modal */}
      {phase === 'gameover' && endSnapshot && (
        <GameOverModal
          snapshot={endSnapshot}
          onPlayAgain={gameMode === 'lan' ? () => void returnToLobby() : startNewGame}
          onReviewGame={() => {
            setPhase('playing');
            setDrawerOpen(true);
            handleSeekPly(0);
          }}
          onReturnTitle={() => {
            if (gameMode === 'lan') {
              void returnToLobby();
              return;
            }
            cancelPendingAsync();
            setDrawerOpen(false);
            setPhase('title');
          }}
        />
      )}
    </main>
  );
}
