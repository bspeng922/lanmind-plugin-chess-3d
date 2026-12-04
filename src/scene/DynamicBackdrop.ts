import * as THREE from 'three';
import type { QualityLevel } from '../chess/types';
import {
  resolveStarlightCount,
  resolveStarlightSpeed,
  STARLIGHT_COLOR_THEMES,
  type BackgroundConfig,
  type BackgroundPresetId,
  type StarlightConfig,
} from './environmentConfig';

const MAX_STARS = 560;

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function presetToModeIndex(preset: BackgroundPresetId): number {
  switch (preset) {
    case 'cosmic_nebula':
      return 0;
    case 'aurora_borealis':
      return 1;
    case 'golden_dusk':
      return 2;
    case 'cyber_grid':
      return 3;
    case 'custom_image':
      return 4;
    case 'theme_studio':
    default:
      return -1;
  }
}

const SKY_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uMode;
  uniform float uBrightness;
  uniform float uMotion;
  uniform vec2 uResolution;
  uniform vec2 uParallax;
  uniform float uImageAspect;
  uniform sampler2D uCustomTex;

  varying vec3 vWorldDir;

  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  float noise3(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(
        mix(hash31(i + vec3(0.0, 0.0, 0.0)), hash31(i + vec3(1.0, 0.0, 0.0)), f.x),
        mix(hash31(i + vec3(0.0, 1.0, 0.0)), hash31(i + vec3(1.0, 1.0, 0.0)), f.x),
        f.y
      ),
      mix(
        mix(hash31(i + vec3(0.0, 0.0, 1.0)), hash31(i + vec3(1.0, 0.0, 1.0)), f.x),
        mix(hash31(i + vec3(0.0, 1.0, 1.0)), hash31(i + vec3(1.0, 1.0, 1.0)), f.x),
        f.y
      ),
      f.z
    );
  }

  float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.52;
    for (int i = 0; i < 4; i++) {
      v += a * noise3(p);
      p = p * 2.05 + vec3(1.7, -1.2, 0.9);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float t = uTime * (0.25 + 0.75 * uMotion);

    // Custom uploaded dynamic image backdrop (aspect-preserving cover + parallax + Ken Burns drift)
    if (uMode > 3.5) {
      vec2 uv = gl_FragCoord.xy / max(uResolution, vec2(1.0));
      float screenAspect = uResolution.x / max(uResolution.y, 1.0);
      vec2 centered = uv - 0.5;
      if (screenAspect > uImageAspect) {
        centered.y *= uImageAspect / screenAspect;
      } else {
        centered.x *= screenAspect / uImageAspect;
      }
      // Subtle breathing scale + parallax sway when dynamic motion is enabled
      float zoom = 0.92 - 0.03 * sin(t * 0.25) * uMotion;
      vec2 drift = vec2(sin(t * 0.19) * 0.022, cos(t * 0.15) * 0.016) * uMotion;
      vec2 sampleUv = centered * zoom + 0.5 + drift + uParallax * 0.035;
      sampleUv = clamp(sampleUv, vec2(0.002), vec2(0.998));

      vec3 imgCol = texture2D(uCustomTex, sampleUv).rgb;
      // Subtle luxury vignette so chessboard center reads clearly
      float vig = 1.0 - smoothstep(0.32, 0.95, length(uv - 0.5)) * 0.34;
      vec3 finalCol = imgCol * uBrightness * vig;
      gl_FragColor = vec4(finalCol, 1.0);
      return;
    }

    float elev = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
    vec3 col = vec3(0.04, 0.05, 0.08);

    if (uMode < 0.5) {
      // 0: Cosmic Nebula (deep obsidian navy, royal amethyst & champagne gold dust)
      vec3 baseLow = vec3(0.035, 0.045, 0.095);
      vec3 baseHigh = vec3(0.02, 0.025, 0.06);
      col = mix(baseLow, baseHigh, elev);

      vec3 q = dir * 2.4 + vec3(t * 0.06, -t * 0.035, t * 0.045);
      float n1 = fbm(q);
      float n2 = fbm(q * 1.85 + vec3(n1 * 1.4, t * 0.05, -n1));
      float band = exp(-pow((dir.y - 0.12 + sin(dir.x * 2.2 + t * 0.18) * 0.18) * 2.6, 2.0));

      vec3 violet = vec3(0.36, 0.16, 0.58);
      vec3 sapphire = vec3(0.11, 0.28, 0.56);
      vec3 goldDust = vec3(0.86, 0.64, 0.32);

      col += sapphire * smoothstep(0.35, 0.85, n1) * 0.42;
      col += violet * smoothstep(0.42, 0.88, n2) * (0.42 + band * 0.5);
      col += goldDust * smoothstep(0.62, 0.93, n1 * n2 * 1.55) * (0.35 + band * 0.6);
    } else if (uMode < 1.5) {
      // 1: Aurora Borealis (emerald, aqua & indigo curtains visible across both classic and low-angle views)
      col = mix(vec3(0.025, 0.065, 0.11), vec3(0.015, 0.035, 0.075), elev);
      float az = atan(dir.x, dir.z);
      float bandCoord = dir.y + 0.32;
      float wave1 = sin(az * 3.0 + t * 0.42 + fbm(dir * 3.2 + vec3(0.0, t * 0.12, 0.0)) * 3.4);
      float wave2 = sin(az * 5.0 - t * 0.31 + dir.x * 2.8 + dir.z * 1.4);
      float curtain = smoothstep(-0.35, 0.82, wave1) * 0.65 + smoothstep(-0.15, 0.9, wave2) * 0.35;
      float heightMask = smoothstep(-0.55, 0.02, bandCoord) * smoothstep(0.85, 0.08, bandCoord);
      float shimmer = fbm(vec3(az * 2.4, dir.y * 4.2 - t * 0.3, t * 0.14));

      vec3 emerald = vec3(0.06, 0.84, 0.62);
      vec3 aqua = vec3(0.14, 0.72, 0.94);
      vec3 indigo = vec3(0.42, 0.26, 0.86);

      vec3 auroraCol = mix(emerald, aqua, smoothstep(-0.35, 0.15, bandCoord));
      auroraCol = mix(auroraCol, indigo, smoothstep(0.05, 0.55, bandCoord));
      col += auroraCol * curtain * (0.28 + heightMask * 0.82) * (0.45 + shimmer * 0.78);
    } else if (uMode < 2.5) {
      // 2: Golden Dusk (royal warm obsidian-amber-copper twilight glow spanning the board horizon)
      vec3 zenith = vec3(0.065, 0.05, 0.11);
      vec3 midSky = vec3(0.28, 0.13, 0.16);
      vec3 horizon = vec3(0.84, 0.48, 0.2);

      float hBand = exp(-pow((dir.y + 0.26) * 2.6, 2.0));
      col = mix(midSky, zenith, smoothstep(-0.45, 0.38, dir.y));
      col += horizon * hBand * 0.72;

      float clouds = fbm(vec3(dir.x * 2.8 + t * 0.08, dir.y * 3.8, dir.z * 2.8 - t * 0.05));
      vec3 goldRim = vec3(0.98, 0.78, 0.44);
      col += goldRim * smoothstep(0.44, 0.84, clouds) * (0.25 + hBand * 0.58);
    } else {
      // 3: Cyber Starlight Sea (midnight indigo, luminous cyan celestial arcs & violet nebula drift)
      col = mix(vec3(0.035, 0.05, 0.13), vec3(0.015, 0.025, 0.075), elev);
      float n = fbm(dir * 2.8 + vec3(t * 0.09, t * 0.04, -t * 0.07));
      float latLines = smoothstep(0.955, 0.995, abs(sin(dir.y * 26.0 - t * 0.55)));
      float lonLines = smoothstep(0.968, 0.997, abs(sin(atan(dir.x, dir.z) * 16.0 + t * 0.15)));
      float horizonGlow = exp(-pow((dir.y + 0.28) * 3.2, 2.0));

      vec3 cyan = vec3(0.08, 0.8, 0.96);
      vec3 magenta = vec3(0.66, 0.26, 0.92);
      col += mix(cyan, magenta, n) * (0.16 + horizonGlow * 0.62);
      col += cyan * (latLines * 0.24 + lonLines * 0.15) * (0.4 + horizonGlow * 0.85);
      col += magenta * smoothstep(0.45, 0.86, n) * 0.34;
    }

    gl_FragColor = vec4(col * uBrightness, 1.0);
  }
