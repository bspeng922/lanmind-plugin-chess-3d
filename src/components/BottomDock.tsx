import { useId, useRef, useState, type ChangeEvent, type KeyboardEvent } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Cpu,
  Flag,
  Gauge,
  ImagePlus,
  Lightbulb,
  Palette,
  RefreshCw,
  Sparkles,
  Trash2,
  Undo2,
} from 'lucide-react';
import {
  DIFFICULTIES,
  type CameraPresetId,
  type DifficultyId,
  type GameMode,
  type HintArrow,
  type QualityLevel,
  type ThemeId,
} from '../chess/types';
import { CHESS_THEMES } from '../scene/themes';
import { isComposingKeyboardEvent } from '../keyboard';
import {
  BACKGROUND_PRESETS,
  DEFAULT_BACKGROUND_CONFIG,
  MAX_BACKGROUND_FILE_BYTES,
  STARLIGHT_COLOR_THEMES,
  type BackgroundConfig,
  type StarlightConfig,
  type StarlightDensity,
  type StarlightSpeed,
} from '../scene/environmentConfig';

const DOCK_TABS = [
  { id: 'match', label: '对局与AI', shortLabel: '对局', icon: Cpu },
  { id: 'camera', label: '动态视角', shortLabel: '视角', icon: Camera },
  { id: 'theme', label: '棋子皮肤', shortLabel: '皮肤', icon: Palette },
  { id: 'atmosphere', label: '氛围特效', shortLabel: '氛围', icon: Sparkles },
  { id: 'perf', label: '画质性能', shortLabel: '画质', icon: Gauge },
] as const;
type DockTab = (typeof DOCK_TABS)[number]['id'];

interface BottomDockProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  gameMode: GameMode;
  difficulty: DifficultyId;
  cameraPreset: CameraPresetId;
  themeId: ThemeId;
  quality: QualityLevel;
  showCoords: boolean;
  backgroundConfig: BackgroundConfig;
  starlightConfig: StarlightConfig;
  environmentError: string;
  lanPending: boolean;
  canResign: boolean;
  canUndo: boolean;
  isAiThinking: boolean;
  isReplayBrowsing: boolean;
  hintArrow: HintArrow | null;
  onChangeDifficulty: (d: DifficultyId) => void;
  onUndo: () => void;
  onRequestHint: () => void;
  onResign: () => void;
  onSelectCamera: (preset: CameraPresetId) => void;
  onFlipBoard: () => void;
  onSelectTheme: (theme: ThemeId) => void;
  onChangeBackground: (next: BackgroundConfig) => void;
  onChangeStarlight: (next: StarlightConfig) => void;
  onSelectQuality: (q: QualityLevel) => void;
  onToggleCoords: () => void;
}

const CAMERA_OPTIONS: Array<{ id: CameraPresetId; label: string }> = [
  { id: 'classic', label: '经典对弈' },
  { id: 'overhead', label: '俯视全景' },
  { id: 'dramatic', label: '侧翼特写' },
  { id: 'dynamic', label: '动态跟随' },
];

const QUALITY_OPTIONS: Array<{ id: QualityLevel; label: string; desc: string }> = [
  { id: 'low', label: '流畅省电', desc: '关闭阴影 · 低端机稳帧' },
  { id: 'balanced', label: '均衡模式', desc: '柔和阴影 · 高帧率推荐' },
  { id: 'ultra', label: '极致画质', desc: '高清阴影 · 全特效粒子' },
];

const DENSITY_OPTIONS: Array<{ id: StarlightDensity; label: string }> = [
  { id: 'sparse', label: '稀疏' },
  { id: 'medium', label: '适中' },
  { id: 'dense', label: '璀璨' },
];

const SPEED_OPTIONS: Array<{ id: StarlightSpeed; label: string }> = [
  { id: 'calm', label: '轻柔' },
  { id: 'normal', label: '舒缓' },
  { id: 'vivid', label: '流光' },
];

