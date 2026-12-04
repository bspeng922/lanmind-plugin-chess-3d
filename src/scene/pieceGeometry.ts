import * as THREE from 'three';
import type { Color, PieceSymbol } from 'chess.js';

export interface PieceMaterialSet {
  body: THREE.MeshPhysicalMaterial;
  accent: THREE.MeshPhysicalMaterial;
  felt: THREE.MeshStandardMaterial;
  shadowMat: THREE.MeshBasicMaterial;
}

export interface SharedPieceGeometries {
  feltBase: THREE.CylinderGeometry;
  contactShadow: THREE.CircleGeometry;
  pawnBody: THREE.LatheGeometry;
  pawnCollar: THREE.TorusGeometry;
  pawnHead: THREE.SphereGeometry;
  rookBody: THREE.LatheGeometry;
  rookCollar: THREE.TorusGeometry;
  rookMerlon: THREE.BoxGeometry;
  rookCap: THREE.CylinderGeometry;
  knightPedestal: THREE.LatheGeometry;
  knightCollar: THREE.TorusGeometry;
  knightHead: THREE.ExtrudeGeometry;
  knightEye: THREE.SphereGeometry;
  bishopBody: THREE.LatheGeometry;
  bishopCollar: THREE.TorusGeometry;
  bishopMiterBand: THREE.BoxGeometry;
  bishopFinial: THREE.SphereGeometry;
  queenBody: THREE.LatheGeometry;
  queenCollar: THREE.TorusGeometry;
  queenDiadem: THREE.TorusGeometry;
  queenCrownProng: THREE.ConeGeometry;
  queenOrb: THREE.SphereGeometry;
  kingBody: THREE.LatheGeometry;
  kingCollarLow: THREE.TorusGeometry;
  kingCollarHigh: THREE.TorusGeometry;
  kingCrossV: THREE.BoxGeometry;
  kingCrossH: THREE.BoxGeometry;
  kingCrossJewel: THREE.OctahedronGeometry;
}

function makeLathe(pts: Array<[number, number]>, segments: number): THREE.LatheGeometry {
  const vecs = pts.map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(vecs, segments);
  geo.computeVertexNormals();
  return geo;
}

function createKnightHeadGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  // Sculpted Staunton horse profile (centered around X=0, Y=0 at neck base)
  shape.moveTo(-0.18, 0.0);
  shape.lineTo(0.18, 0.0);
  // Chest curve up to jaw
  shape.bezierCurveTo(0.22, 0.14, 0.17, 0.28, 0.14, 0.36);
  // Underside of snout
  shape.lineTo(0.28, 0.34);
  shape.quadraticCurveTo(0.35, 0.36, 0.33, 0.44);
  // Nose bridge up to forehead
  shape.lineTo(0.24, 0.56);
  shape.quadraticCurveTo(0.17, 0.65, 0.11, 0.69);
  // Pointed ears
  shape.lineTo(0.08, 0.80);
  shape.lineTo(0.01, 0.72);
  shape.lineTo(-0.04, 0.79);
  shape.lineTo(-0.09, 0.67);
  // Arched sculpted mane down the back
  shape.bezierCurveTo(-0.24, 0.56, -0.29, 0.34, -0.24, 0.14);
  shape.quadraticCurveTo(-0.22, 0.05, -0.18, 0.0);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.18,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: 0.045,
    bevelThickness: 0.045,
    curveSegments: 10,
  });
  // Center Z depth so horse sits symmetrically on X-Y plane, then rotate so snout faces -Z (toward opponent)
  geo.translate(0, 0, -0.09);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds shared BufferGeometries for all 6 Staunton chess pieces once per scene lifecycle.
 * Uses moderate radial segment counts for high visual craft AND crisp low-end performance.
 */
