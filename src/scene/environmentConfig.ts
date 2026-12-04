import type { QualityLevel } from '../chess/types';

export type BackgroundPresetId =
  | 'theme_studio'
  | 'cosmic_nebula'
  | 'aurora_borealis'
  | 'golden_dusk'
  | 'cyber_grid'
  | 'custom_image';

export type StarlightDensity = 'sparse' | 'medium' | 'dense';
export type StarlightSpeed = 'calm' | 'normal' | 'vivid';
export type StarlightColorTheme = 'gold' | 'ice' | 'aurora' | 'prism';

export interface BackgroundConfig {
  preset: BackgroundPresetId;
  customImageUrl: string | null;
  customImageName: string | null;
  dynamicMotion: boolean;
  brightness: number; // 0.35 .. 1.15
}

export interface StarlightConfig {
  enabled: boolean;
  density: StarlightDensity;
  speed: StarlightSpeed;
  colorTheme: StarlightColorTheme;
}

export interface BackgroundPresetMeta {
  id: Exclude<BackgroundPresetId, 'custom_image'>;
  name: string;
  swatches: [string, string, string];
}

export interface StarlightColorMeta {
  id: StarlightColorTheme;
  name: string;
  colors: [number, number, number];
  swatch: string;
}

export const BACKGROUND_PRESETS: BackgroundPresetMeta[] = [
  {
    id: 'theme_studio',
    name: '经典暗影',
    swatches: ['#0c0f17', '#1a2030', '#d4a84f'],
  },
  {
    id: 'cosmic_nebula',
    name: '星云幻境',
    swatches: ['#0d122e', '#3b1d68', '#e5b869'],
  },
  {
    id: 'aurora_borealis',
    name: '极光苍穹',
    swatches: ['#071824', '#10b981', '#6366f1'],
  },
  {
    id: 'golden_dusk',
    name: '鎏金晚霞',
    swatches: ['#1a1019', '#9a4a24', '#f4c76b'],
  },
  {
    id: 'cyber_grid',
    name: '霓虹星海',
    swatches: ['#080d22', '#06b6d4', '#a855f7'],
  },
];

export const STARLIGHT_COLOR_THEMES: StarlightColorMeta[] = [
  {
    id: 'gold',
    name: '鎏金',
    colors: [0xffe4a0, 0xf5c056, 0xfff7e2],
    swatch: '#f5c056',
  },
  {
    id: 'ice',
    name: '冰蓝',
    colors: [0x7dd3fc, 0xe0f2fe, 0x38bdf8],
    swatch: '#38bdf8',
  },
  {
    id: 'aurora',
    name: '极光',
    colors: [0x34d399, 0x818cf8, 0x5eead4],
    swatch: '#34d399',
  },
  {
    id: 'prism',
    name: '幻彩',
    colors: [0xfbbf24, 0xf472b6, 0x60a5fa],
    swatch: '#f472b6',
  },
];

export const DEFAULT_BACKGROUND_CONFIG: BackgroundConfig = {
  preset: 'theme_studio',
  customImageUrl: null,
  customImageName: null,
  dynamicMotion: false,
  brightness: 0.85,
};

export const DEFAULT_STARLIGHT_CONFIG: StarlightConfig = {
  enabled: false,
  density: 'medium',
  speed: 'normal',
  colorTheme: 'gold',
};

const STORAGE_KEY_ENV = 'yijing_chess_env_v1';
export const MAX_BACKGROUND_FILE_BYTES = 700_000;

export interface EnvironmentPreferences {
  background: BackgroundConfig;
  starlight: StarlightConfig;
}

export const DEFAULT_ENVIRONMENT: EnvironmentPreferences = {
  background: DEFAULT_BACKGROUND_CONFIG,
  starlight: DEFAULT_STARLIGHT_CONFIG,
};

export function resolveStarlightCount(density: StarlightDensity, quality: QualityLevel): number {
  const base = density === 'sparse' ? 120 : density === 'medium' ? 280 : 520;
  if (quality === 'low') return Math.round(base * 0.55);
  if (quality === 'balanced') return Math.round(base * 0.85);
  return base;
}

