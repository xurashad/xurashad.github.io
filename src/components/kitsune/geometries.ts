import * as THREE from "three";
import { TAIL_SPLIT_1, TAIL_SPLIT_2 } from "./types";

function createSculptedCatHeadGeometry(): THREE.BufferGeometry {
  // phiStart = -PI/2 puts the UV seam strictly behind the head (-Z) and u=0.5 squarely on the face (+Z)
  const geo = new THREE.SphereGeometry(0.35, 64, 48, -Math.PI / 2, Math.PI * 2);
  const pos = geo.getAttribute("position") as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i++) {
    const bx = pos.getX(i);
    const by = pos.getY(i);
    const bz = pos.getZ(i);
    const len = Math.hypot(bx, by, bz) || 1;
    const nx = bx / len;
    const ny = by / len;
    const nz = bz / len;
    const absNx = Math.abs(nx);

    let vx = bx * 1.18;
    let vy = by * 0.96;
    let vz = bz * 1.0;

    // Subtle brow ridge & gentle orbital recesses for sculpted profile silhouette
    const frontMask = THREE.MathUtils.smoothstep(nz, 0.1, 0.72);
    const eyeSocket =
      Math.exp(-(Math.pow(absNx - 0.36, 2) / 0.045 + Math.pow(ny - 0.06, 2) / 0.04)) *
      THREE.MathUtils.smoothstep(nz, 0.45, 0.95);
    vz -= 0.012 * eyeSocket;

    const browRidge =
      Math.exp(-(Math.pow(absNx - 0.34, 2) / 0.06 + Math.pow(ny - 0.32, 2) / 0.035)) *
      THREE.MathUtils.smoothstep(nz, 0.35, 0.9);
    vz += 0.012 * browRidge;

    // Fuller mochi cheeks & muzzle strictly below orbital line
    const lowerFaceMask = THREE.MathUtils.smoothstep(-ny, 0.16, 0.45);
    const cheekFactor =
      Math.exp(-(Math.pow(absNx - 0.56, 2) / 0.09 + Math.pow(ny + 0.34, 2) / 0.09)) *
      frontMask *
      lowerFaceMask;
    vx += Math.sign(nx) * 0.03 * cheekFactor;
    vy -= 0.008 * cheekFactor;
    vz += 0.03 * cheekFactor;

    const muzzleFactor =
      Math.exp(-(Math.pow(nx, 2) / 0.065 + Math.pow(ny + 0.32, 2) / 0.055)) *
      THREE.MathUtils.smoothstep(nz, 0.45, 0.95) *
      lowerFaceMask;
    vz += 0.038 * muzzleFactor;

    // Defined soft feline chin taper
    const chinFactor =
      Math.exp(-(Math.pow(nx, 2) / 0.045 + Math.pow(ny + 0.62, 2) / 0.04)) *
      THREE.MathUtils.smoothstep(nz, 0.2, 0.85);
    vy -= 0.012 * chinFactor;
    vz += 0.014 * chinFactor;

    pos.setXYZ(i, vx, vy, vz);
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function createSculptedTorsoPiece(isPelvis: boolean): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(isPelvis ? 0.27 : 0.28, 32, 24);
  const pos = geo.getAttribute("position") as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i++) {
    const bx = pos.getX(i);
    const by = pos.getY(i);
    const bz = pos.getZ(i);
    const len = Math.hypot(bx, by, bz) || 1;
    const ny = by / len;
    const nz = bz / len;

    let vx = bx * (isPelvis ? 0.88 : 0.9);
    let vy = by * (isPelvis ? 0.88 : 0.92);
    let vz = bz * (isPelvis ? 0.98 : 1.0);

    if (isPelvis) {
      // Wider haunches in back, tapered waist toward front
      const hipWiden = THREE.MathUtils.smoothstep(-nz, -0.2, 0.7);
      vx *= 0.92 + hipWiden * 0.16;
      vy += Math.max(0, ny) * hipWiden * 0.016;
    } else {
      // Fuller upper chest ribcage, slight sternum projection, tapered rear waist
      const chestFull = THREE.MathUtils.smoothstep(nz, -0.3, 0.65);
      vx *= 0.9 + chestFull * 0.14;
      vz += Math.max(0, nz) * (1 - Math.abs(ny)) * 0.016;
    }

    pos.setXYZ(i, vx, vy, vz);
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function createSculptedNoseGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.025, 16, 14);
  const pos = geo.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const bx = pos.getX(i);
    const by = pos.getY(i);
    const bz = pos.getZ(i);
    const ny = by / 0.025;
    const nx = bx / 0.025;

    // Inverted rounded feline heart-triangle silhouette
    const widthScale = THREE.MathUtils.lerp(0.55, 1.32, (ny + 1) * 0.5);
    const heartDip = ny > 0.35 ? Math.exp(-Math.pow(nx, 2) / 0.14) * 0.005 * (ny - 0.35) : 0;
    const vx = bx * widthScale;
    const vy = by * 0.86 - heartDip;
    const vz = bz * 0.62;
    pos.setXYZ(i, vx, vy, vz);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function createCurvedDiscGeometry(radius: number, segs: number, curveRadius: number): THREE.BufferGeometry {
  const geo = new THREE.CircleGeometry(radius, segs);
  const pos = geo.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const bend = (x * x + y * y) / (2 * curveRadius);
    pos.setZ(i, z - bend);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

export function mirrorGeometryX(src: THREE.BufferGeometry): THREE.BufferGeometry {
  const geo = src.clone();
  const pos = geo.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    pos.setX(i, -pos.getX(i));
  }
  pos.needsUpdate = true;

  const index = geo.getIndex();
  if (index) {
    const arr = index.array as Uint16Array | Uint32Array;
    for (let i = 0; i < arr.length; i += 3) {
      const tmp = arr[i + 1];
      arr[i + 1] = arr[i + 2];
      arr[i + 2] = tmp;
    }
    index.needsUpdate = true;
  } else {
    const count = pos.count;
    const uv = geo.getAttribute("uv") as THREE.BufferAttribute | undefined;
    for (let i = 0; i < count; i += 3) {
      const i1 = i + 1;
      const i2 = i + 2;
      const x1 = pos.getX(i1);
      const y1 = pos.getY(i1);
      const z1 = pos.getZ(i1);
      pos.setXYZ(i1, pos.getX(i2), pos.getY(i2), pos.getZ(i2));
      pos.setXYZ(i2, x1, y1, z1);
      if (uv) {
        const u1 = uv.getX(i1);
        const v1 = uv.getY(i1);
        uv.setXY(i1, uv.getX(i2), uv.getY(i2));
        uv.setXY(i2, u1, v1);
      }
    }
    if (uv) uv.needsUpdate = true;
  }

  geo.computeVertexNormals();
  return geo;
}