export function createSharedPieceGeometries(radialSegments = 22): SharedPieceGeometries {
  const seg = Math.max(14, radialSegments);

  const feltBase = new THREE.CylinderGeometry(0.32, 0.34, 0.032, seg);
  const contactShadow = new THREE.CircleGeometry(0.42, 20);
  contactShadow.rotateX(-Math.PI / 2);

  // 1. Pawn
  const pawnBody = makeLathe(
    [
      [0.31, 0.03],
      [0.32, 0.07],
      [0.27, 0.13],
      [0.25, 0.18],
      [0.16, 0.30],
      [0.11, 0.50],
      [0.14, 0.56],
      [0.19, 0.60],
      [0.12, 0.64],
      [0.09, 0.68],
    ],
    seg,
  );
  const pawnCollar = new THREE.TorusGeometry(0.155, 0.024, 8, seg);
  pawnCollar.rotateX(Math.PI / 2);
  const pawnHead = new THREE.SphereGeometry(0.175, seg, 14);

  // 2. Rook
  const rookBody = makeLathe(
    [
      [0.35, 0.03],
      [0.36, 0.08],
      [0.30, 0.16],
      [0.26, 0.22],
      [0.21, 0.44],
      [0.19, 0.68],
      [0.23, 0.74],
      [0.29, 0.80],
      [0.29, 0.94],
      [0.20, 0.94],
      [0.20, 0.86],
      [0.0, 0.86],
    ],
    seg,
  );
  const rookCollar = new THREE.TorusGeometry(0.24, 0.028, 8, seg);
  rookCollar.rotateX(Math.PI / 2);
  const rookMerlon = new THREE.BoxGeometry(0.105, 0.12, 0.09);
  const rookCap = new THREE.CylinderGeometry(0.21, 0.21, 0.04, seg);

  // 3. Knight
  const knightPedestal = makeLathe(
    [
      [0.35, 0.03],
      [0.36, 0.08],
      [0.30, 0.16],
      [0.26, 0.24],
      [0.21, 0.36],
      [0.24, 0.41],
      [0.19, 0.45],
      [0.0, 0.45],
    ],
    seg,
  );
  const knightCollar = new THREE.TorusGeometry(0.23, 0.026, 8, seg);
  knightCollar.rotateX(Math.PI / 2);
  const knightHead = createKnightHeadGeometry();
  const knightEye = new THREE.SphereGeometry(0.024, 8, 8);

  // 4. Bishop
  const bishopBody = makeLathe(
    [
      [0.35, 0.03],
      [0.36, 0.08],
      [0.30, 0.16],
      [0.25, 0.23],
      [0.17, 0.46],
      [0.13, 0.70],
      [0.20, 0.76],
      [0.15, 0.81],
      [0.22, 0.96],
      [0.20, 1.12],
      [0.12, 1.24],
      [0.04, 1.30],
    ],
    seg,
  );
  const bishopCollar = new THREE.TorusGeometry(0.19, 0.026, 8, seg);
  bishopCollar.rotateX(Math.PI / 2);
  const bishopMiterBand = new THREE.BoxGeometry(0.42, 0.04, 0.045);
  const bishopFinial = new THREE.SphereGeometry(0.068, 12, 10);

  // 5. Queen
  const queenBody = makeLathe(
    [
      [0.38, 0.03],
      [0.39, 0.09],
      [0.33, 0.18],
      [0.27, 0.26],
      [0.19, 0.56],
      [0.15, 0.86],
      [0.23, 0.94],
      [0.17, 1.00],
      [0.24, 1.16],
      [0.29, 1.30],
      [0.21, 1.30],
      [0.16, 1.22],
      [0.0, 1.22],
    ],
    seg,
  );
  const queenCollar = new THREE.TorusGeometry(0.22, 0.028, 8, seg);
  queenCollar.rotateX(Math.PI / 2);
  const queenDiadem = new THREE.TorusGeometry(0.265, 0.022, 8, seg);
  queenDiadem.rotateX(Math.PI / 2);
  const queenCrownProng = new THREE.ConeGeometry(0.048, 0.15, 6);
  const queenOrb = new THREE.SphereGeometry(0.095, 14, 12);

  // 6. King
  const kingBody = makeLathe(
    [
      [0.40, 0.03],
      [0.41, 0.10],
      [0.34, 0.20],
      [0.28, 0.29],
      [0.20, 0.62],
      [0.16, 0.95],
      [0.25, 1.04],
      [0.18, 1.10],
      [0.26, 1.26],
      [0.31, 1.44],
      [0.24, 1.48],
      [0.12, 1.50],
      [0.0, 1.50],
    ],
    seg,
  );
  const kingCollarLow = new THREE.TorusGeometry(0.245, 0.03, 8, seg);
  kingCollarLow.rotateX(Math.PI / 2);
  const kingCollarHigh = new THREE.TorusGeometry(0.285, 0.026, 8, seg);
  kingCollarHigh.rotateX(Math.PI / 2);
  const kingCrossV = new THREE.BoxGeometry(0.072, 0.28, 0.072);
  const kingCrossH = new THREE.BoxGeometry(0.22, 0.072, 0.072);
  const kingCrossJewel = new THREE.OctahedronGeometry(0.052, 0);

  return {
    feltBase,
    contactShadow,
    pawnBody,
    pawnCollar,
    pawnHead,
    rookBody,
    rookCollar,
    rookMerlon,
    rookCap,
    knightPedestal,
    knightCollar,
    knightHead,
    knightEye,
    bishopBody,
    bishopCollar,
    bishopMiterBand,
    bishopFinial,
    queenBody,
    queenCollar,
    queenDiadem,
    queenCrownProng,
    queenOrb,
    kingBody,
    kingCollarLow,
    kingCollarHigh,
    kingCrossV,
    kingCrossH,
    kingCrossJewel,
  };
}

export function disposeSharedPieceGeometries(geos: SharedPieceGeometries) {
  Object.values(geos).forEach((geo) => {
    geo.dispose();
  });
}

