import * as THREE from 'three';
import type { ThemeId } from '../chess/types';

export interface PieceMaterialSpec {
  color: number;
  roughness: number;
  metalness: number;
  clearcoat: number;
  clearcoatRoughness: number;
  emissive: number;
  emissiveIntensity: number;
  transparent?: boolean;
  opacity?: number;
}

export interface ChessThemeConfig {
  id: ThemeId;
  name: string;
  tagline: string;
  swatches: [string, string, string]; // [lightPiece, darkPiece, accent]
  bgColor: number;
  fogColor: number;
  pedestalColor: number;
  frameColor: number;
  frameMetalness: number;
  frameRoughness: number;
  trimColor: number;
  trimMetalness: number;
  trimRoughness: number;
  lightSquareHex: string;
  darkSquareHex: string;
  squarePattern: 'marble' | 'wood' | 'ice' | 'jade' | 'carbon';
  squareRoughness: number;
  squareMetalness: number;
  whitePiece: PieceMaterialSpec;
  blackPiece: PieceMaterialSpec;
  whiteAccent: PieceMaterialSpec;
  blackAccent: PieceMaterialSpec;
  feltColor: number;
  keyLightColor: number;
  keyLightIntensity: number;
  fillLightColor: number;
  rimLightColor: number;
  accentHighlightColor: number;
  coordColor: string;
}

