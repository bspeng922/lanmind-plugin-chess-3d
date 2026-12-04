import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js';
import type { CameraPresetId, HintArrow, QualityLevel, ThemeId } from '../chess/types';
import {
  createContactShadowTexture,
  createCoordinateTexture,
  createSquareTextures,
  THEME_MAP,
  type ChessThemeConfig,
} from './themes';
import {
  buildPieceGroup,
  createSharedPieceGeometries,
  disposeSharedPieceGeometries,
  type PieceMaterialSet,
  type SharedPieceGeometries,
} from './pieceGeometry';
import { DynamicBackdrop } from './DynamicBackdrop';
import {
  resolveBackdropFogDensity,
  type BackgroundConfig,
  type StarlightConfig,
} from './environmentConfig';

export interface MoveAnimationSpec {
  from: Square;
  to: Square;
  piece: PieceSymbol;
  color: Color;
  isCapture?: boolean;
  capturedPiece?: PieceSymbol;
  capturedColor?: Color;
  isCastle?: boolean;
  isPromotion?: boolean;
  isCheck?: boolean;
  checkKingSquare?: Square | null;
}

export interface SceneBoardState {
  fen: string;
  selectedSquare: Square | null;
  legalTargets: Array<{ square: Square; isCapture: boolean }>;
  lastMove: { from: Square; to: Square } | null;
  checkSquare: Square | null;
  hintArrow: HintArrow | null;
  lastAnimation?: MoveAnimationSpec | null;
}

interface ActivePieceAnim {
  group: THREE.Group;
  startPos: THREE.Vector3;
  endPos: THREE.Vector3;
  elapsed: number;
  duration: number;
  jumpHeight: number;
  isKnight: boolean;
}

interface ActiveCaptureBurst {
  ring: THREE.Mesh;
  elapsed: number;
  duration: number;
  startScale: number;
  endScale: number;
  maxOpacity: number;
}

interface ActiveLightPillar {
  mesh: THREE.Mesh;
  elapsed: number;
  duration: number;
}

interface ActiveKoPiece {
  group: THREE.Group;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  elapsed: number;
  duration: number;
}

interface ActiveKingTopple {
  group: THREE.Group;
  elapsed: number;
  duration: number;
}