/**
 * Constructs a composite multi-part 3D chess piece Group pivoted at bottom-center (y=0).
 * Every piece has distinct material roles (body / accent / felt) so theme switching is instant.
 */
export function buildPieceGroup(
  type: PieceSymbol,
  color: Color,
  geos: SharedPieceGeometries,
  mats: PieceMaterialSet,
  castShadow: boolean,
): THREE.Group {
  const group = new THREE.Group();
  group.userData.pieceType = type;
  group.userData.pieceColor = color;

  const addPart = (
    geo: THREE.BufferGeometry,
    role: 'body' | 'accent' | 'felt',
    y = 0,
    x = 0,
    z = 0,
    scale = 1,
  ) => {
    const mat = role === 'body' ? mats.body : role === 'accent' ? mats.accent : mats.felt;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    if (scale !== 1) mesh.scale.setScalar(scale);
    mesh.castShadow = castShadow && role !== 'felt';
    mesh.receiveShadow = true;
    mesh.userData.materialRole = role;
    group.add(mesh);
    return mesh;
  };

  // Grounded contact shadow disc at y = 0.008 (offset from board surface to avoid z-fighting)
  const shadowDisc = new THREE.Mesh(geos.contactShadow, mats.shadowMat);
  shadowDisc.position.y = 0.008;
  shadowDisc.renderOrder = 2;
  shadowDisc.userData.materialRole = 'shadow';
  const shadowScale = type === 'p' ? 0.88 : type === 'k' || type === 'q' ? 1.1 : 1.0;
  shadowDisc.scale.setScalar(shadowScale);
  group.add(shadowDisc);

  // Felt cushion pad at bottom
  const feltScale = type === 'p' ? 0.92 : type === 'k' ? 1.18 : type === 'q' ? 1.12 : 1.02;
  const felt = addPart(geos.feltBase, 'felt', 0.016);
  felt.scale.set(feltScale, 1, feltScale);

  switch (type) {
    case 'p': {
      addPart(geos.pawnBody, 'body', 0);
      addPart(geos.pawnCollar, 'accent', 0.59);
      addPart(geos.pawnHead, 'body', 0.81);
      break;
    }
    case 'r': {
      addPart(geos.rookBody, 'body', 0);
      addPart(geos.rookCollar, 'accent', 0.77);
      addPart(geos.rookCap, 'accent', 0.89);
      // 6 Architectural battlements around turret rim
      for (let i = 0; i < 6; i++) {
        const angle = (i / 6) * Math.PI * 2;
        const r = 0.245;
        const merlon = addPart(geos.rookMerlon, 'body', 0.99, Math.cos(angle) * r, Math.sin(angle) * r);
        merlon.rotation.y = -angle;
      }
      break;
    }
    case 'n': {
      addPart(geos.knightPedestal, 'body', 0);
      addPart(geos.knightCollar, 'accent', 0.41);
      addPart(geos.knightHead, 'body', 0.41);
      // Accent eye studs on both sides of head
      addPart(geos.knightEye, 'accent', 0.96, 0.115, -0.11);
      addPart(geos.knightEye, 'accent', 0.96, -0.115, -0.11);
      break;
    }
    case 'b': {
      addPart(geos.bishopBody, 'body', 0);
      addPart(geos.bishopCollar, 'accent', 0.77);
      const band = addPart(geos.bishopMiterBand, 'accent', 1.06, 0, 0);
      band.rotation.z = 0.45;
      addPart(geos.bishopFinial, 'accent', 1.35);
      break;
    }
    case 'q': {
      addPart(geos.queenBody, 'body', 0);
      addPart(geos.queenCollar, 'accent', 0.95);
      addPart(geos.queenDiadem, 'accent', 1.30);
      // 8 sculpted coronet prongs
      for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * Math.PI * 2;
        const r = 0.255;
        const prong = addPart(
          geos.queenCrownProng,
          i % 2 === 0 ? 'accent' : 'body',
          1.37,
          Math.cos(angle) * r,
          Math.sin(angle) * r,
        );
        prong.rotation.z = -Math.cos(angle) * 0.22;
        prong.rotation.x = Math.sin(angle) * 0.22;
      }
      addPart(geos.queenOrb, 'accent', 1.37);
      break;
    }
    case 'k': {
      addPart(geos.kingBody, 'body', 0);
      addPart(geos.kingCollarLow, 'accent', 1.04);
      addPart(geos.kingCollarHigh, 'accent', 1.44);
      addPart(geos.kingCrossV, 'accent', 1.63);
      addPart(geos.kingCrossH, 'accent', 1.67);
      addPart(geos.kingCrossJewel, 'body', 1.67, 0, 0);
      break;
    }
  }

  // Orient White pieces facing -Z (toward rank 8), Black pieces facing +Z (toward rank 1)
  group.rotation.y = color === 'w' ? 0 : Math.PI;

  return group;
}