`;

const STAR_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  attribute float aSpeed;
  attribute float aColorIdx;

  uniform float uTime;
  uniform float uSpeedMul;
  uniform float uPixelRatio;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform vec3 uColorC;

  varying vec3 vColor;
  varying float vTwinkle;

  void main() {
    float t = uTime * uSpeedMul;
    // Gentle orbital drift around the chessboard + slow vertical float
    float angle = t * 0.045 * aSpeed;
    float cs = cos(angle);
    float sn = sin(angle);

    vec3 pos = position;
    pos.x = position.x * cs - position.z * sn;
    pos.z = position.x * sn + position.z * cs;
    pos.y += sin(t * 0.65 * aSpeed + aPhase) * 0.42;

    if (aColorIdx < 0.5) {
      vColor = uColorA;
    } else if (aColorIdx < 1.5) {
      vColor = uColorB;
    } else {
      vColor = uColorC;
    }

    vTwinkle = 0.42 + 0.58 * (0.5 + 0.5 * sin(t * (1.8 + aSpeed * 1.4) + aPhase * 3.7));

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float dist = max(1.0, -mvPosition.z);
    gl_PointSize = clamp(aSize * uPixelRatio * (185.0 / dist) * (0.78 + 0.38 * vTwinkle), 2.5, 38.0);
  }
`;