export function resolveStarlightSpeed(speed: StarlightSpeed): number {
  if (speed === 'calm') return 0.45;
  if (speed === 'vivid') return 2.15;
  return 1.0;
}

export function resolveBackdropFogDensity(preset: BackgroundPresetId): number {
  return preset === 'theme_studio' ? 0.024 : 0.0045;
}

export function sanitizeBackgroundConfig(raw: Partial<BackgroundConfig> | null | undefined): BackgroundConfig {
  const validPresets: BackgroundPresetId[] = [
    'theme_studio',
    'cosmic_nebula',
    'aurora_borealis',
    'golden_dusk',
    'cyber_grid',
    'custom_image',
  ];
  const preset = raw?.preset && validPresets.includes(raw.preset) ? raw.preset : DEFAULT_BACKGROUND_CONFIG.preset;
  const customImageUrl =
    typeof raw?.customImageUrl === 'string' && raw.customImageUrl.length <= 950_000
      && /^data:image\/(png|jpeg|webp);base64,/.test(raw.customImageUrl)
      ? raw.customImageUrl
      : null;
  const effectivePreset: BackgroundPresetId =
    preset === 'custom_image' && !customImageUrl ? DEFAULT_BACKGROUND_CONFIG.preset : preset;
  const brightness =
    typeof raw?.brightness === 'number' && Number.isFinite(raw.brightness)
      ? Math.max(0.35, Math.min(1.15, raw.brightness))
      : DEFAULT_BACKGROUND_CONFIG.brightness;

  return {
    preset: effectivePreset,
    customImageUrl,
    customImageName: typeof raw?.customImageName === 'string' ? raw.customImageName.slice(0, 60) : null,
    dynamicMotion: typeof raw?.dynamicMotion === 'boolean' ? raw.dynamicMotion : DEFAULT_BACKGROUND_CONFIG.dynamicMotion,
    brightness,
  };
}

export function sanitizeStarlightConfig(raw: Partial<StarlightConfig> | null | undefined): StarlightConfig {
  const validDensities: StarlightDensity[] = ['sparse', 'medium', 'dense'];
  const validSpeeds: StarlightSpeed[] = ['calm', 'normal', 'vivid'];
  const validColors: StarlightColorTheme[] = ['gold', 'ice', 'aurora', 'prism'];

  return {
    enabled: typeof raw?.enabled === 'boolean' ? raw.enabled : DEFAULT_STARLIGHT_CONFIG.enabled,
    density: raw?.density && validDensities.includes(raw.density) ? raw.density : DEFAULT_STARLIGHT_CONFIG.density,
    speed: raw?.speed && validSpeeds.includes(raw.speed) ? raw.speed : DEFAULT_STARLIGHT_CONFIG.speed,
    colorTheme:
      raw?.colorTheme && validColors.includes(raw.colorTheme)
        ? raw.colorTheme
        : DEFAULT_STARLIGHT_CONFIG.colorTheme,
  };
}

export async function loadEnvironmentPreferences(): Promise<EnvironmentPreferences> {
  const storage = window.LanMind?.storage;
  const raw = storage
    ? await storage.get(STORAGE_KEY_ENV)
    : JSON.parse(window.localStorage.getItem(STORAGE_KEY_ENV) ?? 'null');
  const value = raw as Partial<EnvironmentPreferences> | null;
  return {
    background: sanitizeBackgroundConfig(value?.background),
    starlight: sanitizeStarlightConfig(value?.starlight),
  };
}

let pendingSave = Promise.resolve();

export function saveEnvironmentPreferences(value: EnvironmentPreferences): Promise<void> {
  const next = pendingSave.then(async () => {
    const storage = window.LanMind?.storage;
    if (storage) await storage.set(STORAGE_KEY_ENV, value);
    else window.localStorage.setItem(STORAGE_KEY_ENV, JSON.stringify(value));
  });
  pendingSave = next.catch(() => undefined);
  return next;
}