export const CHESS_THEMES: ChessThemeConfig[] = [
  {
    id: 'obsidian_gold',
    name: '皇家黑曜金',
    tagline: '黑曜大理石与象牙瓷釉，镶嵌24K拉丝金环',
    swatches: ['#efe9db', '#1c2028', '#d4af37'],
    bgColor: 0x090b11,
    fogColor: 0x090b11,
    pedestalColor: 0x0c0f17,
    frameColor: 0x15171e,
    frameMetalness: 0.28,
    frameRoughness: 0.36,
    trimColor: 0xd8b24c,
    trimMetalness: 0.9,
    trimRoughness: 0.22,
    lightSquareHex: '#d8ceb9',
    darkSquareHex: '#222731',
    squarePattern: 'marble',
    squareRoughness: 0.28,
    squareMetalness: 0.08,
    whitePiece: {
      color: 0xe6dcc8,
      roughness: 0.3,
      metalness: 0.04,
      clearcoat: 0.45,
      clearcoatRoughness: 0.22,
      emissive: 0x0f0c06,
      emissiveIntensity: 0.04,
    },
    blackPiece: {
      color: 0x1d222d,
      roughness: 0.26,
      metalness: 0.35,
      clearcoat: 0.65,
      clearcoatRoughness: 0.16,
      emissive: 0x06080d,
      emissiveIntensity: 0.06,
    },
    whiteAccent: {
      color: 0xdcb44c,
      roughness: 0.24,
      metalness: 0.9,
      clearcoat: 0.35,
      clearcoatRoughness: 0.2,
      emissive: 0x221704,
      emissiveIntensity: 0.1,
    },
    blackAccent: {
      color: 0xc99c38,
      roughness: 0.24,
      metalness: 0.9,
      clearcoat: 0.35,
      clearcoatRoughness: 0.22,
      emissive: 0x1c1203,
      emissiveIntensity: 0.1,
    },
    feltColor: 0x5c1922,
    keyLightColor: 0xffefd0,
    keyLightIntensity: 1.85,
    fillLightColor: 0x86a8d6,
    rimLightColor: 0xf0c25c,
    accentHighlightColor: 0xe7c258,
    coordColor: '#d4b464',
  },
  {
    id: 'walnut_classic',
    name: '古典胡桃木',
    tagline: '黄杨木与紫檀车削纹路，锦标赛手工艺质感',
    swatches: ['#e8cfa6', '#532c19', '#c28f4c'],
    bgColor: 0x14100c,
    fogColor: 0x14100c,
    pedestalColor: 0x1c1510,
    frameColor: 0x3b2114,
    frameMetalness: 0.05,
    frameRoughness: 0.46,
    trimColor: 0xb88c4a,
    trimMetalness: 0.82,
    trimRoughness: 0.28,
    lightSquareHex: '#dfc296',
    darkSquareHex: '#6b3e26',
    squarePattern: 'wood',
    squareRoughness: 0.44,
    squareMetalness: 0.02,
    whitePiece: {
      color: 0xe7cca0,
      roughness: 0.36,
      metalness: 0.02,
      clearcoat: 0.38,
      clearcoatRoughness: 0.28,
      emissive: 0x140d06,
      emissiveIntensity: 0.08,
    },
    blackPiece: {
      color: 0x4b2415,
      roughness: 0.34,
      metalness: 0.05,
      clearcoat: 0.45,
      clearcoatRoughness: 0.24,
      emissive: 0x120603,
      emissiveIntensity: 0.08,
    },
    whiteAccent: {
      color: 0xc99c52,
      roughness: 0.26,
      metalness: 0.84,
      clearcoat: 0.25,
      clearcoatRoughness: 0.22,
      emissive: 0x1a1204,
      emissiveIntensity: 0.1,
    },
    blackAccent: {
      color: 0xa97d3b,
      roughness: 0.28,
      metalness: 0.84,
      clearcoat: 0.25,
      clearcoatRoughness: 0.24,
      emissive: 0x160e03,
      emissiveIntensity: 0.1,
    },
    feltColor: 0x1d4d31,
    keyLightColor: 0xffe7c2,
    keyLightIntensity: 2.25,
    fillLightColor: 0x9bb7d9,
    rimLightColor: 0xffc987,
    accentHighlightColor: 0xdfb164,
    coordColor: '#d9bc8c',
  },
  {
    id: 'glacial_crystal',
    name: '冰晶琉璃',
    tagline: '极地霜白水晶与深海蓝宝，镜面银镀棱角',
    swatches: ['#dceeff', '#1c4678', '#7cd4ff'],
    bgColor: 0x09111d,
    fogColor: 0x09111d,
    pedestalColor: 0x0f1a2b,
    frameColor: 0x17263b,
    frameMetalness: 0.55,
    frameRoughness: 0.24,
    trimColor: 0xb9d7ee,
    trimMetalness: 0.92,
    trimRoughness: 0.14,
    lightSquareHex: '#d7e7f5',
    darkSquareHex: '#233b59',
    squarePattern: 'ice',
    squareRoughness: 0.16,
    squareMetalness: 0.18,
    whitePiece: {
      color: 0xe3f3ff,
      roughness: 0.12,
      metalness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      emissive: 0x17324a,
      emissiveIntensity: 0.22,
      transparent: true,
      opacity: 0.88,
    },
    blackPiece: {
      color: 0x1d4b82,
      roughness: 0.14,
      metalness: 0.28,
      clearcoat: 1.0,
      clearcoatRoughness: 0.1,
      emissive: 0x081e3b,
      emissiveIntensity: 0.26,
      transparent: true,
      opacity: 0.9,
    },
    whiteAccent: {
      color: 0xdbe9f6,
      roughness: 0.14,
      metalness: 0.95,
      clearcoat: 0.6,
      clearcoatRoughness: 0.1,
      emissive: 0x1b344d,
      emissiveIntensity: 0.18,
    },
    blackAccent: {
      color: 0x77c9f5,
      roughness: 0.16,
      metalness: 0.9,
      clearcoat: 0.6,
      clearcoatRoughness: 0.12,
      emissive: 0x0f3b5c,
      emissiveIntensity: 0.25,
    },
    feltColor: 0x10253f,
    keyLightColor: 0xeaf4ff,
    keyLightIntensity: 2.4,
    fillLightColor: 0x6eaee8,
    rimLightColor: 0x8cdbff,
    accentHighlightColor: 0x66ccff,
    coordColor: '#98c7e8',
  },
  {
    id: 'imperial_jade',
    name: '翡翠玉雕',
    tagline: '温润青玉与朱漆乌石，古铜鎏金纹饰',
    swatches: ['#9dd6b8', '#242724', '#c99b53'],
    bgColor: 0x0a120e,
    fogColor: 0x0a120e,
    pedestalColor: 0x101c16,
    frameColor: 0x1a261f,
    frameMetalness: 0.18,
    frameRoughness: 0.4,
    trimColor: 0xc89a50,
    trimMetalness: 0.85,
    trimRoughness: 0.26,
    lightSquareHex: '#c6dfd0',
    darkSquareHex: '#243a30',
    squarePattern: 'jade',
    squareRoughness: 0.22,
    squareMetalness: 0.06,
    whitePiece: {
      color: 0xa8dec0,
      roughness: 0.18,
      metalness: 0.05,
      clearcoat: 0.88,
      clearcoatRoughness: 0.12,
      emissive: 0x0d2b1d,
      emissiveIntensity: 0.2,
    },
    blackPiece: {
      color: 0x262121,
      roughness: 0.22,
      metalness: 0.18,
      clearcoat: 0.78,
      clearcoatRoughness: 0.14,
      emissive: 0x1c0806,
      emissiveIntensity: 0.15,
    },
    whiteAccent: {
      color: 0xd4a95a,
      roughness: 0.25,
      metalness: 0.88,
      clearcoat: 0.35,
      clearcoatRoughness: 0.2,
      emissive: 0x221705,
      emissiveIntensity: 0.15,
    },
    blackAccent: {
      color: 0xb84632,
      roughness: 0.26,
      metalness: 0.65,
      clearcoat: 0.6,
      clearcoatRoughness: 0.18,
      emissive: 0x330d06,
      emissiveIntensity: 0.22,
    },
    feltColor: 0x3b1814,
    keyLightColor: 0xfff2dc,
    keyLightIntensity: 2.3,
    fillLightColor: 0x8bc9b0,
    rimLightColor: 0xe6b96c,
    accentHighlightColor: 0x74d9a8,
    coordColor: '#a8cfb8',
  },
  {
    id: 'cyber_titanium',
    name: '星际曜钛',
    tagline: '拉丝星钛与哑光碳纤，琥珀与冰蓝能量环',
    swatches: ['#cfd5df', '#1e222b', '#f59e0b'],
    bgColor: 0x080a0f,
    fogColor: 0x080a0f,
    pedestalColor: 0x0e1118,
    frameColor: 0x161922,
    frameMetalness: 0.72,
    frameRoughness: 0.3,
    trimColor: 0xf59e0b,
    trimMetalness: 0.8,
    trimRoughness: 0.22,
    lightSquareHex: '#949eae',
    darkSquareHex: '#1b2029',
    squarePattern: 'carbon',
    squareRoughness: 0.32,
    squareMetalness: 0.42,
    whitePiece: {
      color: 0xd2d8e2,
      roughness: 0.22,
      metalness: 0.82,
      clearcoat: 0.4,
      clearcoatRoughness: 0.18,
      emissive: 0x0a1322,
      emissiveIntensity: 0.12,
    },
    blackPiece: {
      color: 0x222733,
      roughness: 0.38,
      metalness: 0.68,
      clearcoat: 0.25,
      clearcoatRoughness: 0.26,
      emissive: 0x07090f,
      emissiveIntensity: 0.1,
    },
    whiteAccent: {
      color: 0x38bdf8,
      roughness: 0.18,
      metalness: 0.7,
      clearcoat: 0.5,
      clearcoatRoughness: 0.12,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.55,
    },
    blackAccent: {
      color: 0xf59e0b,
      roughness: 0.18,
      metalness: 0.7,
      clearcoat: 0.5,
      clearcoatRoughness: 0.12,
      emissive: 0xd97706,
      emissiveIntensity: 0.6,
    },
    feltColor: 0x12151d,
    keyLightColor: 0xf0f4ff,
    keyLightIntensity: 2.35,
    fillLightColor: 0x6ea8e6,
    rimLightColor: 0xf5a623,
    accentHighlightColor: 0xf59e0b,
    coordColor: '#c4cddc',
  },
];