export function BottomDock({
  collapsed,
  onToggleCollapse,
  gameMode,
  difficulty,
  cameraPreset,
  themeId,
  quality,
  showCoords,
  backgroundConfig,
  starlightConfig,
  environmentError,
  lanPending,
  canResign,
  canUndo,
  isAiThinking,
  isReplayBrowsing,
  hintArrow,
  onChangeDifficulty,
  onUndo,
  onRequestHint,
  onResign,
  onSelectCamera,
  onFlipBoard,
  onSelectTheme,
  onChangeBackground,
  onChangeStarlight,
  onSelectQuality,
  onToggleCoords,
}: BottomDockProps) {
  const [activeTab, setActiveTab] = useState<DockTab>('match');
  const tabId = useId();
  const nativeFocusGroup = 'focusGroup' in HTMLElement.prototype;
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const moveTabFocus = (event: KeyboardEvent<HTMLDivElement>) => {
    if (isComposingKeyboardEvent(event.nativeEvent)) return;
    const index = DOCK_TABS.findIndex(tab => tab.id === activeTab);
    const last = DOCK_TABS.length - 1;
    let next: number;
    switch (event.key) {
      case 'ArrowLeft': next = index === 0 ? last : index - 1; break;
      case 'ArrowRight': next = index === last ? 0 : index + 1; break;
      case 'Home': next = 0; break;
      case 'End': next = last; break;
      default: return;
    }
    event.preventDefault();
    event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus();
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setUploadError('请选择 PNG / JPG / WebP 格式图片');
      return;
    }
    if (file.size > MAX_BACKGROUND_FILE_BYTES) {
      setUploadError('图片大小请控制在 700 KB 以内');
      return;
    }
    setUploadError(null);
    const reader = new FileReader();
    reader.onerror = () => setUploadError('无法读取背景图片');
    reader.onload = () => {
      const data = reader.result;
      if (typeof data !== 'string') return;
      const image = new Image();
      image.onerror = () => setUploadError('无法解码背景图片');
      image.onload = () => {
        if (image.naturalWidth > 4096 || image.naturalHeight > 4096) {
          setUploadError('图片宽高请控制在 4096 像素以内');
          return;
        }
        onChangeBackground({
          ...backgroundConfig,
          preset: 'custom_image',
          customImageUrl: data,
          customImageName: file.name,
        });
      };
      image.src = data;
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="absolute inset-x-0 bottom-3 z-20 flex justify-center pointer-events-none px-2">
      <div
        className="flex flex-col items-center w-[min(920px,96vw)] pointer-events-none transition-transform duration-300 ease-out"
        style={{ transform: collapsed ? 'translateY(calc(100% - 32px))' : 'translateY(0)' }}
      >
        {/* Attached Collapse / Expand Zen Mode Toggle */}
        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleCollapse();
          }}
          className="pointer-events-auto flex items-center gap-1.5 px-3.5 py-1 rounded-t-lg bg-[#0d1018]/94 border border-b-0 border-amber-200/20 text-[11px] font-medium text-stone-300 hover:text-amber-200 transition-colors cursor-pointer whitespace-nowrap"
        >
          {collapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          <span>{collapsed ? '展开控制栏 [H]' : '收起控制栏 [H]'}</span>
        </button>

        {/* Unified Horizontal Control Dock */}
        <div
          className="pointer-events-auto w-full rounded-xl bg-[#0d1018]/94 border border-amber-200/20 shadow-2xl overflow-hidden"
          data-testid="bottom-control-dock" data-glass-surface="panel"
        >
          {/* Compact Tab Strip */}
          <div className="flex items-center justify-between gap-2 px-2 sm:px-3 py-1.5 sm:py-2 border-b border-white/8 overflow-x-auto chess-scroll">
            <div
              className="grid grid-cols-5 sm:flex sm:items-center gap-1 w-full sm:w-auto shrink-0"
              role="tablist"
              aria-label="控制面板分页"
              onKeyDown={nativeFocusGroup ? undefined : moveTabFocus}
              {...(nativeFocusGroup ? { focusgroup: 'tablist wrap nomemory' } : {})}
            >
              {DOCK_TABS.map((tab) => {
                const Icon = tab.icon;
                const selected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    id={`${tabId}-${tab.id}`}
                    type="button"
                    role="tab"
                    aria-label={tab.label}
                    aria-selected={selected}
                    tabIndex={nativeFocusGroup || selected ? 0 : -1}
                    {...(nativeFocusGroup && selected ? { focusgroupstart: '' } : {})}
                    onFocus={() => setActiveTab(tab.id)}
                    onClick={() => setActiveTab(tab.id)}
                    className={`relative px-1.5 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-medium flex items-center justify-center sm:justify-start gap-1 sm:gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      selected
                        ? "bg-amber-400/95 text-stone-950 after:absolute after:inset-x-2 after:bottom-0.5 after:border-b after:border-current after:content-['']"
                        : 'text-stone-300 hover:text-white hover:bg-white/6'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0 hidden min-[370px]:block" />
                    <span className="hidden sm:inline">{tab.label}</span>
                    <span className="sm:hidden">{tab.shortLabel}</span>
                  </button>
                );
              })}
            </div>

            {hintArrow && (
              <div className="hidden sm:block text-xs text-emerald-300 font-mono-num whitespace-nowrap shrink-0 pr-1">
                推荐着法: {hintArrow.san} ({hintArrow.evalLabel})
              </div>
            )}
          </div>

          {/* Tab Body */}
          <div role="tabpanel" aria-labelledby={`${tabId}-${activeTab}`}
            className="max-h-[min(42vh,240px)] overflow-y-auto chess-scroll px-3.5 py-2.5">
            {activeTab === 'match' && (
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                {/* AI Difficulty Controls */}
                {gameMode === 'ai' && <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-xs text-stone-400 mr-1 whitespace-nowrap">AI 难度:</span>
                  {DIFFICULTIES.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => onChangeDifficulty(d.id)}
                      className={`px-2.5 py-1.5 rounded-md text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        difficulty === d.id && gameMode === 'ai'
                          ? 'bg-amber-400/20 border border-amber-400/60 text-amber-200 font-semibold'
                          : 'bg-[#151926] border border-white/10 text-stone-300 hover:text-white hover:border-white/25 disabled:opacity-40'
                      }`}
                    >
                      {d.name}
                    </button>
                  ))}
                </div>}

                {/* Action Buttons */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  {gameMode === 'ai' && <><button
                    type="button"
                    disabled={!canUndo || isAiThinking || isReplayBrowsing}
                    onClick={onUndo}
                    className="px-2.5 py-1.5 rounded-md bg-[#151926] border border-white/12 hover:border-amber-300/40 disabled:opacity-40 text-xs text-stone-200 flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Undo2 className="w-3.5 h-3.5" />
                    <span>悔棋</span>
                  </button>
                  <button
                    type="button"
                    disabled={isAiThinking || isReplayBrowsing}
                    onClick={onRequestHint}
                    className="px-2.5 py-1.5 rounded-md bg-emerald-950/70 border border-emerald-400/35 hover:border-emerald-300/70 disabled:opacity-40 text-xs text-emerald-200 flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Lightbulb className="w-3.5 h-3.5" />
                    <span>AI 支招</span>
                  </button></>}
                  <button
                    type="button"
                    disabled={!canResign || lanPending || isReplayBrowsing}
                    onClick={onResign}
                    className="px-2.5 py-1.5 rounded-md bg-rose-950/60 border border-rose-400/30 hover:border-rose-400/65 disabled:opacity-40 text-xs text-rose-200 flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Flag className="w-3.5 h-3.5" />
                    <span>认输</span>
                  </button>
                </div>
              </div>
            )}

            {activeTab === 'camera' && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 flex-wrap">
                  {CAMERA_OPTIONS.map((cam) => (
                    <button
                      key={cam.id}
                      type="button"
                      onClick={() => onSelectCamera(cam.id)}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        cameraPreset === cam.id
                          ? 'bg-amber-400/20 border border-amber-400/65 text-amber-200 font-semibold'
                          : 'bg-[#151926] border border-white/10 text-stone-300 hover:text-white hover:border-white/25'
                      }`}
                    >
                      {cam.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={onFlipBoard}
                  className="px-3 py-1.5 rounded-md bg-[#151926] border border-amber-200/25 hover:border-amber-300/60 text-xs text-amber-100 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>旋转翻转棋盘 180°</span>
                </button>
              </div>
            )}

            {activeTab === 'theme' && (
              <div className="flex items-center gap-2 overflow-x-auto chess-scroll pb-0.5">
                {CHESS_THEMES.map((t) => {
                  const selected = themeId === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onSelectTheme(t.id)}
                      className={`px-3 py-1.5 rounded-lg border text-left flex items-center gap-2.5 transition-colors cursor-pointer shrink-0 ${
                        selected
                          ? 'bg-amber-400/15 border-amber-400/70 text-amber-100'
                          : 'bg-[#141824] border-white/10 text-stone-300 hover:border-white/25 hover:text-white'
                      }`}
                    >
                      <span className="flex items-center -space-x-1 shrink-0" aria-hidden="true">
                        {t.swatches.map((hex, i) => (
                          <span
                            key={i}
                            className="w-3.5 h-3.5 rounded-full border border-black/50"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </span>
                      <span className="text-xs font-medium whitespace-nowrap">{t.name}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {activeTab === 'atmosphere' && (
              <div className="space-y-2.5">
                {/* Row 1: Dynamic Background Presets & Custom Image Upload */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs text-stone-400 mr-0.5 whitespace-nowrap">动态背景:</span>
                    {BACKGROUND_PRESETS.map((bg) => {
                      const selected = backgroundConfig.preset === bg.id;
                      return (
                        <button
                          key={bg.id}
                          type="button"
                          onClick={() =>
                            onChangeBackground({
                              ...backgroundConfig,
                              preset: bg.id,
                            })
                          }
                          aria-pressed={selected}
                          className={`px-2.5 py-1.5 rounded-md border text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                            selected
                              ? 'bg-amber-400/18 border-amber-400/65 text-amber-100 font-semibold'
                              : 'bg-[#151926] border-white/10 text-stone-300 hover:text-white hover:border-white/25'
                          }`}
                        >
                          <span
                            className="w-3 h-3 rounded-full border border-white/25 shrink-0"
                            style={{
                              background: `linear-gradient(135deg, ${bg.swatches[0]} 0%, ${bg.swatches[1]} 55%, ${bg.swatches[2]} 100%)`,
                            }}
                            aria-hidden="true"
                          />
                          <span>{bg.name}</span>
                        </button>
                      );
                    })}

                    {/* Custom Image Upload Control */}
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      aria-label="上传自定义背景图"
                      data-testid="custom-bg-file-input"
                      onChange={handleFileChange}
                      hidden
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className={`px-2.5 py-1.5 rounded-md border text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        backgroundConfig.preset === 'custom_image'
                          ? 'bg-emerald-500/20 border-emerald-400/65 text-emerald-100 font-semibold'
                          : 'bg-[#151926] border-amber-200/25 hover:border-amber-300/60 text-amber-100'
                      }`}
                    >
                      <ImagePlus className="w-3.5 h-3.5 shrink-0" />
                      <span>{backgroundConfig.customImageUrl ? '更换背景图' : '上传背景图'}</span>
                    </button>

                    {backgroundConfig.customImageUrl && (
                      <button
                        type="button"
                        aria-pressed={backgroundConfig.preset === 'custom_image'}
                        onClick={() => onChangeBackground({ ...backgroundConfig, preset: 'custom_image' })}
                        className="shrink-0 whitespace-nowrap rounded-md border border-white/10 bg-[#151926] px-2.5 py-1.5 text-xs text-stone-300 aria-pressed:border-emerald-400/65 aria-pressed:text-emerald-100"
                      >
                        自定义图
                      </button>
                    )}

                    {backgroundConfig.customImageUrl && (
                      <button
                        type="button"
                        aria-label="清除自定义背景图"
                        title="清除自定义背景图"
                        onClick={() =>
                          onChangeBackground({
                            ...backgroundConfig,
                            preset:
                              backgroundConfig.preset === 'custom_image'
                                ? DEFAULT_BACKGROUND_CONFIG.preset
                                : backgroundConfig.preset,
                            customImageUrl: null,
                            customImageName: null,
                          })
                        }
                        className="p-1.5 rounded-md bg-rose-950/60 border border-rose-400/30 hover:border-rose-400/65 text-rose-200 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Motion & Brightness Controls */}
                  <div className="flex items-center gap-2 shrink-0">
                    {backgroundConfig.preset !== 'theme_studio' && (
                      <>
                        <button
                          type="button"
                          aria-pressed={backgroundConfig.dynamicMotion}
                          onClick={() =>
                            onChangeBackground({
                              ...backgroundConfig,
                              dynamicMotion: !backgroundConfig.dynamicMotion,
                            })
                          }
                          className={`px-2.5 py-1.5 rounded-md border text-xs transition-colors cursor-pointer whitespace-nowrap ${
                            backgroundConfig.dynamicMotion
                              ? 'bg-amber-400/18 border-amber-400/55 text-amber-200'
                              : 'bg-[#151926] border-white/10 text-stone-400 hover:text-white'
                          }`}
                        >
                          动态漂移: {backgroundConfig.dynamicMotion ? '开启' : '静止'}
                        </button>
                        <label className="flex items-center gap-1.5 text-xs text-stone-300 whitespace-nowrap">
                          <span className="text-stone-400">亮度</span>
                          <input
                            type="range"
                            min={0.35}
                            max={1.15}
                            step={0.05}
                            aria-label="背景亮度"
                            value={backgroundConfig.brightness}
                            onChange={(e) =>
                              onChangeBackground({
                                ...backgroundConfig,
                                brightness: Number(e.target.value),
                              })
                            }
                            className="w-16 accent-amber-400 cursor-pointer"
                          />
                        </label>
                      </>
                    )}
                  </div>
                </div>

                {(uploadError || environmentError) && (
                  <p className="text-[11px] text-rose-400" role="alert">
                    {uploadError || environmentError}
                  </p>
                )}

                {/* Row 2: Configurable Starlight Particle Effects */}
                <div className="pt-2 border-t border-white/8 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs text-stone-400 mr-0.5 whitespace-nowrap">星光粒子:</span>
                    <button
                      type="button"
                      aria-label="星光粒子"
                      aria-pressed={starlightConfig.enabled}
                      onClick={() =>
                        onChangeStarlight({
                          ...starlightConfig,
                          enabled: !starlightConfig.enabled,
                        })
                      }
                      className={`px-2.5 py-1 rounded-md border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        starlightConfig.enabled
                          ? 'bg-amber-400/20 border-amber-400/65 text-amber-200'
                          : 'bg-[#151926] border-white/10 text-stone-400 hover:text-white'
                      }`}
                    >
                      {starlightConfig.enabled ? '已开启' : '已关闭'}
                    </button>

                    <span className="text-[11px] text-stone-500 ml-1">密度</span>
                    {DENSITY_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={!starlightConfig.enabled}
                        aria-pressed={starlightConfig.density === opt.id}
                        onClick={() =>
                          onChangeStarlight({ ...starlightConfig, density: opt.id })
                        }
                        className={`px-2 py-1 rounded-md text-xs transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap ${
                          starlightConfig.density === opt.id && starlightConfig.enabled
                            ? 'bg-amber-400/20 border border-amber-400/60 text-amber-200 font-semibold'
                            : 'bg-[#151926] border border-white/10 text-stone-300 hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}

                    <span className="text-[11px] text-stone-500 ml-1">流速</span>
                    {SPEED_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={!starlightConfig.enabled}
                        aria-pressed={starlightConfig.speed === opt.id}
                        onClick={() =>
                          onChangeStarlight({ ...starlightConfig, speed: opt.id })
                        }
                        className={`px-2 py-1 rounded-md text-xs transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap ${
                          starlightConfig.speed === opt.id && starlightConfig.enabled
                            ? 'bg-amber-400/20 border border-amber-400/60 text-amber-200 font-semibold'
                            : 'bg-[#151926] border border-white/10 text-stone-300 hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  {/* Starlight Color Palette */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[11px] text-stone-500">星色</span>
                    {STARLIGHT_COLOR_THEMES.map((ct) => {
                      const active = starlightConfig.colorTheme === ct.id && starlightConfig.enabled;
                      return (
                        <button
                          key={ct.id}
                          type="button"
                          disabled={!starlightConfig.enabled}
                        aria-pressed={starlightConfig.colorTheme === ct.id}
                          onClick={() =>
                            onChangeStarlight({ ...starlightConfig, colorTheme: ct.id })
                          }
                          className={`px-2 py-1 rounded-md border text-xs flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap ${
                            active
                              ? 'bg-amber-400/18 border-amber-400/65 text-amber-100 font-semibold'
                              : 'bg-[#151926] border-white/10 text-stone-300 hover:text-white'
                          }`}
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: ct.swatch }}
                            aria-hidden="true"
                          />
                          <span>{ct.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'perf' && (
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-1.5 flex-wrap">
                  {QUALITY_OPTIONS.map((q) => (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => onSelectQuality(q.id)}
                      className={`px-3 py-1.5 rounded-md text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        quality === q.id
                          ? 'bg-amber-400/20 border border-amber-400/65 text-amber-200 font-semibold'
                          : 'bg-[#151926] border border-white/10 text-stone-300 hover:text-white'
                      }`}
                    >
                      <span>{q.label}</span>
                      <span className="hidden sm:inline text-stone-400 ml-1.5 font-normal">
                        · {q.desc}
                      </span>
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={onToggleCoords}
                  className={`px-3 py-1.5 rounded-md border text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    showCoords
                      ? 'bg-amber-400/15 border-amber-400/50 text-amber-200'
                      : 'bg-[#151926] border-white/10 text-stone-400 hover:text-white'
                  }`}
                >
                  棋盘坐标: {showCoords ? '显示' : '隐藏'}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
