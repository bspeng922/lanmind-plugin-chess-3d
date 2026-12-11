import type { Color, PieceSymbol } from 'chess.js';
import { BookOpen, Pause, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { DIFFICULTY_MAP, type CapturedSummary, type DifficultyId, type GameMode } from '../chess/types';

interface GameHudProps {
  turn: Color;
  gameMode: GameMode;
  opponent?: string;
  lanStatus?: string;
  canReturnToLobby: boolean;
  onReturnToLobby: () => void;
  playerColor: Color;
  difficulty: DifficultyId;
  isAiThinking: boolean;
  isCheck: boolean;
  isReplayBrowsing: boolean;
  replayTitle: string | null;
  currentPly: number;
  totalPlies: number;
  whiteWinPct: number;
  evalLabel: string;
  captured: CapturedSummary;
  muted: boolean;
  drawerOpen: boolean;
  onToggleDrawer: () => void;
  onToggleMute: () => void;
  onPause: () => void;
  onRestart: () => void;
}

const PIECE_UNICODE: Record<PieceSymbol, string> = {
  q: '♛',
  r: '♜',
  b: '♝',
  n: '♞',
  p: '♟',
  k: '♚',
};

export function GameHud({
  turn,
  gameMode,
  opponent,
  lanStatus,
  canReturnToLobby,
  onReturnToLobby,
  playerColor,
  difficulty,
  isAiThinking,
  isCheck,
  isReplayBrowsing,
  replayTitle,
  currentPly,
  totalPlies,
  whiteWinPct,
  evalLabel,
  captured,
  muted,
  drawerOpen,
  onToggleDrawer,
  onToggleMute,
  onPause,
  onRestart,
}: GameHudProps) {
  const blackWinPct = 100 - whiteWinPct;
  const diffMeta = DIFFICULTY_MAP[difficulty];

  const turnLabel = isReplayBrowsing
    ? `复盘回放 · 第 ${currentPly}/${totalPlies} 步`
    : isAiThinking
      ? `AI (${diffMeta.name}) 思考中...`
      : turn === 'w'
        ? '白方行棋'
          : '黑方行棋';

  return (
    <div className="absolute inset-0 z-10 pointer-events-none">
      {/* Far-Left Slender Vertical Win-Rate Advantage Bar (zero board occlusion) */}
      <aside
        aria-label="实时胜率评估条"
        className="absolute left-3 md:left-4 top-1/2 -translate-y-1/2 flex flex-col items-center gap-1.5 pointer-events-auto"
      >
        <span
          className="font-mono-num text-[11px] font-semibold text-stone-300"
          data-testid="black-win-pct"
        >
          {blackWinPct}%
        </span>

        <div className="relative w-3.5 md:w-4 h-56 md:h-72 rounded-full overflow-hidden border border-amber-200/25 bg-[#1b1f2a] shadow-lg">
          {/* White portion anchored at bottom, scaled cleanly via transform (zero layout thrash) */}
          <div
            className="absolute inset-x-0 bottom-0 h-full origin-bottom bg-[#f0e9d8] transition-transform duration-300 ease-out"
            style={{ transform: `scaleY(${Math.max(0.03, Math.min(0.97, whiteWinPct / 100))})` }}
          />
          {/* Midpoint 50% marker */}
          <div className="absolute inset-x-0 top-1/2 h-[1px] bg-amber-400/75 pointer-events-none" />
        </div>

        <span
          className="font-mono-num text-[11px] font-semibold text-[#f4eee0]"
          data-testid="white-win-pct"
        >
          {whiteWinPct}%
        </span>

        <span
          className="font-mono-num text-[11px] text-amber-300/90 mt-0.5"
          data-testid="eval-score-label"
        >
          {evalLabel}
        </span>
      </aside>

      {/* Top Perimeter Strip: Left Match Status + Right Compact Utility Buttons */}
      <div className="flex items-start justify-between gap-2 sm:gap-4 p-2.5 sm:p-4">
        {/* Top-Left Compact Match Readout */}
        <div
          data-glass-surface="panel" className="pointer-events-auto rounded-lg bg-[#0d1018]/90 border border-amber-200/18 px-2.5 py-2 sm:px-3.5 sm:py-2.5 shadow-lg min-w-0 max-w-[54vw] sm:max-w-md"
          data-testid="hud-status-card"
        >
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className={`inline-block w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-sm border shrink-0 ${
                turn === 'w'
                  ? 'bg-[#f4eee0] border-amber-300/60'
                  : 'bg-[#202532] border-stone-400/60'
              }`}
              aria-hidden="true"
            />
            <span className="text-xs sm:text-sm font-semibold text-[#f5f0e5] whitespace-nowrap">
              {turnLabel}
            </span>
            {isCheck && (
              <span className="text-[11px] sm:text-xs font-bold text-rose-400 whitespace-nowrap">
                · 将军！
              </span>
            )}
          </div>

          <div className="mt-0.5 sm:mt-1 flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs text-stone-400 flex-wrap">
            <span className="truncate">
              {replayTitle
                ? replayTitle
                : gameMode === 'ai'
                  ? `人机 · ${diffMeta.name} (${playerColor === 'w' ? '执白' : '执黑'})`
                  : `局域网 · ${opponent || '棋友'} (${playerColor === 'w' ? '执白' : '执黑'})`}
            </span>
            <span aria-hidden="true" className="hidden sm:inline">·</span>
            <span className="font-mono-num text-amber-200/90 whitespace-nowrap" data-testid="hud-move-count">
              第 {Math.ceil(currentPly / 2)} 回合 ({currentPly} 步)
            </span>
          </div>
          {lanStatus && <p role="status" className="mt-1 text-xs text-amber-200">{lanStatus}</p>}

          {/* Compact Captured Material Strip */}
          {(captured.whiteCaptured.length > 0 || captured.blackCaptured.length > 0) && (
            <div className="mt-1.5 pt-1.5 border-t border-white/8 flex items-center gap-3 text-xs">
              <div className="flex items-center gap-1 text-stone-300 truncate max-w-[160px]">
                <span className="text-[11px] text-stone-500">白吃:</span>
                <span className="tracking-tight text-amber-200/85">
                  {captured.whiteCaptured.map((p) => PIECE_UNICODE[p]).join('') || '—'}
                </span>
                {captured.materialDiff > 0 && (
                  <span className="font-mono-num text-[11px] text-emerald-300">
                    +{captured.materialDiff}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1 text-stone-300 truncate max-w-[160px]">
                <span className="text-[11px] text-stone-500">黑吃:</span>
                <span className="tracking-tight text-stone-400">
                  {captured.blackCaptured.map((p) => PIECE_UNICODE[p]).join('') || '—'}
                </span>
                {captured.materialDiff < 0 && (
                  <span className="font-mono-num text-[11px] text-rose-300">
                    +{Math.abs(captured.materialDiff)}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Top-Right Compact Utility Controls */}
        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleDrawer();
            }}
            aria-expanded={drawerOpen}
            className={`h-9 sm:h-10 px-2.5 sm:px-3.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              drawerOpen
                ? 'bg-amber-400 text-stone-950 border-amber-300 font-semibold'
                : 'bg-[#0d1018]/90 text-[#f3eee2] border-amber-200/20 hover:border-amber-300/50 hover:bg-[#171c29]'
            }`}
          >
            <BookOpen className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">复盘与分析</span>
            <span className="sm:hidden">复盘</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label={muted ? '开启音效' : '静音'}
            title="声音开关 [M]"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-[#0d1018]/90 border border-amber-200/20 hover:border-amber-300/50 hover:bg-[#171c29] text-stone-200 flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            {muted ? <VolumeX className="w-4 h-4 text-stone-400" /> : <Volume2 className="w-4 h-4 text-amber-300" />}
          </button>

          {gameMode === 'ai' && <><button
            type="button"
            tabIndex={-1}
            aria-label="重新开始对局"
            title="新局 [R]"
            onClick={(e) => {
              e.currentTarget.blur();
              onRestart();
            }}
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-[#0d1018]/90 border border-amber-200/20 hover:border-amber-300/50 hover:bg-[#171c29] text-stone-200 flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="暂停菜单"
            title="暂停 [P]"
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-[#0d1018]/90 border border-amber-200/20 hover:border-amber-300/50 hover:bg-[#171c29] text-stone-200 flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <Pause className="w-4 h-4" />
          </button></>}
          {canReturnToLobby && (
            <button type="button" onClick={onReturnToLobby} className="h-9 rounded-lg border border-amber-200/20 bg-[#0d1018]/90 px-2.5 text-xs text-[#f3eee2] hover:bg-[#171c29]">
              返回大厅
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