export const THEME_MAP: Record<ThemeId, ChessThemeConfig> = CHESS_THEMES.reduce(
  (acc, t) => {
    acc[t.id] = t;
    return acc;
  },
  {} as Record<ThemeId, ChessThemeConfig>,
);

/**
 * Generates a crisp procedural CanvasTexture for a single chessboard square material
 * (marble veining, wood grain, frosted crystal facets, jade clouding, or carbon weave)
 * plus a matching bump map.
 */
export function createSquareTextures(
  baseHex: string,
  pattern: ChessThemeConfig['squarePattern'],
  isLight: boolean,
  maxAnisotropy: number,
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Subtle seeded pseudo-random
  let seed = (isLight ? 1337 : 7919) + pattern.charCodeAt(0) * 97;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  if (pattern === 'marble' || pattern === 'jade') {
    const veinAlpha = isLight ? 0.1 : 0.14;
    const veinColor = isLight ? 'rgba(40,42,48,' : 'rgba(220,210,185,';
    for (let v = 0; v < 7; v++) {
      ctx.beginPath();
      bCtx.beginPath();
      let x = rand() * size;
      let y = 0;
      ctx.moveTo(x, y);
      bCtx.moveTo(x, y);
      for (let step = 1; step <= 8; step++) {
        x += (rand() - 0.5) * 48;
        y = (step / 8) * size;
        ctx.lineTo(x, y);
        bCtx.lineTo(x, y);
      }
      ctx.strokeStyle = `${veinColor}${veinAlpha})`;
      ctx.lineWidth = 1 + rand() * 2.5;
      ctx.stroke();

      bCtx.strokeStyle = 'rgba(200,200,200,0.16)';
      bCtx.lineWidth = 1.5;
      bCtx.stroke();
    }
    // Soft mineral clouds
    for (let c = 0; c < 14; c++) {
      const gx = rand() * size;
      const gy = rand() * size;
      const gr = 24 + rand() * 54;
      const grad = ctx.createRadialGradient(gx, gy, 2, gx, gy, gr);
      grad.addColorStop(0, isLight ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.05)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
    }
  } else if (pattern === 'wood') {
    for (let y = 0; y < size; y += 3) {
      const wave = Math.sin(y * 0.08) * 6;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(size * 0.33, y + wave, size * 0.66, y - wave, size, y);
      ctx.strokeStyle = isLight ? 'rgba(110,65,28,0.12)' : 'rgba(24,10,4,0.18)';
      ctx.lineWidth = 1.2 + rand() * 1.4;
      ctx.stroke();

      bCtx.beginPath();
      bCtx.moveTo(0, y);
      bCtx.lineTo(size, y);
      bCtx.strokeStyle = rand() > 0.5 ? 'rgba(155,155,155,0.22)' : 'rgba(100,100,100,0.22)';
      bCtx.lineWidth = 1;
      bCtx.stroke();
    }
  } else if (pattern === 'ice') {
    for (let i = 0; i < 16; i++) {
      const x1 = rand() * size;
      const y1 = rand() * size;
      const angle = rand() * Math.PI * 2;
      const len = 30 + rand() * 90;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x1 + Math.cos(angle) * len, y1 + Math.sin(angle) * len);
      ctx.strokeStyle = isLight ? 'rgba(255,255,255,0.28)' : 'rgba(140,210,255,0.18)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    const sheen = ctx.createLinearGradient(0, 0, size, size);
    sheen.addColorStop(0, 'rgba(255,255,255,0.12)');
    sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
    sheen.addColorStop(1, 'rgba(140,210,255,0.1)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, size, size);
  } else if (pattern === 'carbon') {
    const step = 16;
    for (let y = 0; y < size; y += step) {
      for (let x = 0; x < size; x += step) {
        const odd = ((x + y) / step) % 2 === 0;
        ctx.fillStyle = odd ? 'rgba(255,255,255,0.055)' : 'rgba(0,0,0,0.12)';
        ctx.fillRect(x, y, step - 1, step - 1);
        bCtx.fillStyle = odd ? '#999999' : '#6c6c6c';
        bCtx.fillRect(x, y, step - 1, step - 1);
      }
    }
  }

  // Subtle chamfer border frame on every square
  ctx.strokeStyle = isLight ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, size - 4, size - 4);

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

/**
 * Creates a crisp coordinate label texture for board border markings (a-h, 1-8).
 */
export function createCoordinateTexture(label: string, color: string, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 64, 64);
  ctx.fillStyle = color;
  ctx.font = '600 32px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 32, 34);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Generates a soft radial shadow disc texture for grounded contact shadows under each piece.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.14, size / 2, size / 2, size * 0.48);
  grad.addColorStop(0, 'rgba(0,0,0,0.68)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.34)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
