import { useEffect, useRef, useState } from 'react';
import type { Color, Square } from 'chess.js';
import type { CameraPresetId, QualityLevel, ThemeId } from '../chess/types';
import { ChessSceneController, type SceneBoardState } from '../scene/ChessSceneController';
import type { BackgroundConfig, StarlightConfig } from '../scene/environmentConfig';

export interface ChessViewportHandle {
  setCameraPreset: (preset: CameraPresetId, playerColor?: Color) => void;
  flipBoardCamera: () => void;
  getSquareScreenPosition: (square: Square) => { x: number; y: number } | null;
  triggerSettlementShow: (winner: Color | 'draw', losingKingSquare: Square | null) => void;
  clearSettlementShow: () => void;
}

interface ChessViewportProps {
  boardState: SceneBoardState;
  themeId: ThemeId;
  quality: QualityLevel;
  backgroundConfig: BackgroundConfig;
  starlightConfig: StarlightConfig;
  isTitleMode: boolean;
  playerColor: Color;
  showCoords: boolean;
  onSquareClick: (square: Square) => void;
  viewportRef: React.MutableRefObject<ChessViewportHandle | null>;
}

/**
 * Isolated WebGL canvas mount. The Three.js renderer is created once on mount
 * and never torn down by React HUD state updates.
 */
export function ChessViewport({
  boardState,
  themeId,
  quality,
  backgroundConfig,
  starlightConfig,
  isTitleMode,
  playerColor,
  showCoords,
  onSquareClick,
  viewportRef,
}: ChessViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<ChessSceneController | null>(null);
  const onSquareClickRef = useRef(onSquareClick);
  const [webglError, setWebglError] = useState(false);

  onSquareClickRef.current = onSquareClick;

  // Mount Three.js controller strictly once
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    try {
      const controller = new ChessSceneController(
        el,
        themeId,
        quality,
        backgroundConfig,
        starlightConfig,
        isTitleMode,
        (sq) => onSquareClickRef.current(sq),
        () => setWebglError(true),
      );
      controllerRef.current = controller;
      viewportRef.current = {
        setCameraPreset: (preset, color) => controller.setCameraPreset(preset, color),
        flipBoardCamera: () => controller.flipBoardCamera(),
        getSquareScreenPosition: (sq) => controller.getSquareScreenPosition(sq),
        triggerSettlementShow: (winner, losingKingSq) =>
          controller.triggerSettlementShow(winner, losingKingSq),
        clearSettlementShow: () => controller.clearSettlementShow(),
      };
      controller.syncBoardState(boardState);
      controller.setShowCoords(showCoords);
      const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
      const syncMotion = () => controller.setReducedMotion(motion.matches);
      syncMotion();
      if (motion.addEventListener) motion.addEventListener('change', syncMotion);
      else motion.addListener(syncMotion);

      // Expose read-only square projection helper for keyboard/verification tooling
      (window as unknown as { __chessSquarePos?: (sq: Square) => { x: number; y: number } | null }).__chessSquarePos = (sq) =>
        controller.getSquareScreenPosition(sq);

      return () => {
        if (motion.removeEventListener) motion.removeEventListener('change', syncMotion);
        else motion.removeListener(syncMotion);
        delete (window as unknown as { __chessSquarePos?: unknown }).__chessSquarePos;
        viewportRef.current = null;
        controllerRef.current = null;
        controller.dispose();
      };
    } catch {
      setWebglError(true);
      return undefined;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const mountedRef = useRef(false);

  // Sync board state cleanly without remounting
  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
    controllerRef.current?.syncBoardState(boardState);
  }, [boardState]);

  const prevThemeRef = useRef(themeId);
  useEffect(() => {
    if (prevThemeRef.current === themeId) return;
    prevThemeRef.current = themeId;
    controllerRef.current?.setTheme(themeId);
  }, [themeId]);

  const prevQualityRef = useRef(quality);
  useEffect(() => {
    if (prevQualityRef.current === quality) return;
    prevQualityRef.current = quality;
    controllerRef.current?.setQuality(quality);
  }, [quality]);

  const prevBgRef = useRef(backgroundConfig);
  useEffect(() => {
    if (prevBgRef.current === backgroundConfig) return;
    prevBgRef.current = backgroundConfig;
    controllerRef.current?.setBackgroundConfig(backgroundConfig);
  }, [backgroundConfig]);

  const prevStarRef = useRef(starlightConfig);
  useEffect(() => {
    if (prevStarRef.current === starlightConfig) return;
    prevStarRef.current = starlightConfig;
    controllerRef.current?.setStarlightConfig(starlightConfig);
  }, [starlightConfig]);

  useEffect(() => {
    controllerRef.current?.setShowCoords(showCoords);
  }, [showCoords]);

  const prevTitleRef = useRef(isTitleMode);
  useEffect(() => {
    if (prevTitleRef.current === isTitleMode) return;
    prevTitleRef.current = isTitleMode;
    controllerRef.current?.setTitleMode(isTitleMode, playerColor);
  }, [isTitleMode, playerColor]);

  return (
    <div className="absolute inset-0 bg-[#0b0e15]" data-testid="chess-canvas-container">
      <div ref={mountRef} className="w-full h-full" />
      {webglError && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#0b0e15] text-stone-200 p-6">
          <div className="max-w-md border border-amber-500/30 bg-[#141720] p-6 rounded-xl text-center space-y-3">
            <h2 className="font-display text-xl text-amber-300">3D 图形上下文暂不可用</h2>
            <p className="text-sm text-stone-400">
              当前浏览器禁用了 WebGL 或图形上下文已重置，请刷新页面或开启硬件加速后重试。
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-amber-500 text-stone-950 font-semibold text-sm hover:bg-amber-400 transition-colors"
            >
              重新加载场景
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