const STAR_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vTwinkle;

  void main() {
    vec2 p = gl_PointCoord - 0.5;
    float r = length(p);
    if (r > 0.5) discard;

    // Luminous core + soft radial halo + crisp 4-point star flare
    float core = exp(-r * r * 42.0);
    float halo = exp(-r * r * 9.5) * 0.52;
    float flareX = exp(-abs(p.y) * 26.0) * exp(-abs(p.x) * 6.5);
    float flareY = exp(-abs(p.x) * 26.0) * exp(-abs(p.y) * 6.5);
    float flare = (flareX + flareY) * 0.48 * smoothstep(0.5, 0.0, r);

    float intensity = clamp(core + halo + flare, 0.0, 1.35);
    vec3 finalCol = mix(vColor, vec3(1.0), core * 0.65);
    float alpha = intensity * vTwinkle * 0.92;

    gl_FragColor = vec4(finalCol, alpha);
  }
`;

export class DynamicBackdrop {
  public readonly group = new THREE.Group();

  private skyMesh: THREE.Mesh;
  private skyMat: THREE.ShaderMaterial;
  private fallbackTex: THREE.DataTexture;
  private customTex: THREE.Texture | null = null;
  private loadedCustomUrl: string | null = null;

  private starGeo: THREE.BufferGeometry;
  private starMat: THREE.ShaderMaterial;
  private starPoints: THREE.Points;

  private bgConfig: BackgroundConfig;
  private starConfig: StarlightConfig;
  private quality: QualityLevel;
  private elapsed = 4.2;
  private reducedMotion = false;

  constructor(
    initialBg: BackgroundConfig,
    initialStar: StarlightConfig,
    quality: QualityLevel,
    pixelRatio: number,
    onTextureReady?: () => void,
  ) {
    this.bgConfig = initialBg;
    this.starConfig = initialStar;
    this.quality = quality;

    // 1x1 fallback texture so sampler2D is always bound cleanly
    this.fallbackTex = new THREE.DataTexture(new Uint8Array([14, 18, 30, 255]), 1, 1);
    this.fallbackTex.colorSpace = THREE.SRGBColorSpace;
    this.fallbackTex.needsUpdate = true;

    // 1. Dynamic 3D Sky Dome
    const skyGeo = new THREE.SphereGeometry(62, 36, 24);
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: this.elapsed },
        uMode: { value: presetToModeIndex(initialBg.preset) },
        uBrightness: { value: initialBg.brightness },
        uMotion: { value: initialBg.dynamicMotion ? 1.0 : 0.0 },
        uResolution: { value: new THREE.Vector2(1280, 720) },
        uParallax: { value: new THREE.Vector2(0, 0) },
        uImageAspect: { value: 16 / 9 },
        uCustomTex: { value: this.fallbackTex },
      },
      vertexShader: SKY_VERTEX_SHADER,
      fragmentShader: SKY_FRAGMENT_SHADER,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    this.skyMesh = new THREE.Mesh(skyGeo, this.skyMat);
    this.skyMesh.frustumCulled = false;
    this.skyMesh.renderOrder = -10;
    this.group.add(this.skyMesh);

    // 2. GPU Starlight Particle Field (single Points draw call)
    this.starGeo = this.buildStarGeometry();
    const palette = this.getPaletteColors(initialStar.colorTheme);
    this.starMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: this.elapsed },
        uSpeedMul: { value: resolveStarlightSpeed(initialStar.speed) },
        uPixelRatio: { value: pixelRatio },
        uColorA: { value: new THREE.Color(palette[0]) },
        uColorB: { value: new THREE.Color(palette[1]) },
        uColorC: { value: new THREE.Color(palette[2]) },
      },
      vertexShader: STAR_VERTEX_SHADER,
      fragmentShader: STAR_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    });

    this.starPoints = new THREE.Points(this.starGeo, this.starMat);
    this.starPoints.frustumCulled = false;
    this.starPoints.renderOrder = 1;
    this.group.add(this.starPoints);

    this.applyBackgroundConfig(initialBg, onTextureReady);
    this.applyStarlightConfig(initialStar, quality, pixelRatio);
  }

  private buildStarGeometry(): THREE.BufferGeometry {
    const rand = seededRandom(20261203);
    const positions = new Float32Array(MAX_STARS * 3);
    const sizes = new Float32Array(MAX_STARS);
    const phases = new Float32Array(MAX_STARS);
    const speeds = new Float32Array(MAX_STARS);
    const colorIdxs = new Float32Array(MAX_STARS);

    for (let i = 0; i < MAX_STARS; i++) {
      // Distribute stars in a wide celestial shell around & above the board (outside radius 5.8)
      const angle = rand() * Math.PI * 2;
      const radius = 5.9 + Math.pow(rand(), 0.72) * 20.5;
      const y = -2.2 + rand() * 14.5;

      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = Math.sin(angle) * radius;

      // Mix of fine stardust and radiant star flares
      const isHero = rand() > 0.82;
      sizes[i] = isHero ? 1.55 + rand() * 1.15 : 0.65 + rand() * 0.75;
      phases[i] = rand() * Math.PI * 2;
      speeds[i] = 0.55 + rand() * 1.15;
      colorIdxs[i] = Math.floor(rand() * 3);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
    geo.setAttribute('aColorIdx', new THREE.BufferAttribute(colorIdxs, 1));
    return geo;
  }

  private getPaletteColors(theme: StarlightConfig['colorTheme']): [number, number, number] {
    const found = STARLIGHT_COLOR_THEMES.find((t) => t.id === theme);
    return found ? found.colors : STARLIGHT_COLOR_THEMES[0].colors;
  }

  public applyBackgroundConfig(config: BackgroundConfig, onTextureReady?: () => void) {
    this.bgConfig = config;
    const isStudio = config.preset === 'theme_studio';
    this.skyMesh.visible = !isStudio;
    this.skyMat.uniforms.uBrightness.value = config.brightness;
    this.skyMat.uniforms.uMotion.value = config.dynamicMotion && !this.reducedMotion ? 1.0 : 0.0;
    if ((config.preset !== 'custom_image' || !config.customImageUrl) && this.loadedCustomUrl) {
      this.loadedCustomUrl = null;
      this.customTex?.dispose();
      this.customTex = null;
      this.skyMat.uniforms.uCustomTex.value = this.fallbackTex;
    }

    if (config.preset === 'custom_image' && config.customImageUrl) {
      this.skyMat.uniforms.uMode.value = 4;
      if (this.loadedCustomUrl !== config.customImageUrl) {
        this.loadCustomImage(config.customImageUrl, onTextureReady);
      }
    } else {
      const modeIdx = presetToModeIndex(config.preset);
      this.skyMat.uniforms.uMode.value = modeIdx >= 0 ? modeIdx : 0;
    }
  }

  private loadCustomImage(dataUrl: string, onReady?: () => void) {
    this.loadedCustomUrl = dataUrl;
    const img = new Image();
    img.onload = () => {
      // Guard against stale async load
      if (this.loadedCustomUrl !== dataUrl) return;
      const tex = new THREE.Texture(img);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      tex.needsUpdate = true;

      this.customTex?.dispose();
      this.customTex = tex;
      this.skyMat.uniforms.uCustomTex.value = tex;
      this.skyMat.uniforms.uImageAspect.value = Math.max(0.25, img.width / Math.max(1, img.height));
      onReady?.();
    };
    img.src = dataUrl;
  }

  public applyStarlightConfig(config: StarlightConfig, quality: QualityLevel, pixelRatio: number) {
    this.starConfig = config;
    this.quality = quality;
    this.starPoints.visible = config.enabled;

    const count = resolveStarlightCount(config.density, quality);
    this.starGeo.setDrawRange(0, Math.min(MAX_STARS, count));

    this.starMat.uniforms.uSpeedMul.value = resolveStarlightSpeed(config.speed);
    this.starMat.uniforms.uPixelRatio.value = pixelRatio;

    const palette = this.getPaletteColors(config.colorTheme);
    (this.starMat.uniforms.uColorA.value as THREE.Color).setHex(palette[0]);
    (this.starMat.uniforms.uColorB.value as THREE.Color).setHex(palette[1]);
    (this.starMat.uniforms.uColorC.value as THREE.Color).setHex(palette[2]);
  }

  public updateQualityAndPixelRatio(quality: QualityLevel, pixelRatio: number) {
    this.applyStarlightConfig(this.starConfig, quality, pixelRatio);
  }

  public setDrawingBufferSize(width: number, height: number) {
    (this.skyMat.uniforms.uResolution.value as THREE.Vector2).set(
      Math.max(1, width),
      Math.max(1, height),
    );
  }

  public isAnimating(): boolean {
    const bgAnim = this.bgConfig.preset !== 'theme_studio' && this.bgConfig.dynamicMotion;
    const starAnim = this.starConfig.enabled;
    return !this.reducedMotion && (bgAnim || starAnim);
  }

  public setReducedMotion(reduced: boolean) {
    this.reducedMotion = reduced;
    this.skyMat.uniforms.uMotion.value = this.bgConfig.dynamicMotion && !reduced ? 1.0 : 0.0;
  }

  public update(dt: number, cameraPos: THREE.Vector3) {
    if (!this.reducedMotion) this.elapsed += dt;
    this.skyMat.uniforms.uTime.value = this.elapsed;
    this.starMat.uniforms.uTime.value = this.elapsed;

    // Gentle parallax offset from camera angle for custom dynamic background image
    const az = Math.atan2(cameraPos.x, cameraPos.z);
    const px = Math.sin(az) * 0.65;
    const py = THREE.MathUtils.clamp((cameraPos.y - 7.5) / 10.0, -0.5, 0.5);
    (this.skyMat.uniforms.uParallax.value as THREE.Vector2).set(px, py);
  }

  public dispose() {
    this.loadedCustomUrl = null;
    this.skyMesh.geometry.dispose();
    this.skyMat.dispose();
    this.fallbackTex.dispose();
    this.customTex?.dispose();
    this.starGeo.dispose();
    this.starMat.dispose();
  }
}
