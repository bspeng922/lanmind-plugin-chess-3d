import { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  PlayCircle,
  Save,
  SkipBack,
  SkipForward,
  Trash2,
  X,
} from 'lucide-react';
import { MOVE_QUALITY_META } from '../chess/evaluation';
import { CLASSIC_GAMES } from '../chess/classicGames';
import type { ClassicGame, MoveRecord, SavedGame } from '../chess/types';

interface ReplayDrawerProps {
  open: boolean;
  onClose: () => void;
  history: MoveRecord[];
  currentPly: number;
  isAutoPlaying: boolean;
  playbackSpeed: number;
  activeReplayLabel: string | null;
  savedGames: SavedGame[];
  storageError: string;
  canLoadReplay: boolean;
  onSeekPly: (ply: number) => void;
  onToggleAutoPlay: () => void;
  onChangeSpeed: (speed: number) => void;
  onResumeFromCurrentPly: () => void;
  onLoadClassicGame: (game: ClassicGame) => void;
  onLoadSavedGame: (game: SavedGame) => void;
  onSaveCurrentGame: () => Promise<boolean>;
  onDeleteSavedGame: (id: string) => void;
}

export function ReplayDrawer({
  open,
  onClose,
  history,
  currentPly,
  isAutoPlaying,
  playbackSpeed,
  activeReplayLabel,
  savedGames,
  storageError,
  canLoadReplay,
  onSeekPly,
  onToggleAutoPlay,
  onChangeSpeed,
  onResumeFromCurrentPly,
  onLoadClassicGame,
  onLoadSavedGame,
  onSaveCurrentGame,
  onDeleteSavedGame,
}: ReplayDrawerProps) {
  const [subTab, setSubTab] = useState<'analysis' | 'library'>('analysis');
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const activeTab = canLoadReplay ? subTab : 'analysis';

  useEffect(() => {
    if (saveState !== 'saved') return;
    const timeout = window.setTimeout(() => setSaveState('idle'), 1800);
    return () => window.clearTimeout(timeout);
  }, [saveState]);

  if (!open) return null;

  // Build win-rate sparkline points (ply 0 = 50%, then each ply's whiteWinPct)
  const points = [50, ...history.map((m) => m.whiteWinPct)];
  const totalPlies = history.length;
  const chartW = 300;
  const chartH = 74;

  const polylineCoords = points
    .map((pct, i) => {
      const x = totalPlies === 0 ? chartW / 2 : (i / Math.max(1, totalPlies)) * chartW;
      const y = chartH - (pct / 100) * chartH;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  const areaCoords =
    totalPlies === 0
      ? `0,${chartH / 2} ${chartW},${chartH / 2} ${chartW},${chartH} 0,${chartH}`
      : `0,${chartH} ${polylineCoords} ${chartW},${chartH}`;

  const curX = totalPlies === 0 ? 0 : (currentPly / Math.max(1, totalPlies)) * chartW;
  const curPct = points[Math.min(currentPly, points.length - 1)] ?? 50;
  const curY = chartH - (curPct / 100) * chartH;

  // Group moves into White/Black pairs for clean tabular notation
  const rows: Array<{ moveNo: number; white?: MoveRecord; black?: MoveRecord }> = [];
  for (let i = 0; i < history.length; i += 2) {
    rows.push({
      moveNo: Math.floor(i / 2) + 1,
      white: history[i],
      black: history[i + 1],
    });
  }

  const handleSaveClick = async () => {
    setSaveState('saving');
    setSaveState(await onSaveCurrentGame() ? 'saved' : 'idle');
  };

  return (
    <aside
      aria-label="复盘与胜率分析面板"
      data-testid="replay-analysis-drawer" data-glass-surface="panel"
      className="absolute top-16 right-3 bottom-24 z-30 w-[min(360px,92vw)] rounded-xl bg-[#0d1018]/95 border border-amber-200/22 shadow-2xl flex flex-col overflow-hidden pointer-events-auto"
    >
      {/* Drawer Header */}
      <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-white/10">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-[#f5f0e5] truncate">
            {activeReplayLabel ? `复盘 · ${activeReplayLabel}` : '实时胜率与对局复盘'}
          </h2>
          <p className="text-[11px] text-stone-400 font-mono-num">
            当前第 {currentPly} / {totalPlies} 步 · 白方胜率 {curPct}%
          </p>
        </div>
        <button
          type="button"
          aria-label="关闭复盘面板"
          onClick={onClose}
          className="w-8 h-8 rounded-lg hover:bg-white/10 text-stone-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {storageError && (
        <p role="status" className="px-4 py-2 text-xs text-rose-200 bg-rose-950/40">
          {storageError}
        </p>
      )}

      {/* Sub-Tabs */}
      <div className={`grid ${canLoadReplay ? 'grid-cols-2' : 'grid-cols-1'} gap-1 p-1.5 bg-[#090b11] border-b border-white/8`}>
        <button
          type="button"
          onClick={() => setSubTab('analysis')}
          className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'analysis'
              ? 'bg-amber-400/90 text-stone-950 font-semibold'
              : 'text-stone-300 hover:text-white'
          }`}
        >
          胜率曲线与棋谱
        </button>
        {canLoadReplay && <button
          type="button"
          onClick={() => setSubTab('library')}
          className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
            subTab === 'library'
              ? 'bg-amber-400/90 text-stone-950 font-semibold'
              : 'text-stone-300 hover:text-white'
          }`}
        >
          经典名局与存档 ({CLASSIC_GAMES.length + savedGames.length})
        </button>}
      </div>

      {activeTab === 'analysis' ? (
        <div className="flex-1 flex flex-col min-h-0 overflow-y-auto chess-scroll">
          {/* Interactive Win-Rate Curve SVG */}
          <div className="px-4 py-3 border-b border-white/8 bg-[#10141f]">
            <div className="flex items-center justify-between text-[11px] text-stone-400 mb-1.5">
              <span>白方实时胜率曲线 (点击跳转任意步)</span>
              <span className="font-mono-num text-amber-200">{curPct}% : {100 - curPct}%</span>
            </div>
            <svg
              viewBox={`0 0 ${chartW} ${chartH}`}
              className="w-full h-[76px] rounded-md bg-[#181d2b] border border-white/8 cursor-pointer overflow-visible"
              onClick={(e) => {
                if (totalPlies === 0) return;
                const rect = e.currentTarget.getBoundingClientRect();
                const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                onSeekPly(Math.round(ratio * totalPlies));
              }}
            >
              {/* 50% Equilibrium line */}
              <line
                x1="0"
                y1={chartH / 2}
                x2={chartW}
                y2={chartH / 2}
                stroke="rgba(212,175,55,0.35)"
                strokeDasharray="3 3"
                strokeWidth="1"
              />
              {/* Filled White win-rate area */}
              <polygon points={areaCoords} fill="rgba(244,238,224,0.22)" />
              {/* Main Curve */}
              <polyline
                fill="none"
                stroke="#f0d27a"
                strokeWidth="2"
                strokeLinejoin="round"
                points={polylineCoords}
              />
              {/* Active Ply Marker */}
              <line
                x1={curX}
                y1="0"
                x2={curX}
                y2={chartH}
                stroke="#e2b94c"
                strokeWidth="1.2"
                strokeOpacity="0.8"
              />
              <circle cx={curX} cy={curY} r="3.6" fill="#f7e3a1" stroke="#111318" strokeWidth="1.2" />
            </svg>
          </div>

          {/* Replay Transport Controls */}
          <div className="px-3 py-2 border-b border-white/8 flex items-center justify-between gap-1 bg-[#0b0e15]">
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="跳至开局"
                disabled={currentPly === 0}
                onClick={() => onSeekPly(0)}
                className="w-8 h-8 rounded-md bg-[#151a27] hover:bg-[#1e2538] disabled:opacity-35 text-stone-200 flex items-center justify-center cursor-pointer"
              >
                <SkipBack className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label="上一步"
                disabled={currentPly === 0}
                onClick={() => onSeekPly(Math.max(0, currentPly - 1))}
                className="w-8 h-8 rounded-md bg-[#151a27] hover:bg-[#1e2538] disabled:opacity-35 text-stone-200 flex items-center justify-center cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label={isAutoPlaying ? '暂停自动复盘' : '自动播放复盘'}
                disabled={totalPlies === 0}
                onClick={onToggleAutoPlay}
                className="px-2.5 h-8 rounded-md bg-amber-400 hover:bg-amber-300 disabled:opacity-35 text-stone-950 font-semibold text-xs flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                {isAutoPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{isAutoPlaying ? '暂停' : '播放'}</span>
              </button>
              <button
                type="button"
                aria-label="下一步"
                disabled={currentPly >= totalPlies}
                onClick={() => onSeekPly(Math.min(totalPlies, currentPly + 1))}
                className="w-8 h-8 rounded-md bg-[#151a27] hover:bg-[#1e2538] disabled:opacity-35 text-stone-200 flex items-center justify-center cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="跳至终局"
                disabled={currentPly >= totalPlies}
                onClick={() => onSeekPly(totalPlies)}
                className="w-8 h-8 rounded-md bg-[#151a27] hover:bg-[#1e2538] disabled:opacity-35 text-stone-200 flex items-center justify-center cursor-pointer"
              >
                <SkipForward className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Playback Speed */}
            <button
              type="button"
              onClick={() => onChangeSpeed(playbackSpeed === 1 ? 2 : playbackSpeed === 2 ? 0.5 : 1)}
              className="px-2 h-8 rounded-md bg-[#151a27] border border-white/10 text-[11px] font-mono-num text-amber-200 hover:border-amber-300/50 cursor-pointer whitespace-nowrap"
            >
              {playbackSpeed}x
            </button>
          </div>

          {/* Algebraic Move History Table */}
          <div className="flex-1 min-h-20 overflow-y-auto chess-scroll px-3 py-2 space-y-1">
            {rows.length === 0 ? (
              <div className="py-10 text-center text-xs text-stone-400 space-y-2">
                <p>尚未落子，走棋后此处将实时记录棋谱与胜率变化。</p>
                <p>也可切换到「经典名局」观看世界名局 3D 复盘。</p>
              </div>
            ) : (
              rows.map((row) => (
                <div
                  key={row.moveNo}
                  className="grid grid-cols-[36px_1fr_1fr] items-center gap-1 text-xs font-mono-num"
                >
                  <span className="text-stone-500 pl-1">{row.moveNo}.</span>
                  {row.white ? (
                    <button
                      type="button"
                      onClick={() => onSeekPly(row.white!.ply)}
                      className={`px-2 py-1 rounded text-left flex items-center justify-between transition-colors cursor-pointer ${
                        currentPly === row.white.ply
                          ? 'bg-amber-400/25 text-amber-100 border border-amber-400/50'
                          : 'hover:bg-white/6 text-stone-200 border border-transparent'
                      }`}
                    >
                      <span>
                        {row.white.san}
                        {MOVE_QUALITY_META[row.white.quality].symbol && (
                          <span className={`ml-1 ${MOVE_QUALITY_META[row.white.quality].colorClass}`}>
                            {MOVE_QUALITY_META[row.white.quality].symbol}
                          </span>
                        )}
                      </span>
                      <span className="text-[10px] text-stone-400">{row.white.evalLabel}</span>
                    </button>
                  ) : (
                    <span />
                  )}
                  {row.black ? (
                    <button
                      type="button"
                      onClick={() => onSeekPly(row.black!.ply)}
                      className={`px-2 py-1 rounded text-left flex items-center justify-between transition-colors cursor-pointer ${
                        currentPly === row.black.ply
                          ? 'bg-amber-400/25 text-amber-100 border border-amber-400/50'
                          : 'hover:bg-white/6 text-stone-200 border border-transparent'
                      }`}
                    >
                      <span>
                        {row.black.san}
                        {MOVE_QUALITY_META[row.black.quality].symbol && (
                          <span className={`ml-1 ${MOVE_QUALITY_META[row.black.quality].colorClass}`}>
                            {MOVE_QUALITY_META[row.black.quality].symbol}
                          </span>
                        )}
                      </span>
                      <span className="text-[10px] text-stone-400">{row.black.evalLabel}</span>
                    </button>
                  ) : (
                    <span />
                  )}
                </div>
              ))
            )}
          </div>

          {/* Drawer Footer Actions */}
          <div className="p-3 border-t border-white/10 bg-[#0b0e15] flex items-center gap-2">
            {canLoadReplay && (currentPly < totalPlies || activeReplayLabel) && (
              <button
                type="button"
                onClick={onResumeFromCurrentPly}
                className="flex-1 py-2 px-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-stone-950 font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <PlayCircle className="w-3.5 h-3.5" />
                <span>从此步继续对弈</span>
              </button>
            )}
            <button
              type="button"
              disabled={totalPlies === 0 || saveState === 'saving'}
              onClick={handleSaveClick}
              className="py-2 px-3 rounded-lg bg-[#161b28] hover:bg-[#1f2638] disabled:opacity-40 border border-white/12 text-xs text-stone-200 flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5" />
              <span aria-live="polite">
                {saveState === 'saved' ? '已离线保存' : saveState === 'saving' ? '保存中…' : '保存棋谱'}
              </span>
            </button>
          </div>
        </div>
      ) : (
        /* Classic Master Games + Local Saved History Library */
        <div className="flex-1 overflow-y-auto chess-scroll p-3 space-y-4">
          <div className="space-y-2">
            <div className="text-xs font-semibold text-amber-200/90 px-1">内置传世名局 (离线可随时复盘)</div>
            {CLASSIC_GAMES.map((game) => (
              <button
                key={game.id}
                type="button"
                onClick={() => {
                  onLoadClassicGame(game);
                  setSubTab('analysis');
                }}
                className="w-full text-left p-3 rounded-lg bg-[#131722] hover:bg-[#1b2131] border border-white/10 hover:border-amber-300/45 transition-colors cursor-pointer space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[#f5f0e5]">{game.title}</span>
                  <span className="font-mono-num text-xs text-amber-300">
                    {game.year} · {game.result}
                  </span>
                </div>
                <div className="text-xs text-stone-400">
                  {game.subtitle} · {game.moves.length} 步
                </div>
                <p className="text-xs text-stone-400/90 leading-relaxed">{game.description}</p>
              </button>
            ))}
          </div>

          <div className="space-y-2 pt-2 border-t border-white/10">
            <div className="text-xs font-semibold text-stone-300 px-1">
              本地离线对局存档 ({savedGames.length})
            </div>
            {savedGames.length === 0 ? (
              <p className="text-xs text-stone-500 px-1">
                暂无本地存档，完成对局或点击「保存棋谱」后即可在此随时复盘。
              </p>
            ) : (
              savedGames.map((sg) => (
                <div
                  key={sg.id}
                  className="p-2.5 rounded-lg bg-[#131722] border border-white/10 flex items-center justify-between gap-2"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onLoadSavedGame(sg);
                      setSubTab('analysis');
                    }}
                    className="flex-1 text-left min-w-0 cursor-pointer"
                  >
                    <div className="text-xs font-semibold text-stone-100 truncate">{sg.title}</div>
                    <div className="text-[11px] text-stone-400 font-mono-num">
                      {sg.savedAt} · {sg.moves.length} 步 · {sg.result}
                    </div>
                  </button>
                  <button
                    type="button"
                    aria-label={`删除存档 ${sg.title}`}
                    onClick={() => onDeleteSavedGame(sg.id)}
                    className="w-7 h-7 rounded-md hover:bg-rose-950/60 text-stone-400 hover:text-rose-300 flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </aside>
  );
}
