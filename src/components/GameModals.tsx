import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import type { Color, PieceSymbol } from 'chess.js';
import type { EndOfGameSnapshot } from '../chess/types';

interface PromotionModalProps {
  color: Color;
  onSelect: (piece: Exclude<PieceSymbol, 'p' | 'k'>) => void;
  onCancel: () => void;
}

const PROMO_ITEMS: Array<{ piece: Exclude<PieceSymbol, 'p' | 'k'>; name: string; symbol: string }> = [
  { piece: 'q', name: '王后', symbol: '♛' },
  { piece: 'r', name: '车', symbol: '♜' },
  { piece: 'b', name: '象', symbol: '♝' },
  { piece: 'n', name: '马', symbol: '♞' },
];

export function PromotionModal({ color, onSelect, onCancel }: PromotionModalProps) {
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/72 p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.92, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        role="dialog" data-glass-surface="dialog"
        aria-modal="true"
        aria-label="兵升变选择"
        className="w-full max-w-sm rounded-xl bg-[#121622] border border-amber-300/40 p-5 shadow-2xl space-y-4"
      >
        <div className="text-center">
          <h3 className="font-display text-lg font-bold text-amber-200">兵底线升变</h3>
          <p className="text-xs text-stone-400 mt-1">
            请选择{color === 'w' ? '白方' : '黑方'}升变后的棋子
          </p>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {PROMO_ITEMS.map((item) => (
            <button
              key={item.piece}
              type="button"
              onClick={() => onSelect(item.piece)}
              className="py-3 rounded-lg bg-[#1a2030] hover:bg-amber-400/20 border border-white/12 hover:border-amber-300/65 flex flex-col items-center gap-1 transition-colors cursor-pointer"
            >
              <span className="text-3xl leading-none text-[#f4eee0]">{item.symbol}</span>
              <span className="text-xs font-medium text-stone-200">{item.name}</span>
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="w-full py-2 text-xs text-stone-400 hover:text-stone-200 transition-colors cursor-pointer"
        >
          取消本次移动
        </button>
      </motion.div>
    </div>
  );
}

interface PauseModalProps {
  onResume: () => void;
  onRestart: () => void;
  onReturnTitle: () => void;
}

export function PauseModal({ onResume, onRestart, onReturnTitle }: PauseModalProps) {
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/72 p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        role="dialog" data-glass-surface="dialog"
        aria-modal="true"
        aria-label="对局暂停"
        className="w-full max-w-xs rounded-xl bg-[#111520] border border-amber-200/30 p-6 shadow-2xl space-y-5 text-center"
      >
        <div>
          <h2 className="font-display text-2xl font-bold text-[#f6f1e4]">对局已暂停</h2>
          <p className="text-xs text-stone-400 mt-1">按 Esc 或 P 键可快速回到棋盘</p>
        </div>
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-2.5 rounded-lg bg-[#e2b94c] hover:bg-[#ecc765] text-stone-950 font-bold text-sm cursor-pointer transition-colors"
          >
            继续对局
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="w-full py-2.5 rounded-lg bg-[#1a2030] hover:bg-[#232b40] border border-white/12 text-stone-100 text-sm font-medium cursor-pointer transition-colors"
          >
            重新开始
          </button>
          <button
            type="button"
            onClick={onReturnTitle}
            className="w-full py-2.5 rounded-lg bg-transparent hover:bg-white/6 border border-white/10 text-stone-300 text-sm cursor-pointer transition-colors"
          >
            返回主界面
          </button>
        </div>
      </motion.div>
    </div>
  );
}

function useAnimatedCounter(target: number, durationMs = 680) {
  const [val, setVal] = useState(0);
  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      setVal(Math.round(target * eased));
      if (t < 1) {
        raf = requestAnimationFrame(tick);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [durationMs, target]);
  return val;
}

interface GameOverModalProps {
  snapshot: EndOfGameSnapshot;
  onPlayAgain: () => void;
  onReviewGame: () => void;
  onReturnTitle: () => void;
}

export function GameOverModal({
  snapshot,
  onPlayAgain,
  onReviewGame,
  onReturnTitle,
}: GameOverModalProps) {
  const animMoves = useAnimatedCounter(snapshot.totalMoves, 650);
  const animCaptures = useAnimatedCounter(snapshot.capturesCount, 760);
  const animHighlights = useAnimatedCounter(snapshot.brilliantCount + snapshot.greatCount, 840);

  const isVictory = snapshot.playerWon === true || (snapshot.playerWon === null && snapshot.winner !== 'draw');
  const isDraw = snapshot.winner === 'draw';

  const headline = isDraw
    ? '握手言和'
    : snapshot.playerWon === true
      ? '胜利凯旋'
      : snapshot.playerWon === false
        ? '惜败收官'
        : snapshot.winner === 'w'
          ? '白方获胜'
          : '黑方获胜';

  const accentStroke = isDraw ? '#94a3b8' : isVictory ? '#e6c05a' : '#e07a7a';

  // Mini full-game win-rate curve recap inside settlement modal
  const series = snapshot.winRateSeries.length > 0 ? [50, ...snapshot.winRateSeries] : [50, 50];
  const w = 280;
  const h = 48;
  const poly = series
    .map((pct, i) => {
      const x = (i / Math.max(1, series.length - 1)) * w;
      const y = h - (pct / 100) * h;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/68 p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.88, y: 24 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        role="dialog" data-glass-surface="dialog"
        aria-modal="true"
        aria-label="对局结算"
        data-testid="gameover-settlement-modal"
        className="relative w-full max-w-md max-h-full rounded-2xl bg-[#10141f] border border-amber-300/35 p-6 shadow-2xl overflow-y-auto chess-scroll text-center"
      >
        {/* Top Ornamental Radiant Shimmer Bar */}
        <motion.div
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
          className="absolute inset-x-0 top-0 h-1 origin-center"
          style={{
            background: isDraw
              ? 'linear-gradient(90deg, transparent, #94a3b8, transparent)'
              : isVictory
                ? 'linear-gradient(90deg, transparent, #f3d274, transparent)'
                : 'linear-gradient(90deg, transparent, #e07a7a, transparent)',
          }}
        />

        {/* Animated Emblem Crest with Rotating Geometric Halo */}
        <div className="relative mx-auto w-20 h-20 flex items-center justify-center mb-3">
          <motion.svg
            width="80"
            height="80"
            viewBox="0 0 80 80"
            fill="none"
            className="absolute inset-0"
            animate={{ rotate: 360 }}
            transition={{ duration: 22, repeat: Infinity, ease: 'linear' }}
            aria-hidden="true"
          >
            <circle
              cx="40"
              cy="40"
              r="36"
              stroke={accentStroke}
              strokeOpacity="0.32"
              strokeWidth="1.2"
              strokeDasharray="6 6"
            />
            <polygon
              points="40,5 44,13 36,13"
              fill={accentStroke}
              fillOpacity="0.7"
            />
            <polygon
              points="40,75 44,67 36,67"
              fill={accentStroke}
              fillOpacity="0.7"
            />
          </motion.svg>

          <motion.svg
            width="54"
            height="54"
            viewBox="0 0 64 64"
            fill="none"
            initial={{ scale: 0.4, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.12, type: 'spring', stiffness: 260, damping: 18 }}
            aria-hidden="true"
          >
            <circle cx="32" cy="32" r="26" fill="#181e2e" stroke={accentStroke} strokeWidth="1.6" />
            <path
              d="M32 14V21M28.5 17.5H35.5"
              stroke={accentStroke}
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <path
              d="M21 44H43L40 37H24L21 44Z"
              fill={accentStroke}
              fillOpacity="0.22"
              stroke={accentStroke}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path
              d="M24 37L20 26L27 29L32 22L37 29L44 26L40 37H24Z"
              fill="#111520"
              stroke="#f5efe2"
              strokeWidth="1.7"
              strokeLinejoin="round"
            />
          </motion.svg>
        </div>

        {/* Title & Reason */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.16, duration: 0.35 }}
        >
          <h2 className="font-display text-3xl font-bold text-[#f6f1e4] tracking-wide">
            {headline}
          </h2>
          <p className="text-sm text-amber-200/85 mt-1">{snapshot.reason}</p>
        </motion.div>

        {/* Staggered Count-Up Mastery Metrics */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.26, duration: 0.35 }}
          className="grid grid-cols-3 gap-2 my-5 py-3.5 border-y border-white/10"
        >
          <div>
            <div className="text-[11px] text-stone-400">总回合数</div>
            <div className="font-mono-num text-2xl font-bold text-[#f5f0e5] mt-0.5">
              {animMoves}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-stone-400">吃子交锋</div>
            <div className="font-mono-num text-2xl font-bold text-[#f5f0e5] mt-0.5">
              {animCaptures}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-stone-400">妙手与佳着</div>
            <div className="font-mono-num text-2xl font-bold text-amber-300 mt-0.5">
              {animHighlights}
            </div>
          </div>
        </motion.div>

        {/* Match Win-Rate Trajectory Recap */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.36, duration: 0.4 }}
          className="mb-5 px-3 py-2.5 rounded-lg bg-[#161b28] border border-white/8 text-left"
        >
          <div className="flex items-center justify-between text-[11px] text-stone-400 mb-1.5">
            <span>全局胜率走势回顾</span>
            <span className="font-mono-num text-amber-200">终局评估 {snapshot.finalEvalLabel}</span>
          </div>
          <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-12 overflow-visible">
            <line
              x1="0"
              y1={h / 2}
              x2={w}
              y2={h / 2}
              stroke="rgba(212,175,55,0.3)"
              strokeDasharray="3 3"
              strokeWidth="1"
            />
            <motion.polyline
              fill="none"
              stroke={accentStroke}
              strokeWidth="2.2"
              strokeLinejoin="round"
              points={poly}
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ delay: 0.42, duration: 0.85, ease: 'easeOut' }}
            />
          </svg>
        </motion.div>

        {/* Action Buttons */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.44, duration: 0.3 }}
          className="space-y-2.5"
        >
          <button
            type="button"
            data-start="true"
            onClick={onPlayAgain}
            className="w-full py-2.5 rounded-lg bg-[#e2b94c] hover:bg-[#ecc765] text-stone-950 font-bold text-sm cursor-pointer transition-colors"
          >
            再来一局
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onReviewGame}
              className="py-2.5 rounded-lg bg-[#1a2030] hover:bg-[#232b40] border border-amber-200/25 text-amber-100 text-xs font-medium cursor-pointer transition-colors"
            >
              复盘本局棋谱
            </button>
            <button
              type="button"
              onClick={onReturnTitle}
              className="py-2.5 rounded-lg bg-[#151926] hover:bg-[#1e2436] border border-white/10 text-stone-300 text-xs font-medium cursor-pointer transition-colors"
            >
              返回主界面
            </button>
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
}