interface ParticleSlot {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  scale: number;
  rotSpeed: number;
  gravity: number;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
const MAX_PARTICLES = 44;

// Reusable scratch math objects (zero GC in render loop)
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _sizeVec2 = new THREE.Vector2();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scaleVec = new THREE.Vector3();
const _sphericalCur = new THREE.Spherical();
const _sphericalTgt = new THREE.Spherical();

export function squareToWorld(square: Square, out = new THREE.Vector3()): THREE.Vector3 {
  const file = square.charCodeAt(0) - 97; // 0..7
  const rank = Number(square[1]) - 1; // 0..7
  return out.set(file - 3.5, 0, 3.5 - rank);
}

export function worldToSquare(x: number, z: number): Square | null {
  const file = Math.floor(x + 4);
  const rank = Math.floor(4 - z);
  if (file < 0 || file > 7 || rank < 0 || rank > 7) return null;
  return `${FILES[file]}${rank + 1}` as Square;
}

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class ChessSceneController {
  private container: HTMLElement;
  private onSquareClick: (square: Square) => void;
  private onContextLost?: () => void;

  public readonly isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private resizeObserver: ResizeObserver;

  private theme: ChessThemeConfig;
  private quality: QualityLevel = 'balanced';
  private isTitleMode = true;
  private showCoords = true;
  private activeCameraPreset: CameraPresetId = 'classic';
  private boardFlipped = false;

  // Lighting
  private keyLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private rimLight!: THREE.DirectionalLight;
  private envTexture: THREE.Texture | null = null;

  // Board geometry & materials
  private boardGroup = new THREE.Group();
  private lightSquaresMesh!: THREE.InstancedMesh;
  private darkSquaresMesh!: THREE.InstancedMesh;
  private lightSquareMat!: THREE.MeshStandardMaterial;
  private darkSquareMat!: THREE.MeshStandardMaterial;
  private frameMat!: THREE.MeshStandardMaterial;
  private trimMat!: THREE.MeshStandardMaterial;
  private pedestalMat!: THREE.MeshStandardMaterial;
  private floorMat!: THREE.MeshStandardMaterial;
  private floorMesh!: THREE.Mesh;
  private dynamicBackdrop!: DynamicBackdrop;
  private backgroundConfig: BackgroundConfig;
  private starlightConfig: StarlightConfig;
  private reducedMotion = false;
  private coordGroup = new THREE.Group();
  private activeTextures: THREE.Texture[] = [];
  private contactShadowTex: THREE.CanvasTexture;

  // Pieces
  private pieceGeos: SharedPieceGeometries;
  private whiteMats!: PieceMaterialSet;
  private blackMats!: PieceMaterialSet;
  private piecesGroup = new THREE.Group();
  private pieceBySquare = new Map<Square, THREE.Group>();
  private currentFen = '';

  // Highlights & indicators
  private selectionRing!: THREE.Mesh;
  private lastMoveFromMesh!: THREE.Mesh;
  private lastMoveToMesh!: THREE.Mesh;
  private checkRing!: THREE.Mesh;
  private hoverTile!: THREE.Mesh;
  private legalDotsMesh!: THREE.InstancedMesh;
  private legalCaptureRingsMesh!: THREE.InstancedMesh;
  private hintGroup = new THREE.Group();
  private boardHitPlane!: THREE.Mesh;

  // Pooled particles & action-specific VFX (zero GC)
  private particleMesh!: THREE.InstancedMesh;
  private particleMat!: THREE.MeshStandardMaterial;
  private particles: ParticleSlot[] = [];
  private activeBursts: ActiveCaptureBurst[] = [];
  private activePillars: ActiveLightPillar[] = [];
  private activeKoPieces: ActiveKoPiece[] = [];
  private activeKingTopple: ActiveKingTopple | null = null;
  private settlementCelebrationTimer = 0;
  private settlementSpawnAccum = 0;
  private burstGeo: THREE.RingGeometry;
  private burstMat: THREE.MeshBasicMaterial;
  private pillarGeo: THREE.CylinderGeometry;

  // Animations & camera damping
  private activePieceAnims: ActivePieceAnim[] = [];
  private selectedSquare: Square | null = null;
  private cameraTransition: {
    active: boolean;
    targetPos: THREE.Vector3;
    targetLook: THREE.Vector3;
    useArc: boolean;
  } = {
    active: false,
    targetPos: new THREE.Vector3(),
    targetLook: new THREE.Vector3(),
    useArc: false,
  };
  private cameraTrauma = 0;

  // Pointer / Raycasting
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();
  private pointerDownPos = { x: 0, y: 0 };
  private lastHoverRaycast = 0;

  // On-demand render scheduler
  private frameId = 0;
  private renderBusy = false;
  private renderDirty = false;
  private pendingResize = false;
  private lastFrameTime = 0;
  private disposed = false;
  private titleAngle = 0.52;

  constructor(
    container: HTMLElement,
    initialTheme: ThemeId,
    initialQuality: QualityLevel,
    initialBackground: BackgroundConfig,
    initialStarlight: StarlightConfig,
    isTitleMode: boolean,
    onSquareClick: (square: Square) => void,
    onContextLost?: () => void,
  ) {
    this.container = container;
    this.onSquareClick = onSquareClick;
    this.onContextLost = onContextLost;
    this.isSoftwareGl = detectSoftwareGl();
    this.theme = THEME_MAP[initialTheme];
    this.quality = initialQuality;
    this.backgroundConfig = initialBackground;
    this.starlightConfig = initialStarlight;
    this.isTitleMode = isTitleMode;

    // 1. Renderer setup with Software-WebGL guard & preserveDrawingBuffer for on-demand idle stability
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && initialQuality !== 'low',
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.applyRendererQuality(initialQuality);

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // 2. Scene & Studio RoomEnvironment
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(this.theme.bgColor);
    this.scene.fog = new THREE.FogExp2(this.theme.fogColor, 0.024);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTexture;
    pmrem.dispose();

    // 3. Camera & OrbitControls (adaptive FOV on narrow portrait viewports keeps all 8 files framed)
    const initialAspect = width / height;
    const initialFov =
      initialAspect < 1.1
        ? THREE.MathUtils.clamp(40 / Math.pow(initialAspect / 1.1, 0.72), 40, 68)
        : 40;
    this.camera = new THREE.PerspectiveCamera(initialFov, initialAspect, 0.1, 120);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.075;
    this.controls.enablePan = false;
    this.controls.minDistance = 5.4;
    this.controls.maxDistance = 19.5;
    this.controls.minPolarAngle = 0.12;
    this.controls.maxPolarAngle = Math.PI * 0.455;
    this.controls.addEventListener('change', () => this.requestRender());
    this.controls.addEventListener('start', () => {
      // Cancel scripted flight so manual user orbit never fights the camera
      this.cameraTransition.active = false;
    });

    // 4. Shared textures & geometries
    this.contactShadowTex = createContactShadowTexture();
    this.pieceGeos = createSharedPieceGeometries(22);
    this.burstGeo = new THREE.RingGeometry(0.18, 0.48, 28);
    this.burstGeo.rotateX(-Math.PI / 2);
    this.burstMat = new THREE.MeshBasicMaterial({
      color: this.theme.accentHighlightColor,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.pillarGeo = new THREE.CylinderGeometry(0.22, 0.48, 3.6, 20, 1, true);

    // 5. Build Lighting, Board, Materials, Overlays, Particles, Dynamic Backdrop & Starlight
    this.setupLighting();
    this.initPieceMaterials();
    this.buildBoardArchitecture();
    this.buildOverlaysAndParticles();

    this.dynamicBackdrop = new DynamicBackdrop(
      this.backgroundConfig,
      this.starlightConfig,
      this.quality,
      this.renderer.getPixelRatio(),
      () => this.requestRender(),
    );
    this.renderer.getDrawingBufferSize(_sizeVec2);
    this.dynamicBackdrop.setDrawingBufferSize(_sizeVec2.x, _sizeVec2.y);
    this.scene.add(this.dynamicBackdrop.group);
    this.syncBackdropEnvironmentState();

    this.scene.add(this.piecesGroup);
    this.scene.add(this.hintGroup);

    // 6. Set initial camera framing (board clearly framed above bottom dock, or right 65% on Title screen)
    if (this.isTitleMode) {
      this.camera.position.set(5.4, 6.0, 9.6);
      this.controls.target.set(-2.2, 0.2, 0.2);
    } else {
      this.camera.position.set(0, 8.9, 10.7);
      this.controls.target.set(0, -0.35, 0.45);
    }
    this.controls.update();

    // 7. Pre-compile shaders on hardware GPUs
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // 8. Listeners & ResizeObserver
    this.bindEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    this.lastFrameTime = performance.now();
    this.requestRender();
  }

  private applyRendererQuality(quality: QualityLevel) {
    this.quality = quality;
    const dpr = window.devicePixelRatio || 1;
    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
    } else if (quality === 'low') {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
    } else if (quality === 'balanced') {
      this.renderer.setPixelRatio(Math.min(dpr, 1.5));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    } else {
      this.renderer.setPixelRatio(Math.min(dpr, 2));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }

    if (this.keyLight) {
      this.keyLight.castShadow = this.renderer.shadowMap.enabled;
      const mapSize = quality === 'ultra' ? 2048 : 1024;
      if (this.keyLight.shadow.mapSize.width !== mapSize) {
        this.keyLight.shadow.mapSize.set(mapSize, mapSize);
        this.keyLight.shadow.map?.dispose();
        this.keyLight.shadow.map = null;
      }
    }
  }

  private setupLighting() {
    this.hemiLight = new THREE.HemisphereLight(this.theme.fillLightColor, 0x090b10, 0.6);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(this.theme.keyLightColor, this.theme.keyLightIntensity);
    this.keyLight.position.set(6.5, 13.0, 7.5);
    this.keyLight.castShadow = this.renderer.shadowMap.enabled;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 30;
    const d = 6.2;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.025;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(this.theme.rimLightColor, 1.05);
    this.rimLight.position.set(-7.5, 6.2, -8.0);
    this.scene.add(this.rimLight);
  }

  private createPieceMaterial(spec: ChessThemeConfig['whitePiece']): THREE.MeshPhysicalMaterial {
    return new THREE.MeshPhysicalMaterial({
      color: spec.color,
      roughness: spec.roughness,
      metalness: spec.metalness,
      clearcoat: spec.clearcoat,
      clearcoatRoughness: spec.clearcoatRoughness,
      emissive: spec.emissive,
      emissiveIntensity: spec.emissiveIntensity,
      transparent: Boolean(spec.transparent),
      opacity: spec.opacity ?? 1,
    });
  }

  private initPieceMaterials() {
    const feltMat = new THREE.MeshStandardMaterial({
      color: this.theme.feltColor,
      roughness: 0.92,
      metalness: 0.0,
    });
    const shadowMat = new THREE.MeshBasicMaterial({
      map: this.contactShadowTex,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });

    this.whiteMats = {
      body: this.createPieceMaterial(this.theme.whitePiece),
      accent: this.createPieceMaterial(this.theme.whiteAccent),
      felt: feltMat,
      shadowMat,
    };
    this.blackMats = {
      body: this.createPieceMaterial(this.theme.blackPiece),
      accent: this.createPieceMaterial(this.theme.blackAccent),
      felt: feltMat,
      shadowMat,
    };
  }

  private buildBoardArchitecture() {
    this.scene.add(this.boardGroup);
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    // Salon floor plane blending into horizon fog
    const floorGeo = new THREE.CircleGeometry(46, 48);
    floorGeo.rotateX(-Math.PI / 2);
    this.floorMat = new THREE.MeshStandardMaterial({
      color: this.theme.pedestalColor,
      roughness: 0.72,
      metalness: 0.14,
    });
    this.floorMesh = new THREE.Mesh(floorGeo, this.floorMat);
    this.floorMesh.position.y = -0.66;
    this.floorMesh.receiveShadow = true;
    this.boardGroup.add(this.floorMesh);

    // Architectural stepped plinth under chessboard
    this.pedestalMat = new THREE.MeshStandardMaterial({
      color: this.theme.pedestalColor,
      roughness: 0.48,
      metalness: 0.3,
    });
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(9.65, 0.24, 9.65), this.pedestalMat);
    plinth.position.y = -0.52;
    plinth.receiveShadow = true;
    this.boardGroup.add(plinth);

    // Outer beveled wooden / obsidian cabinet frame
    this.frameMat = new THREE.MeshStandardMaterial({
      color: this.theme.frameColor,
      roughness: this.theme.frameRoughness,
      metalness: this.theme.frameMetalness,
    });
    const frame = new THREE.Mesh(new THREE.BoxGeometry(9.18, 0.36, 9.18), this.frameMat);
    frame.position.y = -0.22;
    frame.receiveShadow = true;
    frame.castShadow = true;
    this.boardGroup.add(frame);

    // Metallic inlay trim border framing the 8x8 playing field
    this.trimMat = new THREE.MeshStandardMaterial({
      color: this.theme.trimColor,
      roughness: this.theme.trimRoughness,
      metalness: this.theme.trimMetalness,
    });
    const trimBars: Array<[number, number, number, number, number, number]> = [
      [8.22, 0.05, 0.09, 0, -0.015, -4.065],
      [8.22, 0.05, 0.09, 0, -0.015, 4.065],
      [0.09, 0.05, 8.04, -4.065, -0.015, 0],
      [0.09, 0.05, 8.04, 4.065, -0.015, 0],
    ];
    for (const [w, h, d, x, y, z] of trimBars) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), this.trimMat);
      bar.position.set(x, y, z);
      this.boardGroup.add(bar);
    }

    // 4 Corner brass/metal ornaments
    const cornerGeo = new THREE.CylinderGeometry(0.11, 0.13, 0.07, 8);
    const corners = [
      [-4.36, -4.36],
      [4.36, -4.36],
      [-4.36, 4.36],
      [4.36, 4.36],
    ];
    for (const [cx, cz] of corners) {
      const stud = new THREE.Mesh(cornerGeo, this.trimMat);
      stud.position.set(cx, -0.02, cz);
      this.boardGroup.add(stud);
    }

    // 64 Squares using 2 InstancedMeshes (32 light + 32 dark = 2 draw calls)
    const squareGeo = new THREE.BoxGeometry(0.992, 0.08, 0.992);
    const lightTex = createSquareTextures(
      this.theme.lightSquareHex,
      this.theme.squarePattern,
      true,
      maxAniso,
    );
    const darkTex = createSquareTextures(
      this.theme.darkSquareHex,
      this.theme.squarePattern,
      false,
      maxAniso,
    );
    this.activeTextures.push(lightTex.map, lightTex.bumpMap, darkTex.map, darkTex.bumpMap);

    this.lightSquareMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: lightTex.map,
      bumpMap: lightTex.bumpMap,
      bumpScale: 0.012,
      roughness: this.theme.squareRoughness,
      metalness: this.theme.squareMetalness,
    });
    this.darkSquareMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: darkTex.map,
      bumpMap: darkTex.bumpMap,
      bumpScale: 0.015,
      roughness: this.theme.squareRoughness,
      metalness: this.theme.squareMetalness,
    });

    this.lightSquaresMesh = new THREE.InstancedMesh(squareGeo, this.lightSquareMat, 32);
    this.darkSquaresMesh = new THREE.InstancedMesh(squareGeo, this.darkSquareMat, 32);
    this.lightSquaresMesh.receiveShadow = true;
    this.darkSquaresMesh.receiveShadow = true;

    let li = 0;
    let di = 0;
    for (let rank = 0; rank < 8; rank++) {
      for (let file = 0; file < 8; file++) {
        const isLight = (file + rank) % 2 === 1;
        _mat4.makeTranslation(file - 3.5, -0.04, 3.5 - rank);
        if (isLight) {
          this.lightSquaresMesh.setMatrixAt(li++, _mat4);
        } else {
          this.darkSquaresMesh.setMatrixAt(di++, _mat4);
        }
      }
    }
    this.lightSquaresMesh.instanceMatrix.needsUpdate = true;
    this.darkSquaresMesh.instanceMatrix.needsUpdate = true;
    this.lightSquaresMesh.computeBoundingSphere();
    this.darkSquaresMesh.computeBoundingSphere();
    this.boardGroup.add(this.lightSquaresMesh);
    this.boardGroup.add(this.darkSquaresMesh);

    // Invisible raycast hit plane sitting cleanly at y = 0.01
    this.boardHitPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(8, 8),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    this.boardHitPlane.rotation.x = -Math.PI / 2;
    this.boardHitPlane.position.y = 0.01;
    this.boardGroup.add(this.boardHitPlane);

    // Board border coordinates (a-h, 1-8)
    this.boardGroup.add(this.coordGroup);
    this.rebuildCoordinates();
  }

  private rebuildCoordinates() {
    while (this.coordGroup.children.length > 0) {
      const child = this.coordGroup.children[0] as THREE.Mesh;
      child.geometry.dispose();
      const mat = child.material as THREE.MeshBasicMaterial;
      mat.map?.dispose();
      mat.dispose();
      this.coordGroup.remove(child);
    }

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const planeGeo = new THREE.PlaneGeometry(0.32, 0.32);

    const addLabel = (text: string, x: number, z: number, rotZ = 0) => {
      const tex = createCoordinateTexture(text, this.theme.coordColor, maxAniso);
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      });
      const mesh = new THREE.Mesh(planeGeo.clone(), mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.rotation.z = rotZ;
      mesh.position.set(x, -0.018, z);
      this.coordGroup.add(mesh);
    };

    for (let i = 0; i < 8; i++) {
      const x = i - 3.5;
      addLabel(FILES[i], x, 4.34, 0);
      addLabel(FILES[i], x, -4.34, Math.PI);
      const z = 3.5 - i;
      addLabel(String(i + 1), -4.34, z, 0);
      addLabel(String(i + 1), 4.34, z, Math.PI);
    }
    this.coordGroup.visible = this.showCoords;
  }

  private buildOverlaysAndParticles() {
    const tileOverlayGeo = new THREE.PlaneGeometry(0.96, 0.96);
    tileOverlayGeo.rotateX(-Math.PI / 2);

    const lastMoveMat = new THREE.MeshBasicMaterial({
      color: this.theme.accentHighlightColor,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    this.lastMoveFromMesh = new THREE.Mesh(tileOverlayGeo, lastMoveMat);
    this.lastMoveFromMesh.position.y = 0.015;
    this.lastMoveFromMesh.visible = false;
    this.scene.add(this.lastMoveFromMesh);

    this.lastMoveToMesh = new THREE.Mesh(tileOverlayGeo, lastMoveMat.clone());
    (this.lastMoveToMesh.material as THREE.MeshBasicMaterial).opacity = 0.34;
    this.lastMoveToMesh.position.y = 0.015;
    this.lastMoveToMesh.visible = false;
    this.scene.add(this.lastMoveToMesh);

    // Selection square ring
    const selRingGeo = new THREE.RingGeometry(0.36, 0.47, 32);
    selRingGeo.rotateX(-Math.PI / 2);
    this.selectionRing = new THREE.Mesh(
      selRingGeo,
      new THREE.MeshBasicMaterial({
        color: this.theme.accentHighlightColor,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
      }),
    );
    this.selectionRing.position.y = 0.022;
    this.selectionRing.visible = false;
    this.scene.add(this.selectionRing);

    // Check king beacon ring
    const checkGeo = new THREE.RingGeometry(0.34, 0.49, 32);
    checkGeo.rotateX(-Math.PI / 2);
    this.checkRing = new THREE.Mesh(
      checkGeo,
      new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
      }),
    );
    this.checkRing.position.y = 0.024;
    this.checkRing.visible = false;
    this.scene.add(this.checkRing);

    // Hover subtle tile highlight
    this.hoverTile = new THREE.Mesh(
      tileOverlayGeo,
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.11,
        depthWrite: false,
      }),
    );
    this.hoverTile.position.y = 0.014;
    this.hoverTile.visible = false;
    this.scene.add(this.hoverTile);

    // Instanced legal move dots (up to 32 quiet targets)
    const dotGeo = new THREE.CylinderGeometry(0.14, 0.16, 0.04, 18);
    const dotMat = new THREE.MeshStandardMaterial({
      color: this.theme.accentHighlightColor,
      emissive: this.theme.accentHighlightColor,
      emissiveIntensity: 0.55,
      roughness: 0.25,
      metalness: 0.3,
      transparent: true,
      opacity: 0.82,
    });
    this.legalDotsMesh = new THREE.InstancedMesh(dotGeo, dotMat, 40);
    this.legalDotsMesh.count = 0;
    this.legalDotsMesh.frustumCulled = false;
    this.scene.add(this.legalDotsMesh);

    // Instanced capture target rings (up to 16 capture targets)
    const capGeo = new THREE.TorusGeometry(0.41, 0.045, 8, 28);
    capGeo.rotateX(Math.PI / 2);
    const capMat = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xe11d48,
      emissiveIntensity: 0.6,
      roughness: 0.3,
      metalness: 0.4,
      transparent: true,
      opacity: 0.9,
    });
    this.legalCaptureRingsMesh = new THREE.InstancedMesh(capGeo, capMat, 16);
    this.legalCaptureRingsMesh.count = 0;
    this.legalCaptureRingsMesh.frustumCulled = false;
    this.scene.add(this.legalCaptureRingsMesh);

    // Pooled capture particles (InstancedMesh, zero GC)
    const shardGeo = new THREE.OctahedronGeometry(0.065, 0);
    this.particleMat = new THREE.MeshStandardMaterial({
      color: this.theme.accentHighlightColor,
      emissive: this.theme.accentHighlightColor,
      emissiveIntensity: 0.7,
      roughness: 0.2,
      metalness: 0.85,
    });
    this.particleMesh = new THREE.InstancedMesh(shardGeo, this.particleMat, MAX_PARTICLES);
    this.particleMesh.count = 0;
    this.particleMesh.frustumCulled = false;
    this.scene.add(this.particleMesh);

    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.65,
        scale: 1,
        rotSpeed: 4,
        gravity: 9.8,
      });
    }
  }

  private bindEvents() {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('pointermove', this.handlePointerMove);
    dom.addEventListener('webglcontextlost', this.handleContextLost);
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.onContextLost?.();
  };

  private updatePointerNdc(e: PointerEvent) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private pickSquareFromEvent(e: PointerEvent): Square | null {
    this.updatePointerNdc(e);
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    // First check pieces so tall crowns like King/Queen are effortless to click
    const pieceHits = this.raycaster.intersectObjects(this.piecesGroup.children, true);
    if (pieceHits.length > 0) {
      let node: THREE.Object3D | null = pieceHits[0].object;
      while (node && node.parent !== this.piecesGroup) {
        node = node.parent;
      }
      if (node && node.userData.square) {
        return node.userData.square as Square;
      }
    }

    // Fallback to flat board hit plane
    const boardHits = this.raycaster.intersectObject(this.boardHitPlane, false);
    if (boardHits.length > 0) {
      const pt = boardHits[0].point;
      return worldToSquare(pt.x, pt.z);
    }
    return null;
  }

  private handlePointerDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
  };

  private handlePointerUp = (e: PointerEvent) => {
    if (e.button !== 0 || this.isTitleMode) return;
    const dx = e.clientX - this.pointerDownPos.x;
    const dy = e.clientY - this.pointerDownPos.y;
    if (dx * dx + dy * dy > 36) return; // Dragged camera, not a click

    const sq = this.pickSquareFromEvent(e);
    if (sq) {
      this.onSquareClick(sq);
    }
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (this.isTitleMode) return;
    const now = performance.now();
    if (now - this.lastHoverRaycast < 48) return; // Throttled hover raycast
    this.lastHoverRaycast = now;

    const sq = this.pickSquareFromEvent(e);
    if (sq) {
      squareToWorld(sq, _vec3A);
      this.hoverTile.position.set(_vec3A.x, 0.014, _vec3A.z);
      if (!this.hoverTile.visible) {
        this.hoverTile.visible = true;
      }
      this.renderer.domElement.style.cursor = 'pointer';
      this.requestRender();
    } else if (this.hoverTile.visible) {
      this.hoverTile.visible = false;
      this.renderer.domElement.style.cursor = 'grab';
      this.requestRender();
    }
  };

  public syncBoardState(state: SceneBoardState) {
    this.selectedSquare = state.selectedSquare;

    // 1. Rebuild or animate pieces when FEN changes
    if (state.fen !== this.currentFen) {
      const prevFen = this.currentFen;
      this.currentFen = state.fen;
      this.rebuildPiecesFromFen(state.fen, prevFen ? state.lastAnimation : null);
    }

    // 2. Selection ring
    if (state.selectedSquare) {
      squareToWorld(state.selectedSquare, _vec3A);
      this.selectionRing.position.set(_vec3A.x, 0.022, _vec3A.z);
      this.selectionRing.visible = true;
    } else {
      this.selectionRing.visible = false;
    }

    // 3. Last move highlights
    if (state.lastMove) {
      squareToWorld(state.lastMove.from, _vec3A);
      this.lastMoveFromMesh.position.set(_vec3A.x, 0.015, _vec3A.z);
      this.lastMoveFromMesh.visible = true;

      squareToWorld(state.lastMove.to, _vec3A);
      this.lastMoveToMesh.position.set(_vec3A.x, 0.015, _vec3A.z);
      this.lastMoveToMesh.visible = true;
    } else {
      this.lastMoveFromMesh.visible = false;
      this.lastMoveToMesh.visible = false;
    }

    // 4. King check beacon
    if (state.checkSquare) {
      squareToWorld(state.checkSquare, _vec3A);
      this.checkRing.position.set(_vec3A.x, 0.024, _vec3A.z);
      this.checkRing.visible = true;
    } else {
      this.checkRing.visible = false;
    }

    // 5. Legal move targets
    let dotCount = 0;
    let capCount = 0;
    for (const target of state.legalTargets) {
      squareToWorld(target.square, _vec3A);
      if (target.isCapture) {
        if (capCount < 16) {
          _mat4.makeTranslation(_vec3A.x, 0.055, _vec3A.z);
          this.legalCaptureRingsMesh.setMatrixAt(capCount++, _mat4);
        }
      } else if (dotCount < 40) {
        _mat4.makeTranslation(_vec3A.x, 0.035, _vec3A.z);
        this.legalDotsMesh.setMatrixAt(dotCount++, _mat4);
      }
    }
    this.legalDotsMesh.count = dotCount;
    this.legalDotsMesh.instanceMatrix.needsUpdate = true;
    this.legalCaptureRingsMesh.count = capCount;
    this.legalCaptureRingsMesh.instanceMatrix.needsUpdate = true;

    // 6. Hint arrow in 3D
    this.updateHintArrow(state.hintArrow);

    // 7. Dynamic camera subtle follow on move
    if (
      !this.isTitleMode &&
      this.activeCameraPreset === 'dynamic' &&
      state.lastAnimation
    ) {
      this.triggerDynamicFollowShot(state.lastAnimation);
    }

    this.requestRender();
  }

  private rebuildPiecesFromFen(fen: string, anim?: MoveAnimationSpec | null) {
    // Clear previous piece groups (geometries & materials are shared, so never dispose them here)
    while (this.piecesGroup.children.length > 0) {
      this.piecesGroup.remove(this.piecesGroup.children[0]);
    }
    this.pieceBySquare.clear();
    this.activePieceAnims.length = 0;

    const chess = new Chess(fen);
    const board = chess.board();
    const castShadow = this.renderer.shadowMap.enabled;

    // Determine rook squares if castling so both King and Rook animate together
    let castleRookFrom: Square | null = null;
    let castleRookTo: Square | null = null;
    if (anim?.isCastle) {
      const rank = anim.color === 'w' ? '1' : '8';
      if (anim.to[0] === 'g') {
        castleRookFrom = `h${rank}` as Square;
        castleRookTo = `f${rank}` as Square;
      } else if (anim.to[0] === 'c') {
        castleRookFrom = `a${rank}` as Square;
        castleRookTo = `d${rank}` as Square;
      }
    }

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const cell = board[r][c];
        if (!cell) continue;
        const sq = cell.square;
        const mats = cell.color === 'w' ? this.whiteMats : this.blackMats;
        const group = buildPieceGroup(cell.type, cell.color, this.pieceGeos, mats, castShadow);
        group.userData.square = sq;
        squareToWorld(sq, group.position);
        this.piecesGroup.add(group);
        this.pieceBySquare.set(sq, group);

        // Animate moved piece along smooth arc from origin square
        if (anim && anim.to === sq) {
          const startPos = squareToWorld(anim.from, new THREE.Vector3());
          const endPos = squareToWorld(anim.to, new THREE.Vector3());
          group.position.copy(startPos);
          this.activePieceAnims.push({
            group,
            startPos,
            endPos,
            elapsed: 0,
            duration: anim.piece === 'n' ? 0.4 : anim.isCastle ? 0.36 : 0.3,
            jumpHeight: anim.piece === 'n' ? 0.98 : anim.isCapture ? 0.58 : 0.24,
            isKnight: anim.piece === 'n',
          });

          // Trigger action-specific 3D VFX
          if (anim.isPromotion) {
            this.spawnPromotionBeam(endPos);
          } else if (anim.isCapture) {
            this.spawnCaptureImpact(endPos, anim.capturedPiece, anim.capturedColor);
          } else if (!anim.isCastle) {
            this.spawnRingWave(endPos, this.theme.accentHighlightColor, 0.25, 1.35, 0.34, 0.48);
          }
        }

        // Animate Rook smoothly during Castling + twin golden beacons
        if (castleRookFrom && castleRookTo && sq === castleRookTo) {
          const rStart = squareToWorld(castleRookFrom, new THREE.Vector3());
          const rEnd = squareToWorld(castleRookTo, new THREE.Vector3());
          group.position.copy(rStart);
          this.activePieceAnims.push({
            group,
            startPos: rStart,
            endPos: rEnd,
            elapsed: 0,
            duration: 0.38,
            jumpHeight: 0.46,
            isKnight: false,
          });
          this.spawnCastleEffect(squareToWorld(anim!.to, new THREE.Vector3()), rEnd);
        }
      }
    }

    // Check warning pulse wave on threatened King
    if (anim?.isCheck && anim.checkKingSquare) {
      const kingPos = squareToWorld(anim.checkKingSquare, new THREE.Vector3());
      this.spawnRingWave(kingPos, 0xef4444, 0.32, 2.55, 0.52, 0.85);
      this.cameraTrauma = Math.min(0.42, this.cameraTrauma + 0.16);
    }
  }

  private spawnRingWave(
    pos: THREE.Vector3,
    colorHex: number,
    startScale: number,
    endScale: number,
    duration: number,
    maxOpacity = 0.72,
  ) {
    const mat = this.burstMat.clone();
    mat.color.setHex(colorHex);
    mat.opacity = maxOpacity;
    const ring = new THREE.Mesh(this.burstGeo, mat);
    ring.position.set(pos.x, 0.036, pos.z);
    ring.scale.setScalar(startScale);
    this.scene.add(ring);
    this.activeBursts.push({
      ring,
      elapsed: 0,
      duration,
      startScale,
      endScale,
      maxOpacity,
    });
  }

  private spawnCaptureImpact(
    pos: THREE.Vector3,
    capturedPiece?: PieceSymbol,
    capturedColor?: Color,
  ) {
    // Ground shockwave ring (even on low quality, lightweight single quad)
    this.spawnRingWave(pos, 0xf43f5e, 0.32, 2.35, 0.42, 0.82);

    if (this.quality === 'low') return;

    // Subtle decaying trauma shake
    this.cameraTrauma = Math.min(0.48, this.cameraTrauma + 0.28);

    // Tumble the knocked-out captured piece cleanly off-board
    if (capturedPiece && capturedColor) {
      const mats = capturedColor === 'w' ? this.whiteMats : this.blackMats;
      const koGroup = buildPieceGroup(capturedPiece, capturedColor, this.pieceGeos, mats, false);
      koGroup.position.copy(pos);
      this.scene.add(koGroup);
      const outDirX = pos.x >= 0 ? 1 : -1;
      const outDirZ = capturedColor === 'w' ? 1 : -1;
      this.activeKoPieces.push({
        group: koGroup,
        vel: new THREE.Vector3(outDirX * (1.8 + Math.random()), 4.2, outDirZ * (1.8 + Math.random())),
        rotVel: new THREE.Vector3(6.5, 4.0, (Math.random() - 0.5) * 8),
        elapsed: 0,
        duration: 0.42,
      });
    }

    // Pooled shard burst
    const count = this.quality === 'ultra' ? 22 : 14;
    this.spawnParticlesAt(pos, count, 1.8, 3.8, 9.8, 0.52);
  }

  private spawnCastleEffect(kingPos: THREE.Vector3, rookPos: THREE.Vector3) {
    this.spawnRingWave(kingPos, 0xf2c94c, 0.3, 1.95, 0.48, 0.8);
    this.spawnRingWave(rookPos, 0xf2c94c, 0.3, 1.95, 0.48, 0.8);
    if (this.quality === 'low') return;
    const mid = new THREE.Vector3().addVectors(kingPos, rookPos).multiplyScalar(0.5);
    this.spawnParticlesAt(mid, 14, 1.2, 3.2, 5.2, 0.65);
  }

  private spawnPromotionBeam(pos: THREE.Vector3) {
    this.spawnRingWave(pos, 0xfacc15, 0.28, 2.7, 0.62, 0.9);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.48,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const pillar = new THREE.Mesh(this.pillarGeo, mat);
    pillar.position.set(pos.x, 1.8, pos.z);
    this.scene.add(pillar);
    this.activePillars.push({ mesh: pillar, elapsed: 0, duration: 0.78 });

    if (this.quality !== 'low') {
      // Upward rising golden sparks
      this.spawnParticlesAt(pos, 20, 0.95, 4.6, -1.8, 0.82);
    }
  }

  private spawnParticlesAt(
    pos: THREE.Vector3,
    count: number,
    horizSpeed: number,
    upSpeed: number,
    gravity: number,
    baseLife: number,
  ) {
    let spawned = 0;
    for (let i = 0; i < MAX_PARTICLES && spawned < count; i++) {
      const p = this.particles[i];
      if (p.active) continue;
      const angle = (spawned / Math.max(1, count)) * Math.PI * 2 + Math.random() * 0.45;
      const speed = horizSpeed * (0.65 + Math.random() * 0.85);
      p.active = true;
      p.pos.set(pos.x, 0.35 + Math.random() * 0.35, pos.z);
      p.vel.set(Math.cos(angle) * speed, upSpeed * (0.7 + Math.random() * 0.6), Math.sin(angle) * speed);
      p.life = 0;
      p.maxLife = baseLife + Math.random() * 0.32;
      p.scale = 0.75 + Math.random() * 0.85;
      p.rotSpeed = (Math.random() - 0.5) * 11;
      p.gravity = gravity;
      spawned++;
    }
  }

  /**
   * Launches the dramatic 3D end-of-game settlement showcase:
   * - Topples the defeated King onto the chessboard
   * - Sweeps camera to heroic low-angle triumph framing
   * - Launches celebratory golden fountain particles across the board
   */
  public triggerSettlementShow(winner: Color | 'draw', losingKingSquare: Square | null) {
    if (winner !== 'draw' && losingKingSquare) {
      const kingGroup = this.pieceBySquare.get(losingKingSquare);
      if (kingGroup) {
        this.activeKingTopple = {
          group: kingGroup,
          elapsed: 0,
          duration: 0.65,
        };
        const kPos = squareToWorld(losingKingSquare, new THREE.Vector3());
        this.spawnRingWave(kPos, 0xf2c94c, 0.3, 3.6, 0.85, 0.88);
      }
    } else {
      this.spawnRingWave(new THREE.Vector3(0, 0, 0), 0x94a3b8, 0.5, 5.2, 0.85, 0.75);
    }

    // Sweeping heroic settlement camera angle
    const sideSign = this.boardFlipped ? -1 : 1;
    this.cameraTransition.active = true;
    this.cameraTransition.targetPos.set(5.4 * sideSign, 4.4, 7.6 * sideSign);
    this.cameraTransition.targetLook.set(0, 0.35, 0);
    this.cameraTransition.useArc = true;

    if (this.quality !== 'low') {
      this.settlementCelebrationTimer = this.isSoftwareGl ? 0.9 : 3.2;
      this.settlementSpawnAccum = 0;
      this.spawnParticlesAt(new THREE.Vector3(0, 0.2, 0), 18, 2.6, 5.4, 6.2, 0.95);
    }
    this.requestRender();
  }

  public clearSettlementShow() {
    this.settlementCelebrationTimer = 0;
    this.activeKingTopple = null;
  }

  private updateHintArrow(hint: HintArrow | null) {
    while (this.hintGroup.children.length > 0) {
      const obj = this.hintGroup.children[0] as THREE.Mesh;
      obj.geometry.dispose();
      (obj.material as THREE.Material).dispose();
      this.hintGroup.remove(obj);
    }
    if (!hint) return;

    const fromPos = squareToWorld(hint.from, new THREE.Vector3());
    const toPos = squareToWorld(hint.to, new THREE.Vector3());
    const dir = new THREE.Vector3().subVectors(toPos, fromPos);
    const len = dir.length();
    if (len < 0.1) return;

    const angle = Math.atan2(dir.x, dir.z);
    const shaftLen = Math.max(0.2, len - 0.46);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 0.75,
      roughness: 0.2,
      metalness: 0.3,
      transparent: true,
      opacity: 0.88,
    });

    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, shaftLen), mat);
    shaft.position.set(
      fromPos.x + (dir.x / len) * (shaftLen * 0.5 + 0.08),
      0.08,
      fromPos.z + (dir.z / len) * (shaftLen * 0.5 + 0.08),
    );
    shaft.rotation.y = angle;
    this.hintGroup.add(shaft);

    const headGeo = new THREE.ConeGeometry(0.24, 0.42, 4);
    headGeo.rotateX(Math.PI / 2);
    const head = new THREE.Mesh(headGeo, mat.clone());
    head.position.set(
      toPos.x - (dir.x / len) * 0.18,
      0.08,
      toPos.z - (dir.z / len) * 0.18,
    );
    head.rotation.y = angle;
    this.hintGroup.add(head);
  }

  public setTheme(themeId: ThemeId) {
    const next = THEME_MAP[themeId];
    if (!next) return;
    this.theme = next;

    this.scene.background = new THREE.Color(next.bgColor);
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.setHex(next.fogColor);
    }

    this.keyLight.color.setHex(next.keyLightColor);
    this.keyLight.intensity = next.keyLightIntensity;
    this.hemiLight.color.setHex(next.fillLightColor);
    this.rimLight.color.setHex(next.rimLightColor);

    this.floorMat.color.setHex(next.pedestalColor);
    this.pedestalMat.color.setHex(next.pedestalColor);
    this.frameMat.color.setHex(next.frameColor);
    this.frameMat.roughness = next.frameRoughness;
    this.frameMat.metalness = next.frameMetalness;
    this.trimMat.color.setHex(next.trimColor);
    this.trimMat.roughness = next.trimRoughness;
    this.trimMat.metalness = next.trimMetalness;

    // Regenerate procedural board textures for the new theme
    for (const tex of this.activeTextures) {
      tex.dispose();
    }
    this.activeTextures = [];

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const lightTex = createSquareTextures(next.lightSquareHex, next.squarePattern, true, maxAniso);
    const darkTex = createSquareTextures(next.darkSquareHex, next.squarePattern, false, maxAniso);
    this.activeTextures.push(lightTex.map, lightTex.bumpMap, darkTex.map, darkTex.bumpMap);

    this.lightSquareMat.map = lightTex.map;
    this.lightSquareMat.bumpMap = lightTex.bumpMap;
    this.lightSquareMat.roughness = next.squareRoughness;
    this.lightSquareMat.metalness = next.squareMetalness;
    this.lightSquareMat.needsUpdate = true;

    this.darkSquareMat.map = darkTex.map;
    this.darkSquareMat.bumpMap = darkTex.bumpMap;
    this.darkSquareMat.roughness = next.squareRoughness;
    this.darkSquareMat.metalness = next.squareMetalness;
    this.darkSquareMat.needsUpdate = true;

    // Update shared piece materials in place (instantaneous, zero mesh rebuild!)
    const updateMat = (mat: THREE.MeshPhysicalMaterial, spec: ChessThemeConfig['whitePiece']) => {
      mat.color.setHex(spec.color);
      mat.roughness = spec.roughness;
      mat.metalness = spec.metalness;
      mat.clearcoat = spec.clearcoat;
      mat.clearcoatRoughness = spec.clearcoatRoughness;
      mat.emissive.setHex(spec.emissive);
      mat.emissiveIntensity = spec.emissiveIntensity;
      mat.transparent = Boolean(spec.transparent);
      mat.opacity = spec.opacity ?? 1;
      mat.needsUpdate = true;
    };

    updateMat(this.whiteMats.body, next.whitePiece);
    updateMat(this.whiteMats.accent, next.whiteAccent);
    updateMat(this.blackMats.body, next.blackPiece);
    updateMat(this.blackMats.accent, next.blackAccent);
    this.whiteMats.felt.color.setHex(next.feltColor);

    // Update accent highlights
    (this.selectionRing.material as THREE.MeshBasicMaterial).color.setHex(next.accentHighlightColor);
    (this.lastMoveFromMesh.material as THREE.MeshBasicMaterial).color.setHex(next.accentHighlightColor);
    (this.lastMoveToMesh.material as THREE.MeshBasicMaterial).color.setHex(next.accentHighlightColor);
    const dotMat = this.legalDotsMesh.material as THREE.MeshStandardMaterial;
    dotMat.color.setHex(next.accentHighlightColor);
    dotMat.emissive.setHex(next.accentHighlightColor);
    this.particleMat.color.setHex(next.accentHighlightColor);
    this.particleMat.emissive.setHex(next.accentHighlightColor);
    this.burstMat.color.setHex(next.accentHighlightColor);

    this.rebuildCoordinates();
    // Sweeping full-board luminous material transform ring
    this.spawnRingWave(new THREE.Vector3(0, 0, 0), next.accentHighlightColor, 0.6, 9.8, 0.58, 0.62);
    this.requestRender();
  }

  public setQuality(quality: QualityLevel) {
    this.applyRendererQuality(quality);
    const castShadow = this.renderer.shadowMap.enabled;
    this.piecesGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.userData.materialRole !== 'felt' && obj.userData.materialRole !== 'shadow') {
        obj.castShadow = castShadow;
      }
    });
    this.dynamicBackdrop?.updateQualityAndPixelRatio(quality, this.renderer.getPixelRatio());
    this.dynamicBackdrop?.setReducedMotion(this.reducedMotion || this.isSoftwareGl || quality === 'low');
    this.renderer.getDrawingBufferSize(_sizeVec2);
    this.dynamicBackdrop?.setDrawingBufferSize(_sizeVec2.x, _sizeVec2.y);
    this.requestRender();
  }

  private syncBackdropEnvironmentState() {
    const isStudio = this.backgroundConfig.preset === 'theme_studio';
    if (this.floorMesh) {
      this.floorMesh.visible = isStudio;
    }
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.density = resolveBackdropFogDensity(this.backgroundConfig.preset);
    }
  }

  public setBackgroundConfig(config: BackgroundConfig) {
    this.backgroundConfig = config;
    this.dynamicBackdrop?.applyBackgroundConfig(config, () => this.requestRender());
    this.syncBackdropEnvironmentState();
    this.requestRender();
  }

  public setReducedMotion(reduced: boolean) {
    this.reducedMotion = reduced;
    this.dynamicBackdrop.setReducedMotion(reduced || this.isSoftwareGl || this.quality === 'low');
    this.requestRender();
  }

  public setStarlightConfig(config: StarlightConfig) {
    this.starlightConfig = config;
    this.dynamicBackdrop?.applyStarlightConfig(config, this.quality, this.renderer.getPixelRatio());
    this.requestRender();
  }

  public setShowCoords(show: boolean) {
    this.showCoords = show;
    this.coordGroup.visible = show;
    this.requestRender();
  }

  public setTitleMode(isTitle: boolean, playerColor: Color = 'w') {
    this.isTitleMode = isTitle;
    if (isTitle) {
      this.cameraTransition.active = true;
      this.cameraTransition.targetPos.set(5.4, 6.0, 9.6);
      this.cameraTransition.targetLook.set(-2.2, 0.2, 0.2);
      this.cameraTransition.useArc = true;
    } else {
      this.boardFlipped = playerColor === 'b';
      this.setCameraPreset(this.activeCameraPreset, playerColor);
    }
    this.requestRender();
  }

  public setCameraPreset(preset: CameraPresetId, playerColor: Color = 'w') {
    this.activeCameraPreset = preset;
    if (preset === 'white') this.boardFlipped = false;
    else if (preset === 'black') this.boardFlipped = true;
    else this.boardFlipped = playerColor === 'b';

    const sideSign = this.boardFlipped ? -1 : 1;
    const targetLook = new THREE.Vector3(0, -0.35, 0.45 * sideSign);
    const targetPos = new THREE.Vector3();

    switch (preset) {
      case 'overhead':
        // Keep the preset inside OrbitControls' polar limit so the transition can finish.
        targetPos.set(0, 14.2, 2.2 * sideSign);
        targetLook.set(0, -0.2, 0.3 * sideSign);
        break;
      case 'dramatic':
        targetPos.set(7.2 * sideSign, 4.1, 7.2 * sideSign);
        targetLook.set(0, 0.2, 0.15 * sideSign);
        break;
      case 'dynamic':
        targetPos.set(2.8 * sideSign, 7.2, 9.8 * sideSign);
        break;
      case 'white':
        targetPos.set(0, 8.9, 10.7);
        targetLook.set(0, -0.35, 0.45);
        break;
      case 'black':
        targetPos.set(0, 8.9, -10.7);
        targetLook.set(0, -0.35, -0.45);
        break;
      case 'classic':
      default:
        targetPos.set(0, 8.9, 10.7 * sideSign);
        break;
    }

    this.cameraTransition.active = true;
    this.cameraTransition.targetPos.copy(targetPos);
    this.cameraTransition.targetLook.copy(targetLook);
    this.cameraTransition.useArc = true;
    this.requestRender();
  }

  public flipBoardCamera() {
    this.boardFlipped = !this.boardFlipped;
    this.setCameraPreset(this.boardFlipped ? 'black' : 'white', this.boardFlipped ? 'b' : 'w');
  }

  private triggerDynamicFollowShot(anim: MoveAnimationSpec) {
    squareToWorld(anim.to, _vec3A);
    const sideSign = this.boardFlipped ? -1 : 1;
    const sweepX = THREE.MathUtils.clamp(_vec3A.x * 1.15, -4.2, 4.2);
    const height = anim.isCapture ? 5.8 : 7.4;
    const distZ = (anim.isCapture ? 8.6 : 10.0) * sideSign;
    this.cameraTransition.active = true;
    this.cameraTransition.targetPos.set(sweepX, height, distZ);
    this.cameraTransition.targetLook.set(_vec3A.x * 0.25, -0.15, _vec3A.z * 0.25 + 0.3 * sideSign);
    this.cameraTransition.useArc = true;
  }

  public handleResize() {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.renderer.getSize(_sizeVec2);
    if (Math.round(_sizeVec2.x) === width && Math.round(_sizeVec2.y) === height) {
      return;
    }
    this.pendingResize = true;
    this.requestRender();
  }

  private applyPendingResize() {
    if (!this.pendingResize) return;
    this.pendingResize = false;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    const aspect = width / height;
    this.camera.aspect = aspect;
    this.camera.fov =
      aspect < 1.1
        ? THREE.MathUtils.clamp(40 / Math.pow(aspect / 1.1, 0.72), 40, 68)
        : 40;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.renderer.getDrawingBufferSize(_sizeVec2);
    this.dynamicBackdrop?.setDrawingBufferSize(_sizeVec2.x, _sizeVec2.y);
  }

  /**
   * Exposes screen coordinates for a board square (used for responsive overlays & reliable UI interaction).
   */
  public getSquareScreenPosition(square: Square): { x: number; y: number } | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    squareToWorld(square, _vec3A);
    _vec3A.y = 0.25;
    _vec3A.project(this.camera);
    if (_vec3A.z < -1 || _vec3A.z > 1) return null;
    return {
      x: rect.left + ((_vec3A.x + 1) * 0.5) * rect.width,
      y: rect.top + ((-_vec3A.y + 1) * 0.5) * rect.height,
    };
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  public requestRender() {
    if (this.disposed) return;
    if (this.renderBusy) {
      this.renderDirty = true;
      return;
    }
    this.renderBusy = true;
    this.frameId = window.requestAnimationFrame((now) => {
      if (this.disposed) return;
      this.renderDirty = false;
      const rawDt = (now - this.lastFrameTime) / 1000;
      this.lastFrameTime = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

      const stillAnimating = this.stepSimulation(dt);
      this.applyPendingResize();
      this.controls.update();
      this.renderer.render(this.scene, this.camera);

      const done = () => {
        if (this.disposed) return;
        this.renderBusy = false;
        if (this.renderDirty || stillAnimating) {
          this.requestRender();
        }
      };

      if (this.isSoftwareGl) {
        this.afterDraw(done);
      } else {
        done();
      }
    });
  }

  private stepSimulation(dt: number): boolean {
    let keepRunning = false;

    // 1. Title showcase gentle turntable orbit (GPU only; static crisp beauty shot on software GL)
    if (this.isTitleMode && !this.reducedMotion && !this.isSoftwareGl && !this.cameraTransition.active) {
      this.titleAngle += dt * 0.14;
      const radius = 10.4;
      this.camera.position.x = Math.sin(this.titleAngle) * radius;
      this.camera.position.z = Math.cos(this.titleAngle) * radius;
      this.camera.position.y = 5.3 + Math.sin(this.titleAngle * 0.7) * 0.35;
      this.controls.target.set(-1.55, 0.35, 0.0);
      keepRunning = true;
    }

    // 2. Smooth exponential camera preset transition (with spherical arc option for sweeping flips!)
    if (this.cameraTransition.active) {
      const speed = this.isSoftwareGl ? 10 : 6.2;
      const alpha = 1 - Math.exp(-speed * dt);

      if (this.cameraTransition.useArc) {
        _vec3A.subVectors(this.camera.position, this.controls.target);
        _vec3B.subVectors(this.cameraTransition.targetPos, this.cameraTransition.targetLook);
        _sphericalCur.setFromVector3(_vec3A);
        _sphericalTgt.setFromVector3(_vec3B);

        // Shortest angular path for theta
        let dTheta = _sphericalTgt.theta - _sphericalCur.theta;
        while (dTheta > Math.PI) dTheta -= Math.PI * 2;
        while (dTheta < -Math.PI) dTheta += Math.PI * 2;

        _sphericalCur.theta += dTheta * alpha;
        _sphericalCur.phi = THREE.MathUtils.lerp(_sphericalCur.phi, _sphericalTgt.phi, alpha);
        _sphericalCur.radius = THREE.MathUtils.lerp(_sphericalCur.radius, _sphericalTgt.radius, alpha);

        this.controls.target.lerp(this.cameraTransition.targetLook, alpha);
        _vec3A.setFromSpherical(_sphericalCur).add(this.controls.target);
        this.camera.position.copy(_vec3A);
      } else {
        this.camera.position.lerp(this.cameraTransition.targetPos, alpha);
        this.controls.target.lerp(this.cameraTransition.targetLook, alpha);
      }

      const posDist = this.camera.position.distanceTo(this.cameraTransition.targetPos);
      const lookDist = this.controls.target.distanceTo(this.cameraTransition.targetLook);
      if (posDist < 0.035 && lookDist < 0.025) {
        this.camera.position.copy(this.cameraTransition.targetPos);
        this.controls.target.copy(this.cameraTransition.targetLook);
        this.cameraTransition.active = false;
      } else {
        keepRunning = true;
      }
    }

    // 3. Camera trauma micro-shake on capture
    if (this.cameraTrauma > 0.004) {
      const shake = this.cameraTrauma * this.cameraTrauma * 0.16;
      this.camera.position.x += (Math.random() - 0.5) * shake;
      this.camera.position.y += (Math.random() - 0.5) * shake;
      this.cameraTrauma = Math.max(0, this.cameraTrauma - dt * 1.9);
      keepRunning = true;
    }

    // 4. Piece move animations
    for (let i = this.activePieceAnims.length - 1; i >= 0; i--) {
      const a = this.activePieceAnims[i];
      a.elapsed += dt;
      const t = Math.min(1, a.elapsed / a.duration);
      // Cubic ease out-in feel
      const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      a.group.position.lerpVectors(a.startPos, a.endPos, eased);
      a.group.position.y = Math.sin(t * Math.PI) * a.jumpHeight;

      if (t >= 1) {
        a.group.position.copy(a.endPos);
        a.group.position.y = 0;
        this.activePieceAnims.splice(i, 1);
      } else {
        keepRunning = true;
      }
    }

    // 5. Selected piece hover-lift damping
    this.pieceBySquare.forEach((group, sq) => {
      const isMoving = this.activePieceAnims.some((a) => a.group === group);
      if (isMoving) return;
      const targetY = sq === this.selectedSquare ? 0.22 : 0;
      if (Math.abs(group.position.y - targetY) > 0.003) {
        group.position.y = THREE.MathUtils.damp(group.position.y, targetY, 14, dt);
        keepRunning = true;
      } else {
        group.position.y = targetY;
      }
    });

    // 6. Shockwave & ripple rings
    for (let i = this.activeBursts.length - 1; i >= 0; i--) {
      const b = this.activeBursts[i];
      b.elapsed += dt;
      const t = Math.min(1, b.elapsed / b.duration);
      const eased = 1 - Math.pow(1 - t, 2);
      const scale = THREE.MathUtils.lerp(b.startScale, b.endScale, eased);
      b.ring.scale.setScalar(scale);
      (b.ring.material as THREE.MeshBasicMaterial).opacity = (1 - t) * b.maxOpacity;
      if (t >= 1) {
        this.scene.remove(b.ring);
        (b.ring.material as THREE.Material).dispose();
        this.activeBursts.splice(i, 1);
      } else {
        keepRunning = true;
      }
    }

    // 6b. Promotion vertical golden light pillars
    for (let i = this.activePillars.length - 1; i >= 0; i--) {
      const pl = this.activePillars[i];
      pl.elapsed += dt;
      const t = Math.min(1, pl.elapsed / pl.duration);
      const scaleXZ = 1 + t * 0.55;
      pl.mesh.scale.set(scaleXZ, 1 + t * 0.35, scaleXZ);
      (pl.mesh.material as THREE.MeshBasicMaterial).opacity = Math.sin(t * Math.PI) * 0.52;
      if (t >= 1) {
        this.scene.remove(pl.mesh);
        (pl.mesh.material as THREE.Material).dispose();
        this.activePillars.splice(i, 1);
      } else {
        keepRunning = true;
      }
    }

    // 6c. Knocked-out captured piece tumble
    for (let i = this.activeKoPieces.length - 1; i >= 0; i--) {
      const ko = this.activeKoPieces[i];
      ko.elapsed += dt;
      const t = Math.min(1, ko.elapsed / ko.duration);
      ko.vel.y -= 13.5 * dt;
      ko.group.position.addScaledVector(ko.vel, dt);
      ko.group.rotation.x += ko.rotVel.x * dt;
      ko.group.rotation.z += ko.rotVel.z * dt;
      const s = Math.max(0.01, 1 - t * 0.85);
      ko.group.scale.setScalar(s);
      if (t >= 1) {
        this.scene.remove(ko.group);
        this.activeKoPieces.splice(i, 1);
      } else {
        keepRunning = true;
      }
    }

    // 6d. Defeated King topple animation on checkmate/resign
    if (this.activeKingTopple) {
      const kt = this.activeKingTopple;
      kt.elapsed += dt;
      const t = Math.min(1, kt.elapsed / kt.duration);
      // Ease-in bounce fall to 78 degrees
      const eased = t < 0.75 ? Math.pow(t / 0.75, 2) : 1 - Math.sin(((t - 0.75) / 0.25) * Math.PI) * 0.06;
      kt.group.rotation.z = eased * (Math.PI * 0.43);
      kt.group.position.y = eased * 0.24;
      if (t >= 1) {
        this.activeKingTopple = null;
      } else {
        keepRunning = true;
      }
    }

    // 6e. End-of-game celebratory particle fountain
    if (this.settlementCelebrationTimer > 0) {
      this.settlementCelebrationTimer = Math.max(0, this.settlementCelebrationTimer - dt);
      this.settlementSpawnAccum += dt;
      if (this.settlementSpawnAccum >= 0.22) {
        this.settlementSpawnAccum = 0;
        const rx = (Math.random() - 0.5) * 5.2;
        const rz = (Math.random() - 0.5) * 5.2;
        this.spawnParticlesAt(new THREE.Vector3(rx, 0.25, rz), 7, 1.9, 5.2, 6.2, 0.9);
      }
      keepRunning = true;
    }

    // 7. Pooled action & celebration particles
    let activeParticles = 0;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        continue;
      }
      p.vel.y -= p.gravity * dt;
      p.pos.addScaledVector(p.vel, dt);
      if (p.pos.y < 0.04 && p.gravity > 0) {
        p.pos.y = 0.04;
        p.vel.y *= -0.35;
        p.vel.x *= 0.72;
        p.vel.z *= 0.72;
      }
      const fade = 1 - p.life / p.maxLife;
      const s = p.scale * fade;
      _euler.set(p.life * p.rotSpeed, p.life * p.rotSpeed * 1.3, 0);
      _quat.setFromEuler(_euler);
      _scaleVec.setScalar(Math.max(0.001, s));
      _mat4.compose(p.pos, _quat, _scaleVec);
      this.particleMesh.setMatrixAt(activeParticles++, _mat4);
      keepRunning = true;
    }
    if (this.particleMesh.count !== activeParticles || activeParticles > 0) {
      this.particleMesh.count = activeParticles;
      this.particleMesh.instanceMatrix.needsUpdate = true;
    }

    // 8. Dynamic background sky dome & starlight particle system
    if (this.dynamicBackdrop) {
      this.dynamicBackdrop.update(dt, this.camera.position);
      if (!this.isSoftwareGl && this.dynamicBackdrop.isAnimating()) {
        keepRunning = true;
      }
    }

    return keepRunning;
  }

  public dispose() {
    this.disposed = true;
    window.cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.resizeObserver.disconnect();

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('pointerup', this.handlePointerUp);
    dom.removeEventListener('pointermove', this.handlePointerMove);
    dom.removeEventListener('webglcontextlost', this.handleContextLost);

    this.controls.dispose();
    this.dynamicBackdrop?.dispose();
    disposeSharedPieceGeometries(this.pieceGeos);
    this.contactShadowTex.dispose();
    this.envTexture?.dispose();
    this.burstGeo.dispose();
    this.burstMat.dispose();
    this.pillarGeo.dispose();
    for (const tex of this.activeTextures) {
      tex.dispose();
    }
    this.whiteMats.body.dispose();
    this.whiteMats.accent.dispose();
    this.whiteMats.felt.dispose();
    this.whiteMats.shadowMat.dispose();
    this.blackMats.body.dispose();
    this.blackMats.accent.dispose();
    this.renderer.dispose();

    if (dom.parentElement) {
      dom.parentElement.removeChild(dom);
    }
  }
}
