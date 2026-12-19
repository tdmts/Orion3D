/**
 * Herbruikbare glTF 2.0 (.glb) bouwbibliotheek voor Orion3D.
 *
 * Conventies:
 * - Alle maten in generators worden in millimeters (mm) opgegeven.
 * - Geexporteerde .glb bestanden volgen strikt de glTF 2.0 specificatie:
 *   1 eenheid = 1 meter, Y-as omhoog, rechtshandig assenstelsel.
 */

import { Document, NodeIO } from '@gltf-transform/core';
import { Resvg } from '@resvg/resvg-js';

export const MM = 0.001;

/**
 * Genereer een vloeiende 2D-contour met afgeronde hoeken (fillets) uit een lijst hoekpunten [[u, v], ...].
 * Punten worden in tegenwijzerzin (CCW) opgegeven in millimeters.
 * Elke hoek kan optioneel een eigen straal krijgen via [u, v, radius], anders defaultRadius.
 */
export function roundedPolygonPoints(corners, defaultRadius = 1.5, arcSegments = 6) {
  const n = corners.length;
  const result = [];
  for (let i = 0; i < n; i++) {
    const prev = corners[(i - 1 + n) % n];
    const curr = corners[i];
    const next = corners[(i + 1) % n];
    const rReq = curr[2] !== undefined ? curr[2] : defaultRadius;

    const v1x = prev[0] - curr[0];
    const v1y = prev[1] - curr[1];
    const v2x = next[0] - curr[0];
    const v2y = next[1] - curr[1];
    const len1 = Math.hypot(v1x, v1y);
    const len2 = Math.hypot(v2x, v2y);

    if (rReq <= 0.01 || len1 < 1e-4 || len2 < 1e-4) {
      result.push([curr[0], curr[1]]);
      continue;
    }

    const u1x = v1x / len1, u1y = v1y / len1;
    const u2x = v2x / len2, u2y = v2y / len2;
    const dot = Math.max(-0.9999, Math.min(0.9999, u1x * u2x + u1y * u2y));
    const angle = Math.acos(dot);
    const halfAngle = angle / 2;
    const tanHalf = Math.tan(halfAngle);
    if (tanHalf < 1e-4) {
      result.push([curr[0], curr[1]]);
      continue;
    }

    const maxOffset = Math.min(len1, len2) * 0.45;
    const offset = Math.min(rReq / tanHalf, maxOffset);
    const r = offset * tanHalf;

    // Start- en eindpunt van de boog
    const p1x = curr[0] + u1x * offset;
    const p1y = curr[1] + u1y * offset;
    const p2x = curr[0] + u2x * offset;
    const p2y = curr[1] + u2y * offset;

    // Middelpunt van de afrondingsboog langs de bissectrice
    const bx = u1x + u2x;
    const by = u1y + u2y;
    const bLen = Math.hypot(bx, by) || 1;
    const centerDist = r / Math.sin(halfAngle);
    const cx = curr[0] + (bx / bLen) * centerDist;
    const cy = curr[1] + (by / bLen) * centerDist;

    let a1 = Math.atan2(p1y - cy, p1x - cx);
    let a2 = Math.atan2(p2y - cy, p2x - cx);
    // Kies de kortste boogrichting
    let diff = a2 - a1;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;

    for (let s = 0; s <= arcSegments; s++) {
      const a = a1 + (diff * s) / arcSegments;
      result.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
  }
  return result;
}

/**
 * Genereer een naar binnen of buiten verschoven contour (offset in mm, negatief = naar binnen)
 * voor een gesloten CCW 2D-contour met gelijke puntentelling (ideaal voor holle kragen).
 */
export function offsetContour(points, offsetMm) {
  const n = points.length;
  const out = [];
  for (let i = 0; i < n; i++) {
    const prev = points[(i - 1 + n) % n];
    const curr = points[i];
    const next = points[(i + 1) % n];

    const e1x = curr[0] - prev[0], e1y = curr[1] - prev[1];
    const e2x = next[0] - curr[0], e2y = next[1] - curr[1];
    const l1 = Math.hypot(e1x, e1y) || 1;
    const l2 = Math.hypot(e2x, e2y) || 1;

    // Buitenwaartse normaal voor CCW-polygoon in (u, v) is (ey, -ex)
    const n1x = e1y / l1, n1y = -e1x / l1;
    const n2x = e2y / l2, n2y = -e2x / l2;
    let nx = n1x + n2x;
    let ny = n1y + n2y;
    const nLen = Math.hypot(nx, ny) || 1;
    nx /= nLen;
    ny /= nLen;

    const denom = Math.max(0.45, nx * n1x + ny * n1y);
    const scale = offsetMm / denom;
    out.push([curr[0] + nx * scale, curr[1] + ny * scale]);
  }
  return out;
}

/**
 * Converteer Euler-hoeken (XYZ, graden) naar een eenheidsquaternion [x, y, z, w].
 */
export function eulerDegToQuat(rxDeg = 0, ryDeg = 0, rzDeg = 0) {
  const rx = (rxDeg * Math.PI) / 360;
  const ry = (ryDeg * Math.PI) / 360;
  const rz = (rzDeg * Math.PI) / 360;
  const cx = Math.cos(rx), sx = Math.sin(rx);
  const cy = Math.cos(ry), sy = Math.sin(ry);
  const cz = Math.cos(rz), sz = Math.sin(rz);
  return [
    sx * cy * cz + cx * sy * sz,
    cx * sy * cz - sx * cy * sz,
    cx * cy * sz + sx * sy * cz,
    cx * cy * cz - sx * sy * sz
  ];
}

/**
 * Converteer een SVG-string naar een PNG Uint8Array voor glTF PBR-textures.
 */
export function svgToPng(svgString, widthPx) {
  const resvg = new Resvg(svgString, {
    fitTo: widthPx ? { mode: 'width', value: widthPx } : { mode: 'original' },
    font: {
      loadSystemFonts: true,
      defaultFontFamily: 'Arial'
    }
  });
  const rendered = resvg.render();
  return new Uint8Array(rendered.asPng());
}

/**
 * Eenvoudige wrapper rond @gltf-transform/core om procedurele onderdelen in mm op te bouwen.
 */
export class GltfPartBuilder {
  constructor(partName) {
    this.doc = new Document();
    this.buffer = this.doc.createBuffer();
    this.scene = this.doc.createScene(partName);
    this.root = this.doc.createNode(partName);
    this.scene.addChild(this.root);
    this.materials = new Map();
    this._meshCounter = 0;
  }

  /**
   * Maak of hergebruik een PBR-materiaal.
   */
  material(name, { color = [0.5, 0.5, 0.5, 1], metallic = 0.0, roughness = 0.6, doubleSided = false, pngBuffer = null } = {}) {
    if (this.materials.has(name)) return this.materials.get(name);
    const mat = this.doc
      .createMaterial(name)
      .setBaseColorFactor(color)
      .setMetallicFactor(metallic)
      .setRoughnessFactor(roughness)
      .setDoubleSided(doubleSided);

    if (pngBuffer) {
      const tex = this.doc
        .createTexture(`${name}_tex`)
        .setImage(pngBuffer)
        .setMimeType('image/png');
      mat.setBaseColorTexture(tex);
    }
    this.materials.set(name, mat);
    return mat;
  }

  /**
   * Voeg een lege glTF-node toe (voor groepen, mount_*, port_*, latch_*, inspect_*, anchor_*).
   */
  addNode(name, { pos = [0, 0, 0], rotDeg = [0, 0, 0], parent = this.root } = {}) {
    const node = this.doc
      .createNode(name)
      .setTranslation([pos[0] * MM, pos[1] * MM, pos[2] * MM]);
    if (rotDeg[0] || rotDeg[1] || rotDeg[2]) {
      node.setRotation(eulerDegToQuat(rotDeg[0], rotDeg[1], rotDeg[2]));
    }
    parent.addChild(node);
    return node;
  }

  /**
   * Voeg een balk toe (maten in mm, positie in mm t.o.v. parent, gecentreerd op pos).
   * Ondersteunt optioneel aparte materialen per zijde (top, bottom, front, back, left, right).
   */
  addBox({
    name,
    size,
    pos = [0, 0, 0],
    rotDeg = [0, 0, 0],
    mat,
    faceMats = null,
    parent = this.root
  }) {
    const [wMm, hMm, dMm] = size;
    const hw = (wMm * MM) / 2;
    const hh = (hMm * MM) / 2;
    const hd = (dMm * MM) / 2;

    const faces = [
      {
        key: 'top',
        normal: [0, 1, 0],
        verts: [
          [-hw, hh, -hd],
          [-hw, hh, hd],
          [hw, hh, hd],
          [hw, hh, -hd]
        ]
      },
      {
        key: 'bottom',
        normal: [0, -1, 0],
        verts: [
          [-hw, -hh, hd],
          [-hw, -hh, -hd],
          [hw, -hh, -hd],
          [hw, -hh, hd]
        ]
      },
      {
        key: 'front',
        normal: [0, 0, 1],
        verts: [
          [-hw, hh, hd],
          [-hw, -hh, hd],
          [hw, -hh, hd],
          [hw, hh, hd]
        ]
      },
      {
        key: 'back',
        normal: [0, 0, -1],
        verts: [
          [hw, hh, -hd],
          [hw, -hh, -hd],
          [-hw, -hh, -hd],
          [-hw, hh, -hd]
        ]
      },
      {
        key: 'right',
        normal: [1, 0, 0],
        verts: [
          [hw, hh, hd],
          [hw, -hh, hd],
          [hw, -hh, -hd],
          [hw, hh, -hd]
        ]
      },
      {
        key: 'left',
        normal: [-1, 0, 0],
        verts: [
          [-hw, hh, -hd],
          [-hw, -hh, -hd],
          [-hw, -hh, hd],
          [-hw, hh, hd]
        ]
      }
    ];

    const meshName = name || `box_${++this._meshCounter}`;
    const mesh = this.doc.createMesh(meshName);

    // Groepeer vlakken per materiaal om het aantal draw calls laag te houden
    const byMat = new Map();
    for (const face of faces) {
      const m = (faceMats && faceMats[face.key]) || mat;
      if (!byMat.has(m)) byMat.set(m, []);
      byMat.get(m).push(face);
    }

    for (const [m, group] of byMat.entries()) {
      const positions = [];
      const normals = [];
      const uvs = [];
      const indices = [];
      let base = 0;

      for (const f of group) {
        for (const v of f.verts) {
          positions.push(v[0], v[1], v[2]);
          normals.push(f.normal[0], f.normal[1], f.normal[2]);
        }
        uvs.push(0, 0, 0, 1, 1, 1, 1, 0);
        indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
        base += 4;
      }

      const prim = this.doc
        .createPrimitive()
        .setAttribute(
          'POSITION',
          this.doc.createAccessor().setType('VEC3').setArray(new Float32Array(positions)).setBuffer(this.buffer)
        )
        .setAttribute(
          'NORMAL',
          this.doc.createAccessor().setType('VEC3').setArray(new Float32Array(normals)).setBuffer(this.buffer)
        )
        .setAttribute(
          'TEXCOORD_0',
          this.doc.createAccessor().setType('VEC2').setArray(new Float32Array(uvs)).setBuffer(this.buffer)
        )
        .setIndices(
          this.doc.createAccessor().setType('SCALAR').setArray(new Uint16Array(indices)).setBuffer(this.buffer)
        )
        .setMaterial(m);

      mesh.addPrimitive(prim);
    }

    const node = this.doc
      .createNode(meshName)
      .setMesh(mesh)
      .setTranslation([pos[0] * MM, pos[1] * MM, pos[2] * MM]);
    if (rotDeg[0] || rotDeg[1] || rotDeg[2]) {
      node.setRotation(eulerDegToQuat(rotDeg[0], rotDeg[1], rotDeg[2]));
    }
    parent.addChild(node);
    return node;
  }

  /**
   * Voeg een cilinder toe langs de Y-as (maten in mm, gecentreerd op pos).
   */
  addCylinder({
    name,
    radiusTop,
    radiusBottom = radiusTop,
    height,
    segments = 24,
    pos = [0, 0, 0],
    rotDeg = [0, 0, 0],
    mat,
    topMat = null,
    parent = this.root
  }) {
    const rT = radiusTop * MM;
    const rB = radiusBottom * MM;
    const hh = (height * MM) / 2;

    const meshName = name || `cyl_${++this._meshCounter}`;
    const mesh = this.doc.createMesh(meshName);

    // Zijwand + onderkant
    const sidePos = [];
    const sideNorm = [];
    const sideUv = [];
    const sideIdx = [];

    const slope = (rB - rT) / (height * MM);
    for (let i = 0; i <= segments; i++) {
      const u = i / segments;
      const theta = u * Math.PI * 2;
      const cos = Math.cos(theta);
      const sin = Math.sin(theta);
      const nx = cos;
      const ny = slope;
      const nz = sin;
      const len = Math.hypot(nx, ny, nz) || 1;

      // Top ring
      sidePos.push(rT * cos, hh, rT * sin);
      sideNorm.push(nx / len, ny / len, nz / len);
      sideUv.push(u, 0);

      // Bottom ring
      sidePos.push(rB * cos, -hh, rB * sin);
      sideNorm.push(nx / len, ny / len, nz / len);
      sideUv.push(u, 1);
    }

    for (let i = 0; i < segments; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      sideIdx.push(a, c, b, b, c, d);
    }

    // Onderkant
    const botCenterIdx = sidePos.length / 3;
    sidePos.push(0, -hh, 0);
    sideNorm.push(0, -1, 0);
    sideUv.push(0.5, 0.5);
    const botRingStart = botCenterIdx + 1;
    for (let i = 0; i <= segments; i++) {
      const theta = (i / segments) * Math.PI * 2;
      const cos = Math.cos(theta);
      const sin = Math.sin(theta);
      sidePos.push(rB * cos, -hh, rB * sin);
      sideNorm.push(0, -1, 0);
      sideUv.push(0.5 + 0.5 * cos, 0.5 + 0.5 * sin);
    }
    for (let i = 0; i < segments; i++) {
      sideIdx.push(botCenterIdx, botRingStart + i, botRingStart + i + 1);
    }

    const addCapTop = (targetPos, targetNorm, targetUv, targetIdx) => {
      const topCenter = targetPos.length / 3;
      targetPos.push(0, hh, 0);
      targetNorm.push(0, 1, 0);
      targetUv.push(0.5, 0.5);
      const ringStart = topCenter + 1;
      for (let i = 0; i <= segments; i++) {
        const theta = (i / segments) * Math.PI * 2;
        const cos = Math.cos(theta);
        const sin = Math.sin(theta);
        targetPos.push(rT * cos, hh, rT * sin);
        targetNorm.push(0, 1, 0);
        targetUv.push(0.5 + 0.5 * cos, 0.5 + 0.5 * sin);
      }
      for (let i = 0; i < segments; i++) {
        targetIdx.push(topCenter, ringStart + i + 1, ringStart + i);
      }
    };

    if (!topMat || topMat === mat) {
      addCapTop(sidePos, sideNorm, sideUv, sideIdx);
    }

    const sidePrim = this.doc
      .createPrimitive()
      .setAttribute(
        'POSITION',
        this.doc.createAccessor().setType('VEC3').setArray(new Float32Array(sidePos)).setBuffer(this.buffer)
      )
      .setAttribute(
        'NORMAL',
        this.doc.createAccessor().setType('VEC3').setArray(new Float32Array(sideNorm)).setBuffer(this.buffer)
      )
      .setAttribute(
        'TEXCOORD_0',
        this.doc.createAccessor().setType('VEC2').setArray(new Float32Array(sideUv)).setBuffer(this.buffer)
      )
      .setIndices(
        this.doc.createAccessor().setType('SCALAR').setArray(new Uint16Array(sideIdx)).setBuffer(this.buffer)
      )
      .setMaterial(mat);
    mesh.addPrimitive(sidePrim);

    if (topMat && topMat !== mat) {
      const tPos = [];
      const tNorm = [];
      const tUv = [];
      const tIdx = [];
      addCapTop(tPos, tNorm, tUv, tIdx);
      const topPrim = this.doc
        .createPrimitive()
        .setAttribute(
          'POSITION',
          this.doc.createAccessor().setType('VEC3').setArray(new Float32Array(tPos)).setBuffer(this.buffer)
        )
        .setAttribute(
          'NORMAL',
          this.doc.createAccessor().setType('VEC3').setArray(new Float32Array(tNorm)).setBuffer(this.buffer)
        )
        .setAttribute(
          'TEXCOORD_0',
          this.doc.createAccessor().setType('VEC2').setArray(new Float32Array(tUv)).setBuffer(this.buffer)
        )
        .setIndices(
          this.doc.createAccessor().setType('SCALAR').setArray(new Uint16Array(tIdx)).setBuffer(this.buffer)
        )
        .setMaterial(topMat);
      mesh.addPrimitive(topPrim);
    }

    const node = this.doc
      .createNode(meshName)
      .setMesh(mesh)
      .setTranslation([pos[0] * MM, pos[1] * MM, pos[2] * MM]);
    if (rotDeg[0] || rotDeg[1] || rotDeg[2]) {
      node.setRotation(eulerDegToQuat(rotDeg[0], rotDeg[1], rotDeg[2]));
    }
    parent.addChild(node);
    return node;
  }

  /**
   * Extrudeer een gesloten, convexe/stervormige 2D-contour (in Z,Y millimeters, CCW)
   * langs de X-as over 'depth' mm (gecentreerd op pos).
   * - Voorvlak (x = -depth/2) kijkt naar -X met ongespiegelde UV-mapping (u = links->rechts langs +Z, v = boven->onder langs -Y).
   * - Zijkanten krijgen vloeiende per-vertex normalen zodat afgeronde hoeken glad schaduwen.
   */
  addExtrudedProfile({
    name,
    pointsZY,
    depth,
    pos = [0, 0, 0],
    rotDeg = [0, 0, 0],
    mat,
    frontMat = null,
    parent = this.root
  }) {
    const n = pointsZY.length;
    const hd = (depth * MM) / 2;
    const pts = pointsZY.map(([z, y]) => [z * MM, y * MM]);

    // Bounding box + zwaartepunt voor UV's en waaiertriangulatie
    let zMin = Infinity, zMax = -Infinity, yMin = Infinity, yMax = -Infinity;
    let cz = 0, cy = 0;
    for (const [z, y] of pts) {
      if (z < zMin) zMin = z;
      if (z > zMax) zMax = z;
      if (y < yMin) yMin = y;
      if (y > yMax) yMax = y;
      cz += z;
      cy += y;
    }
    cz /= n;
    cy /= n;
    const spanZ = zMax - zMin || 1;
    const spanY = yMax - yMin || 1;

    const meshName = name || `extrude_${++this._meshCounter}`;
    const mesh = this.doc.createMesh(meshName);

    // 1. Vloeiende zijwand + achtervlak (met hoofd-materiaal)
    const sPos = [], sNorm = [], sUv = [], sIdx = [];

    // Per-vertex gemiddelde zijwandnormaal in 3D: (0, -dz, +dy)
    const vNorms = pts.map((_, i) => {
      const pPrev = pts[(i - 1 + n) % n];
      const pCurr = pts[i];
      const pNext = pts[(i + 1) % n];
      const dz1 = pCurr[0] - pPrev[0], dy1 = pCurr[1] - pPrev[1];
      const dz2 = pNext[0] - pCurr[0], dy2 = pNext[1] - pCurr[1];
      const l1 = Math.hypot(dz1, dy1) || 1;
      const l2 = Math.hypot(dz2, dy2) || 1;
      const ny = -dz1 / l1 - dz2 / l2;
      const nz = dy1 / l1 + dy2 / l2;
      const nl = Math.hypot(ny, nz) || 1;
      return [0, ny / nl, nz / nl];
    });

    for (let i = 0; i <= n; i++) {
      const idx = i % n;
      const [z, y] = pts[idx];
      const [nx, ny, nz] = vNorms[idx];
      const u = i / n;
      // Front ring (-hd)
      sPos.push(-hd, y, z);
      sNorm.push(nx, ny, nz);
      sUv.push(u, 0);
      // Back ring (+hd)
      sPos.push(hd, y, z);
      sNorm.push(nx, ny, nz);
      sUv.push(u, 1);
    }
    for (let i = 0; i < n; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      sIdx.push(a, b, d, a, d, c);
    }

    // Achtervlak (+X, normaal [+1, 0, 0])
    const backCenter = sPos.length / 3;
    sPos.push(hd, cy, cz);
    sNorm.push(1, 0, 0);
    sUv.push(0.5, 0.5);
    const backStart = backCenter + 1;
    for (let i = 0; i < n; i++) {
      const [z, y] = pts[i];
      sPos.push(hd, y, z);
      sNorm.push(1, 0, 0);
      sUv.push((z - zMin) / spanZ, (yMax - y) / spanY);
    }
    for (let i = 0; i < n; i++) {
      sIdx.push(backCenter, backStart + ((i + 1) % n), backStart + i);
    }

    // Voorvlak (-X, normaal [-1, 0, 0])
    const addFrontCap = (pArr, nArr, uvArr, iArr) => {
      const fc = pArr.length / 3;
      pArr.push(-hd, cy, cz);
      nArr.push(-1, 0, 0);
      uvArr.push((cz - zMin) / spanZ, (yMax - cy) / spanY);
      const fs = fc + 1;
      for (let i = 0; i < n; i++) {
        const [z, y] = pts[i];
        pArr.push(-hd, y, z);
        nArr.push(-1, 0, 0);
        uvArr.push((z - zMin) / spanZ, (yMax - y) / spanY);
      }
      for (let i = 0; i < n; i++) {
        iArr.push(fc, fs + i, fs + ((i + 1) % n));
      }
    };

    if (!frontMat || frontMat === mat) {
      addFrontCap(sPos, sNorm, sUv, sIdx);
    }

    mesh.addPrimitive(
      this.doc
        .createPrimitive()
        .setAttribute('POSITION', this.doc.createAccessor().setType('VEC3').setArray(new Float32Array(sPos)).setBuffer(this.buffer))
        .setAttribute('NORMAL', this.doc.createAccessor().setType('VEC3').setArray(new Float32Array(sNorm)).setBuffer(this.buffer))
        .setAttribute('TEXCOORD_0', this.doc.createAccessor().setType('VEC2').setArray(new Float32Array(sUv)).setBuffer(this.buffer))
        .setIndices(this.doc.createAccessor().setType('SCALAR').setArray(new Uint16Array(sIdx)).setBuffer(this.buffer))
        .setMaterial(mat)
    );

    if (frontMat && frontMat !== mat) {
      const fPos = [], fNorm = [], fUv = [], fIdx = [];
      addFrontCap(fPos, fNorm, fUv, fIdx);
      mesh.addPrimitive(
        this.doc
          .createPrimitive()
          .setAttribute('POSITION', this.doc.createAccessor().setType('VEC3').setArray(new Float32Array(fPos)).setBuffer(this.buffer))
          .setAttribute('NORMAL', this.doc.createAccessor().setType('VEC3').setArray(new Float32Array(fNorm)).setBuffer(this.buffer))
          .setAttribute('TEXCOORD_0', this.doc.createAccessor().setType('VEC2').setArray(new Float32Array(fUv)).setBuffer(this.buffer))
          .setIndices(this.doc.createAccessor().setType('SCALAR').setArray(new Uint16Array(fIdx)).setBuffer(this.buffer))
          .setMaterial(frontMat)
      );
    }

    const node = this.doc
      .createNode(meshName)
      .setMesh(mesh)
      .setTranslation([pos[0] * MM, pos[1] * MM, pos[2] * MM]);
    if (rotDeg[0] || rotDeg[1] || rotDeg[2]) {
      node.setRotation(eulerDegToQuat(rotDeg[0], rotDeg[1], rotDeg[2]));
    }
    parent.addChild(node);
    return node;
  }

  /**
   * Extrudeer een holle gesloten kraag/mantel (bv. metalen VGA D-SUB kraag, DVI kraag of HDMI shell)
   * tussen een buiten- en binnencontour (beide CCW in Z,Y millimeters, gelijke lengte) langs de X-as.
   */
  addExtrudedShell({
    name,
    outerZY,
    innerZY,
    depth,
    pos = [0, 0, 0],
    rotDeg = [0, 0, 0],
    mat,
    parent = this.root
  }) {
    const n = outerZY.length;
    const hd = (depth * MM) / 2;
    const outPts = outerZY.map(([z, y]) => [z * MM, y * MM]);
    const inPts = innerZY.map(([z, y]) => [z * MM, y * MM]);

    const positions = [];
    const normals = [];
    const uvs = [];
    const indices = [];

    const calcSmoothNormals = (pts, sign) =>
      pts.map((_, i) => {
        const pPrev = pts[(i - 1 + n) % n];
        const pCurr = pts[i];
        const pNext = pts[(i + 1) % n];
        const dz1 = pCurr[0] - pPrev[0], dy1 = pCurr[1] - pPrev[1];
        const dz2 = pNext[0] - pCurr[0], dy2 = pNext[1] - pCurr[1];
        const l1 = Math.hypot(dz1, dy1) || 1;
        const l2 = Math.hypot(dz2, dy2) || 1;
        const ny = (-dz1 / l1 - dz2 / l2) * sign;
        const nz = (dy1 / l1 + dy2 / l2) * sign;
        const nl = Math.hypot(ny, nz) || 1;
        return [0, ny / nl, nz / nl];
      });

    const outN = calcSmoothNormals(outPts, 1);
    const inN = calcSmoothNormals(inPts, -1);

    // 1. Buitenwand
    const baseOuter = positions.length / 3;
    for (let i = 0; i <= n; i++) {
      const idx = i % n;
      const [z, y] = outPts[idx];
      const [nx, ny, nz] = outN[idx];
      positions.push(-hd, y, z, hd, y, z);
      normals.push(nx, ny, nz, nx, ny, nz);
      uvs.push(i / n, 0, i / n, 1);
    }
    for (let i = 0; i < n; i++) {
      const a = baseOuter + i * 2;
      indices.push(a, a + 1, a + 3, a, a + 3, a + 2);
    }

    // 2. Binnenwand (omgekeerde winding)
    const baseInner = positions.length / 3;
    for (let i = 0; i <= n; i++) {
      const idx = i % n;
      const [z, y] = inPts[idx];
      const [nx, ny, nz] = inN[idx];
      positions.push(-hd, y, z, hd, y, z);
      normals.push(nx, ny, nz, nx, ny, nz);
      uvs.push(i / n, 0, i / n, 1);
    }
    for (let i = 0; i < n; i++) {
      const a = baseInner + i * 2;
      indices.push(a, a + 3, a + 1, a, a + 2, a + 3);
    }

    // 3. Voorste rand (-X, normaal [-1, 0, 0])
    const baseFront = positions.length / 3;
    for (let i = 0; i <= n; i++) {
      const idx = i % n;
      const [oz, oy] = outPts[idx];
      const [iz, iy] = inPts[idx];
      positions.push(-hd, oy, oz, -hd, iy, iz);
      normals.push(-1, 0, 0, -1, 0, 0);
      uvs.push(i / n, 0, i / n, 1);
    }
    for (let i = 0; i < n; i++) {
      const a = baseFront + i * 2;
      indices.push(a, a + 2, a + 3, a, a + 3, a + 1);
    }

    // 4. Achterste rand (+X, normaal [+1, 0, 0])
    const baseBack = positions.length / 3;
    for (let i = 0; i <= n; i++) {
      const idx = i % n;
      const [oz, oy] = outPts[idx];
      const [iz, iy] = inPts[idx];
      positions.push(hd, oy, oz, hd, iy, iz);
      normals.push(1, 0, 0, 1, 0, 0);
      uvs.push(i / n, 0, i / n, 1);
    }
    for (let i = 0; i < n; i++) {
      const a = baseBack + i * 2;
      indices.push(a, a + 3, a + 2, a, a + 1, a + 3);
    }

    const meshName = name || `shell_${++this._meshCounter}`;
    const mesh = this.doc.createMesh(meshName);
    mesh.addPrimitive(
      this.doc
        .createPrimitive()
        .setAttribute('POSITION', this.doc.createAccessor().setType('VEC3').setArray(new Float32Array(positions)).setBuffer(this.buffer))
        .setAttribute('NORMAL', this.doc.createAccessor().setType('VEC3').setArray(new Float32Array(normals)).setBuffer(this.buffer))
        .setAttribute('TEXCOORD_0', this.doc.createAccessor().setType('VEC2').setArray(new Float32Array(uvs)).setBuffer(this.buffer))
        .setIndices(this.doc.createAccessor().setType('SCALAR').setArray(new Uint16Array(indices)).setBuffer(this.buffer))
        .setMaterial(mat)
    );

    const node = this.doc
      .createNode(meshName)
      .setMesh(mesh)
      .setTranslation([pos[0] * MM, pos[1] * MM, pos[2] * MM]);
    if (rotDeg[0] || rotDeg[1] || rotDeg[2]) {
      node.setRotation(eulerDegToQuat(rotDeg[0], rotDeg[1], rotDeg[2]));
    }
    parent.addChild(node);
    return node;
  }

  /**
   * Extrudeer een gesloten, convexe/stervormige 2D-contour (in X,Z millimeters, CCW gezien vanaf +Y)
   * langs de Y-as over 'height' mm (gecentreerd op pos).
   * - Bovenvlak (+Y) krijgt ongespiegelde UV-mapping (u langs +X, v langs +Z: bovenkant SVG bij -Z).
   * - Ondervlak (-Y) krijgt ongespiegelde UV-mapping bekeken van onderen (u langs -X, v langs +Z).
   * - Zijwanden krijgen vloeiende per-vertex normalen zodat afgeronde hoeken glad schaduwen.
   */
  addExtrudedProfileY({
    name,
    pointsXZ,
    height,
    pos = [0, 0, 0],
    rotDeg = [0, 0, 0],
    mat,
    topMat = null,
    bottomMat = null,
    parent = this.root
  }) {
    const n = pointsXZ.length;
    const hh = (height * MM) / 2;
    const pts = pointsXZ.map(([x, z]) => [x * MM, z * MM]);

    let xMin = Infinity, xMax = -Infinity, zMin = Infinity, zMax = -Infinity;
    let cx = 0, cz = 0;
    for (const [x, z] of pts) {
      if (x < xMin) xMin = x;
      if (x > xMax) xMax = x;
      if (z < zMin) zMin = z;
      if (z > zMax) zMax = z;
      cx += x;
      cz += z;
    }
    cx /= n;
    cz /= n;
    const spanX = xMax - xMin || 1;
    const spanZ = zMax - zMin || 1;

    const meshName = name || `extrude_y_${++this._meshCounter}`;
    const mesh = this.doc.createMesh(meshName);

    const buildPrim = (pArr, nArr, uvArr, iArr, material) =>
      this.doc
        .createPrimitive()
        .setAttribute('POSITION', this.doc.createAccessor().setType('VEC3').setArray(new Float32Array(pArr)).setBuffer(this.buffer))
        .setAttribute('NORMAL', this.doc.createAccessor().setType('VEC3').setArray(new Float32Array(nArr)).setBuffer(this.buffer))
        .setAttribute('TEXCOORD_0', this.doc.createAccessor().setType('VEC2').setArray(new Float32Array(uvArr)).setBuffer(this.buffer))
        .setIndices(this.doc.createAccessor().setType('SCALAR').setArray(new Uint16Array(iArr)).setBuffer(this.buffer))
        .setMaterial(material);

    // 1. Vloeiende zijwand (buitennormaal in (X,Z) voor CCW vanaf +Y is (-dz, 0, +dx))
    const sPos = [], sNorm = [], sUv = [], sIdx = [];
    const vNorms = pts.map((_, i) => {
      const pPrev = pts[(i - 1 + n) % n];
      const pCurr = pts[i];
      const pNext = pts[(i + 1) % n];
      const dx1 = pCurr[0] - pPrev[0], dz1 = pCurr[1] - pPrev[1];
      const dx2 = pNext[0] - pCurr[0], dz2 = pNext[1] - pCurr[1];
      const l1 = Math.hypot(dx1, dz1) || 1;
      const l2 = Math.hypot(dx2, dz2) || 1;
      const nx = -dz1 / l1 - dz2 / l2;
      const nz = dx1 / l1 + dx2 / l2;
      const nl = Math.hypot(nx, nz) || 1;
      return [nx / nl, 0, nz / nl];
    });

    for (let i = 0; i <= n; i++) {
      const idx = i % n;
      const [x, z] = pts[idx];
      const [nx, ny, nz] = vNorms[idx];
      const u = i / n;
      // Top ring (+hh)
      sPos.push(x, hh, z);
      sNorm.push(nx, ny, nz);
      sUv.push(u, 0);
      // Bottom ring (-hh)
      sPos.push(x, -hh, z);
      sNorm.push(nx, ny, nz);
      sUv.push(u, 1);
    }
    for (let i = 0; i < n; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      sIdx.push(a, b, d, a, d, c);
    }

    const addTopCap = (pArr, nArr, uvArr, iArr) => {
      const tc = pArr.length / 3;
      pArr.push(cx, hh, cz);
      nArr.push(0, 1, 0);
      uvArr.push((cx - xMin) / spanX, (cz - zMin) / spanZ);
      const ts = tc + 1;
      for (let i = 0; i < n; i++) {
        const [x, z] = pts[i];
        pArr.push(x, hh, z);
        nArr.push(0, 1, 0);
        uvArr.push((x - xMin) / spanX, (z - zMin) / spanZ);
      }
      for (let i = 0; i < n; i++) {
        iArr.push(tc, ts + i, ts + ((i + 1) % n));
      }
    };

    const addBottomCap = (pArr, nArr, uvArr, iArr) => {
      const bc = pArr.length / 3;
      pArr.push(cx, -hh, cz);
      nArr.push(0, -1, 0);
      uvArr.push((xMax - cx) / spanX, (cz - zMin) / spanZ);
      const bs = bc + 1;
      for (let i = 0; i < n; i++) {
        const [x, z] = pts[i];
        pArr.push(x, -hh, z);
        nArr.push(0, -1, 0);
        uvArr.push((xMax - x) / spanX, (z - zMin) / spanZ);
      }
      for (let i = 0; i < n; i++) {
        iArr.push(bc, bs + ((i + 1) % n), bs + i);
      }
    };

    if (!topMat || topMat === mat) addTopCap(sPos, sNorm, sUv, sIdx);
    if (!bottomMat || bottomMat === mat) addBottomCap(sPos, sNorm, sUv, sIdx);
    mesh.addPrimitive(buildPrim(sPos, sNorm, sUv, sIdx, mat));

    if (topMat && topMat !== mat) {
      const tPos = [], tNorm = [], tUv = [], tIdx = [];
      addTopCap(tPos, tNorm, tUv, tIdx);
      mesh.addPrimitive(buildPrim(tPos, tNorm, tUv, tIdx, topMat));
    }
    if (bottomMat && bottomMat !== mat) {
      const bPos = [], bNorm = [], bUv = [], bIdx = [];
      addBottomCap(bPos, bNorm, bUv, bIdx);
      mesh.addPrimitive(buildPrim(bPos, bNorm, bUv, bIdx, bottomMat));
    }

    const node = this.doc
      .createNode(meshName)
      .setMesh(mesh)
      .setTranslation([pos[0] * MM, pos[1] * MM, pos[2] * MM]);
    if (rotDeg[0] || rotDeg[1] || rotDeg[2]) {
      node.setRotation(eulerDegToQuat(rotDeg[0], rotDeg[1], rotDeg[2]));
    }
    parent.addChild(node);
    return node;
  }

  /**
   * Voeg een samengestelde custom mesh toe vanuit ruwe buffers (posities in meters, normalen, UV's, indices).
   * Ideaal voor geperforeerde honingraatpanelen, draadroosters en complexe CAD-structuren in één draw call.
   */
  addRawMesh({ name, positions, normals, uvs, indices, mat, pos = [0, 0, 0], rotDeg = [0, 0, 0], parent = this.root }) {
    const meshName = name || `raw_${++this._meshCounter}`;
    const mesh = this.doc.createMesh(meshName);
    const indexArray = positions.length / 3 > 65535 ? new Uint32Array(indices) : new Uint16Array(indices);
    mesh.addPrimitive(
      this.doc
        .createPrimitive()
        .setAttribute('POSITION', this.doc.createAccessor().setType('VEC3').setArray(new Float32Array(positions)).setBuffer(this.buffer))
        .setAttribute('NORMAL', this.doc.createAccessor().setType('VEC3').setArray(new Float32Array(normals)).setBuffer(this.buffer))
        .setAttribute('TEXCOORD_0', this.doc.createAccessor().setType('VEC2').setArray(new Float32Array(uvs)).setBuffer(this.buffer))
        .setIndices(this.doc.createAccessor().setType('SCALAR').setArray(indexArray).setBuffer(this.buffer))
        .setMaterial(mat)
    );
    const node = this.doc
      .createNode(meshName)
      .setMesh(mesh)
      .setTranslation([pos[0] * MM, pos[1] * MM, pos[2] * MM]);
    if (rotDeg[0] || rotDeg[1] || rotDeg[2]) {
      node.setRotation(eulerDegToQuat(rotDeg[0], rotDeg[1], rotDeg[2]));
    }
    parent.addChild(node);
    return node;
  }

  async writeGlb(filePath) {
    const io = new NodeIO();
    await io.write(filePath, this.doc);
  }
}
