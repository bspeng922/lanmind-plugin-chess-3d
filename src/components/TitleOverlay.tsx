import type { Color } from 'chess.js';
import type { ReactNode } from 'react';
import { DIFFICULTIES, type DifficultyId, type GameMode } from '../chess/types';

interface TitleOverlayProps {
  difficulty: DifficultyId;
  playerColor: Color;
  gameMode: GameMode;
  lanLobby: ReactNode;
  invitePending: boolean;
  onSelectDifficulty: (d: DifficultyId) => void;
  onSelectColor: (c: Color) => void;
  onSelectMode: (m: GameMode) => void;
  onStartGame: () => void;
  onOpenClassicReplays: () => void;
}

export function TitleOverlay({
  difficulty,
  playerColor,
  gameMode,
  lanLobby,
  invitePending,
  onSelectDifficulty,
  onSelectColor,
  onSelectMode,
  onStartGame,
  onOpenClassicReplays,
}: TitleOverlayProps) {
  const activeDiff = DIFFICULTIES.find((d) => d.id === difficulty) ?? DIFFICULTIES[2];

  return (
    <div className="absolute inset-0 z-20 pointer-events-none flex flex-col justify-between gap-3 overflow-y-auto px-6 py-4 md:px-12 md:py-8">
      {/* Subtle left-side scrim for crisp typography contrast while leaving right 65% 3D board unobstructed */}
      <div
        className="absolute inset-y-0 left-0 w-full md:w-[46%] pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(8,10,16,0.92) 0%, rgba(8,10,16,0.72) 68%, rgba(8,10,16,0) 100%)',
        }}
      />

      {/* Main Left-Third Editorial Lockup */}
      <div data-glass-surface="panel" className="chess-setup relative z-10 my-auto max-w-[400px] pointer-events-auto space-y-4">
        <div className="flex items-center gap-4">
          <img
            src={`${import.meta.env.BASE_URL}icon.svg`}
            width="52"
            height="52"
            alt=""
            className="shrink-0"
          />
          <div>
            <h1 className="font-display text-4xl md:text-5xl font-bold tracking-wide text-[#f6f1e4] leading-none">
              弈境
            </h1>
            <p className="mt-1.5 text-sm text-amber-200/80 tracking-wider">
              3D 国际象棋 · 对弈与复盘
            </p>
          </div>
        </div>

        {/* Compact Pre-Match Setup */}
        <div className="space-y-4 pt-2 border-t border-amber-200/15">
          {/* Mode + Side Row */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="text-xs text-stone-400 mb-1.5">对弈模式</div>
              <div data-glass-surface="group" className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#12151f] border border-white/10">
                <button
                  type="button"
                  disabled={invitePending}
                  aria-pressed={gameMode === 'ai'}
                  onClick={() => onSelectMode('ai')}
                  className={`py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    gameMode === 'ai'
                      ? 'bg-amber-400/90 text-stone-950 font-semibold'
                      : 'text-stone-300 hover:text-white disabled:opacity-40'
                  }`}
                >
                  人机对战
                </button>
                <button
                  type="button"
                  aria-pressed={gameMode === 'lan'}
                  onClick={() => onSelectMode('lan')}
                  className={`py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    gameMode === 'lan'
                      ? 'bg-amber-400/90 text-stone-950 font-semibold'
                      : 'text-stone-300 hover:text-white'
                  }`}
                >
                  局域网对战
                </button>
              </div>
            </div>

            {gameMode === 'ai' && <div>
              <div className="text-xs text-stone-400 mb-1.5">执子阵营</div>
              <div data-glass-surface="group" className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#12151f] border border-white/10">
                <button
                  type="button"
                  onClick={() => onSelectColor('w')}
                  className={`py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    playerColor === 'w' && gameMode === 'ai'
                      ? 'bg-[#f4eee0] text-stone-950 font-semibold'
                      : 'text-stone-300 hover:text-white disabled:opacity-45'
                  }`}
                >
                  执白先行
                </button>
                <button
                  type="button"
                  onClick={() => onSelectColor('b')}
                  className={`py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    playerColor === 'b' && gameMode === 'ai'
                      ? 'bg-stone-700 text-amber-200 font-semibold'
                      : 'text-stone-300 hover:text-white disabled:opacity-45'
                  }`}
                >
                  执黑后行
                </button>
              </div>
            </div>}
          </div>

          {/* AI Difficulty Selector */}
          {gameMode === 'ai' ? (
            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="text-stone-400">AI 难度等级</span>
                <span className="font-mono-num text-amber-300">
                  {activeDiff.name} · ELO {activeDiff.elo}
                </span>
              </div>
              <div data-glass-surface="group" className="grid grid-cols-5 gap-1 p-1 rounded-lg bg-[#12151f] border border-white/10">
                {DIFFICULTIES.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => onSelectDifficulty(d.id)}
                    className={`py-1.5 px-1 text-xs rounded-md transition-colors whitespace-nowrap ${
                      difficulty === d.id
                        ? 'bg-amber-400 text-stone-950 font-semibold'
                        : 'text-stone-300 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    {d.name}
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-xs text-stone-400">{activeDiff.description}</p>
            </div>
          ) : lanLobby}
        </div>

        {/* Primary & Secondary Actions (<= 3 actions total) */}
        <div className="flex items-center gap-3 pt-1">
          {gameMode === 'ai' && <button
            type="button"
            data-start="true"
            onClick={onStartGame}
            className="flex-1 py-3 px-6 rounded-lg bg-[#e2b94c] hover:bg-[#ecc765] active:scale-[0.99] text-[#111318] font-bold text-base tracking-wide transition-all cursor-pointer shadow-lg shadow-amber-950/40 whitespace-nowrap"
          >
            开始对弈
          </button>}
          <button
            type="button"
            disabled={invitePending}
            onClick={onOpenClassicReplays}
            className="py-3 px-5 rounded-lg bg-[#161a26] hover:bg-[#1f2536] border border-amber-200/25 text-amber-100 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap disabled:opacity-40"
          >
            经典名局复盘
          </button>
        </div>
      </div>

      {/* Single flat borderless control hint in bottom safe margin */}
      <div className="relative z-10 text-xs text-stone-400/90 tracking-wide">
        左键选子落子 · 右键拖拽旋转视角 · 滚轮缩放
      </div>
    </div>
  );
}