export function buildSculptedTube(
  curve: THREE.Curve<THREE.Vector3>,
  radiusFn: (t: number, angle: number) => [number, number],
  tubularSegs: number,
  radialSegs: number,
  planarNormalX = true,
  tStart = 0,
  tEnd = 1,
  pivotOffset?: THREE.Vector3
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const nVec = new THREE.Vector3(1, 0, 0);
  const bVec = new THREE.Vector3();
  const tangent = new THREE.Vector3();

  for (let i = 0; i <= tubularSegs; i++) {
    const frac = i / tubularSegs;
    const t = tStart + frac * (tEnd - tStart);
    const pt = curve.getPoint(t);
    tangent.copy(curve.getTangent(t)).normalize();

    if (planarNormalX) {
      nVec.set(1, 0, 0);
      bVec.crossVectors(tangent, nVec).normalize();
      nVec.crossVectors(bVec, tangent).normalize();
    } else {
      nVec.set(0, 0, 1);
      if (Math.abs(tangent.dot(nVec)) > 0.92) nVec.set(1, 0, 0);
      bVec.crossVectors(tangent, nVec).normalize();
      nVec.crossVectors(bVec, tangent).normalize();
    }

    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const theta = u * Math.PI * 2;
      const [rx, ry] = radiusFn(t, theta);
      const cos = Math.cos(theta);
      const sin = Math.sin(theta);

      let vx = pt.x + nVec.x * cos * rx + bVec.x * sin * ry;
      let vy = pt.y + nVec.y * cos * rx + bVec.y * sin * ry;
      let vz = pt.z + nVec.z * cos * rx + bVec.z * sin * ry;

      if (pivotOffset) {
        vx -= pivotOffset.x;
        vy -= pivotOffset.y;
        vz -= pivotOffset.z;
      }

      positions.push(vx, vy, vz);
      uvs.push(u, t);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function createSculptedGeometries() {
  // 0. Seamless Sculpted Cat-Fox Head, Nose & Organic Torso Pieces
  const catHeadGeo = createSculptedCatHeadGeometry();
  const thoraxGeo = createSculptedTorsoPiece(false);
  const pelvisGeo = createSculptedTorsoPiece(true);
  const waistBridgeGeo = new THREE.SphereGeometry(0.22, 22, 18);
  const catNoseGeo = createSculptedNoseGeometry();

  // 1. Three-Segment Silk-Flowing S-Curled Nine-Tail Geometry
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.0, 0.0),
    new THREE.Vector3(0, 0.24, -0.10),
    new THREE.Vector3(0, 0.56, -0.15),
    new THREE.Vector3(0, 0.84, -0.05),
    new THREE.Vector3(0, 0.94, 0.13),
    new THREE.Vector3(0, 0.80, 0.23),
  ]);
  const tailRadiusFn = (t: number, theta: number): [number, number] => {
    const baseEnv = Math.sin(Math.pow(t, 0.72) * Math.PI * 0.96);
    const r = 0.044 * (1 - t) + 0.146 * baseEnv + 0.004;
    const furFlute = 1 + 0.075 * Math.cos(theta * 6 + t * 5);
    return [r * 0.96 * furFlute, r * 1.06 * furFlute];
  };
  const tailPivot1Vec = tailCurve.getPoint(TAIL_SPLIT_1);
  const tailPivot2Vec = tailCurve.getPoint(TAIL_SPLIT_2);
  const tailSeg0Geo = buildSculptedTube(
    tailCurve,
    tailRadiusFn,
    12,
    16,
    true,
    0,
    TAIL_SPLIT_1 + 0.045
  );
  const tailSeg1Geo = buildSculptedTube(
    tailCurve,
    tailRadiusFn,
    12,
    16,
    true,
    TAIL_SPLIT_1,
    TAIL_SPLIT_2 + 0.045,
    tailPivot1Vec
  );
  const tailSeg2Geo = buildSculptedTube(
    tailCurve,
    tailRadiusFn,
    12,
    16,
    true,
    TAIL_SPLIT_2,
    1.0,
    tailPivot2Vec
  );

  // 2. Sculpted Curved Cupped Fox Ear Shells & Inner Ear Pads
  const earSpineRight = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.0, 0.0),
    new THREE.Vector3(0.012, 0.15, 0.025),
    new THREE.Vector3(0.005, 0.31, 0.015),
    new THREE.Vector3(-0.022, 0.45, -0.015),
  ]);
  const earShellRightGeo = buildSculptedTube(
    earSpineRight,
    (t, theta) => {
      const flare = Math.sin(Math.pow(t, 0.65) * Math.PI * 0.82 + 0.38) * (1 - t * 0.86);
      const rx = 0.165 * flare + 0.004;
      const frontConcave = Math.sin(theta) < 0 ? 0.28 : 0.68;
      const ry = (0.145 * flare + 0.003) * frontConcave;
      return [rx, ry];
    },
    14,
    16,
    true
  );
  const earShellLeftGeo = mirrorGeometryX(earShellRightGeo);

  const innerEarSpineRight = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.005, 0.02, 0.024),
    new THREE.Vector3(0.014, 0.14, 0.04),
    new THREE.Vector3(0.008, 0.27, 0.028),
    new THREE.Vector3(-0.012, 0.36, 0.004),
  ]);
  const innerEarRightGeo = buildSculptedTube(
    innerEarSpineRight,
    (t) => {
      const flare = Math.sin(t * Math.PI * 0.85 + 0.25) * (1 - t * 0.85);
      return [0.115 * flare + 0.002, 0.036 * flare + 0.002];
    },
    10,
    12,
    true
  );
  const innerEarLeftGeo = mirrorGeometryX(innerEarRightGeo);

  // 3. Curved Game-Style Fur Lock Geometry
  const lockCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.0, 0.0),
    new THREE.Vector3(0, -0.11, 0.04),
    new THREE.Vector3(0, -0.23, 0.02),
    new THREE.Vector3(0, -0.34, -0.03),
  ]);
  const furLockGeo = buildSculptedTube(
    lockCurve,
    (t) => {
      const env = Math.sin(Math.min(1, t * 0.92 + 0.15) * Math.PI);
      const taper = Math.pow(1 - t, 0.72);
      const r = 0.064 * env * (0.45 + 0.55 * taper) + 0.002;
      return [r * 1.18, r * 0.72];
    },
    14,
    10,
    true
  );

  // 4. Curved Faceted Azurite Horns
  const hornCurveRight = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.0, 0.0),
    new THREE.Vector3(0.02, 0.14, 0.015),
    new THREE.Vector3(0.005, 0.27, -0.025),
    new THREE.Vector3(-0.035, 0.39, -0.06),
  ]);
  const hornRightGeo = buildSculptedTube(
    hornCurveRight,
    (t, theta) => {
      const segPulse = 1 + 0.12 * Math.sin(t * Math.PI * 5);
      const r = (0.062 * Math.pow(1 - t, 0.8) + 0.003) * segPulse;
      const ridge = 1 + 0.08 * Math.cos(theta * 3);
      return [r * ridge, r * 0.92];
    },
    14,
    6,
    false
  );
  const hornLeftGeo = mirrorGeometryX(hornRightGeo);

  // 5. 3D Aerodynamic Cambered Scalloped Fairy-Dragon Wing Membranes
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0);
  wingShape.quadraticCurveTo(-0.26, 0.34, -0.66, 0.56);
  wingShape.quadraticCurveTo(-0.56, 0.36, -0.58, 0.18);
  wingShape.quadraticCurveTo(-0.46, 0.14, -0.45, -0.01);
  wingShape.quadraticCurveTo(-0.30, 0.02, -0.22, -0.10);
  wingShape.quadraticCurveTo(-0.10, -0.04, 0, 0);
  const wingMembraneLeftGeo = new THREE.ShapeGeometry(wingShape, 14);
  const uvAttr = wingMembraneLeftGeo.getAttribute("uv") as THREE.BufferAttribute;
  const wingPosAttr = wingMembraneLeftGeo.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < uvAttr.count; i++) {
    const ux = uvAttr.getX(i);
    const uy = uvAttr.getY(i);
    const u = THREE.MathUtils.clamp((ux + 0.68) / 0.7, 0, 1);
    const v = THREE.MathUtils.clamp((uy + 0.12) / 0.7, 0, 1);
    uvAttr.setXY(i, u, v);
    const camberZ = Math.sin(u * Math.PI) * 0.042 - v * 0.025;
    wingPosAttr.setZ(i, wingPosAttr.getZ(i) + camberZ);
  }
  wingPosAttr.needsUpdate = true;
  wingMembraneLeftGeo.computeVertexNormals();
  const wingMembraneRightGeo = mirrorGeometryX(wingMembraneLeftGeo);

  const leadingSparCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(-0.20, 0.25, -0.02),
    new THREE.Vector3(-0.44, 0.42, -0.05),
    new THREE.Vector3(-0.67, 0.57, -0.08),
  ]);
  const leadingSparLeftGeo = buildSculptedTube(
    leadingSparCurve,
    (t) => {
      const r = 0.024 * (1 - t * 0.78) + 0.005;
      return [r, r];
    },
    14,
    8,
    false
  );
  const leadingSparRightGeo = mirrorGeometryX(leadingSparLeftGeo);

  // 6. Sculpted Feline Limbs (Tapered Upper + Digitigrade Hind Lower)
  const frontUpperCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.015, 0),
    new THREE.Vector3(0, -0.045, 0.005),
    new THREE.Vector3(0, -0.098, 0),
  ]);
  const frontUpperLimbGeo = buildSculptedTube(
    frontUpperCurve,
    (t) => {
      const r = 0.078 * (1 - t * 0.16);
      return [r * 0.96, r * 1.02];
    },
    8,
    14,
    false
  );

  const hindUpperCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.02, 0),
    new THREE.Vector3(0, -0.042, 0.008),
    new THREE.Vector3(0, -0.098, -0.006),
  ]);
  const hindUpperLimbGeo = buildSculptedTube(
    hindUpperCurve,
    (t) => {
      const bulge = Math.sin(t * Math.PI) * 0.012;
      const r = 0.088 * (1 - t * 0.24) + bulge;
      return [r * 0.94, r * 1.12];
    },
    8,
    14,
    false
  );

  const hindLowerCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.0, 0),
    new THREE.Vector3(0, -0.044, -0.018),
    new THREE.Vector3(0, -0.094, 0.014),
  ]);
  const hindLowerLimbGeo = buildSculptedTube(
    hindLowerCurve,
    (t) => {
      const r = 0.068 * (1 - t * 0.08);
      return [r * 0.96, r * 1.04];
    },
    8,
    14,
    false
  );

  // 7. Curved Eye Discs, Eyelashes, Cheek Stripes & 3D Whiskers
  const eyeScleraGeo = createCurvedDiscGeometry(0.076, 28, 0.42);
  const eyeIrisGeo = createCurvedDiscGeometry(0.076, 28, 0.42);
  const eyePupilGeo = createCurvedDiscGeometry(0.033, 20, 0.42);
  const eyeEyeshadowGeo = createCurvedDiscGeometry(0.088, 20, 0.44);

  const lashCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.078, 0.012, 0.006),
    new THREE.Vector3(-0.032, 0.068, 0.018),
    new THREE.Vector3(0.035, 0.068, 0.014),
    new THREE.Vector3(0.086, 0.026, -0.004),
    new THREE.Vector3(0.118, 0.058, -0.018),
  ]);
  const rightEyelashGeo = buildSculptedTube(
    lashCurve,
    (t) => {
      const r = 0.014 * Math.sin(Math.min(1, t * 0.92 + 0.1) * Math.PI) + (t > 0.72 ? 0.004 : 0.003);
      return [r, r * 0.7];
    },
    14,
    8,
    false
  );
  const leftEyelashGeo = mirrorGeometryX(rightEyelashGeo);

  const cheekStripeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(-0.042, -0.012, -0.012),
    new THREE.Vector3(-0.085, -0.032, -0.036),
  ]);
  const cheekStripeLeftGeo = buildSculptedTube(
    cheekStripeCurve,
    (t) => {
      const r = 0.0075 * (1 - t * 0.85) + 0.0015;
      return [r, r * 0.65];
    },
    8,
    6,
    false
  );
  const cheekStripeRightGeo = mirrorGeometryX(cheekStripeLeftGeo);

  // 3 Delicate 3D Whisker Strands (Left + Mirrored Right)
  const whiskerSpecs = [
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.012, 0),
      new THREE.Vector3(-0.065, 0.026, -0.012),
      new THREE.Vector3(-0.138, 0.024, -0.038),
    ]),
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.0, 0),
      new THREE.Vector3(-0.074, -0.004, -0.014),
      new THREE.Vector3(-0.155, -0.02, -0.044),
    ]),
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.012, 0),
      new THREE.Vector3(-0.062, -0.026, -0.014),
      new THREE.Vector3(-0.128, -0.048, -0.04),
    ]),
  ];
  const whiskerLeftGeos = whiskerSpecs.map((c) =>
    buildSculptedTube(
      c,
      (t) => {
        const r = 0.0038 * (1 - t * 0.82) + 0.0006;
        return [r, r];
      },
      8,
      5,
      false
    )
  );
  const whiskerRightGeos = whiskerLeftGeos.map((g) => mirrorGeometryX(g));

  // 8. Crystals, Sparkles, Hearts, Butterflies & Spirit Orb
  const diamondCrystalGeo = new THREE.OctahedronGeometry(0.062, 0);
  const diamondEdgesGeo = new THREE.EdgesGeometry(diamondCrystalGeo, 15);

  const star4Shape = new THREE.Shape();
  star4Shape.moveTo(0, 0.055);
  star4Shape.quadraticCurveTo(0.01, 0.01, 0.055, 0);
  star4Shape.quadraticCurveTo(0.01, -0.01, 0, -0.055);
  star4Shape.quadraticCurveTo(-0.01, -0.01, -0.055, 0);
  star4Shape.quadraticCurveTo(-0.01, 0.01, 0, 0.055);
  const star4Geo = new THREE.ShapeGeometry(star4Shape, 6);

  const heartShape = new THREE.Shape();
  heartShape.moveTo(0, -0.028);
  heartShape.bezierCurveTo(0.028, -0.008, 0.036, 0.022, 0.018, 0.03);
  heartShape.bezierCurveTo(0.006, 0.034, 0, 0.024, 0, 0.018);
  heartShape.bezierCurveTo(0, 0.024, -0.006, 0.034, -0.018, 0.03);
  heartShape.bezierCurveTo(-0.036, 0.022, -0.028, -0.008, 0, -0.028);
  const heartGeo = new THREE.ExtrudeGeometry(heartShape, {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.003,
    bevelSegments: 2,
    curveSegments: 8,
  });
  heartGeo.center();

  const bflyWingShape = new THREE.Shape();
  bflyWingShape.moveTo(0, 0);
  bflyWingShape.quadraticCurveTo(0.048, 0.048, 0.062, 0.014);
  bflyWingShape.quadraticCurveTo(0.042, -0.01, 0.048, -0.034);
  bflyWingShape.quadraticCurveTo(0.02, -0.042, 0, -0.008);
  const butterflyWingGeo = new THREE.ShapeGeometry(bflyWingShape, 8);

  const woolRingOuterGeo = new THREE.TorusGeometry(0.068, 0.0065, 8, 28);
  const woolRingInnerGeo = new THREE.TorusGeometry(0.062, 0.0055, 8, 28);
  const spiritCoreGeo = new THREE.SphereGeometry(0.018, 10, 8);
  const spiritHaloGeo = new THREE.SphereGeometry(0.046, 12, 10);

  return {
    catHeadGeo,
    thoraxGeo,
    pelvisGeo,
    waistBridgeGeo,
    catNoseGeo,
    tailSeg0Geo,
    tailSeg1Geo,
    tailSeg2Geo,
    tailPivot1: [tailPivot1Vec.x, tailPivot1Vec.y, tailPivot1Vec.z] as [number, number, number],
    tailPivot2Rel: [
      tailPivot2Vec.x - tailPivot1Vec.x,
      tailPivot2Vec.y - tailPivot1Vec.y,
      tailPivot2Vec.z - tailPivot1Vec.z,
    ] as [number, number, number],
    earShellLeftGeo,
    earShellRightGeo,
    innerEarLeftGeo,
    innerEarRightGeo,
    furLockGeo,
    hornRightGeo,
    hornLeftGeo,
    wingMembraneLeftGeo,
    wingMembraneRightGeo,
    leadingSparLeftGeo,
    leadingSparRightGeo,
    frontUpperLimbGeo,
    hindUpperLimbGeo,
    hindLowerLimbGeo,
    eyeScleraGeo,
    eyeIrisGeo,
    eyePupilGeo,
    eyeEyeshadowGeo,
    rightEyelashGeo,
    leftEyelashGeo,
    cheekStripeLeftGeo,
    cheekStripeRightGeo,
    whiskerLeftGeos,
    whiskerRightGeos,
    diamondCrystalGeo,
    diamondEdgesGeo,
    star4Geo,
    heartGeo,
    butterflyWingGeo,
    woolRingOuterGeo,
    woolRingInnerGeo,
    spiritCoreGeo,
    spiritHaloGeo,
  };
}
