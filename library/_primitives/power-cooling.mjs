/**
 * Herbruikbare voedings-, schakel- en koelingsbouwblokken (in millimeters):
 * - IEC 60320 C14 netentree (hol, afgeschuinde hoeken, 3 pinnen L/N/PE)
 * - I/O-tuimelschakelaar met witte O/I-opdruk
 * - Echte open 3D-honingraatventilatie (in 1 draw call via addRawMesh)
 * - 120 mm axiaalventilator met 7 gebogen bladen en optioneel zwart cirkelvormig draadrooster
 *
 * Gedeeld tussen ATX-voedingen, PC-behuizingen, netwerkswitches en industriële schakelkasten.
 */

import { MM, offsetContour, roundedPolygonPoints, svgToPng } from './gltf-builder.mjs';

/**
 * Helper: voeg een 3D-balk toe aan ruwe mesh-arrays (maten en posities in mm, gecentreerd op cx,cy,cz).
 */
function pushBoxToArrays(posArr, normArr, uvArr, idxArr, cx, cy, cz, w, h, d, rotZRad = 0) {
  const hw = w / 2;
  const hh = h / 2;
  const hd = d / 2;
  const c = Math.cos(rotZRad);
  const s = Math.sin(rotZRad);

  const tx = (x, y) => (cx + x * c - y * s) * MM;
  const ty = (x, y) => (cy + x * s + y * c) * MM;
  const tz = (z) => (cz + z) * MM;
  const nx = (x, y) => x * c - y * s;
  const ny = (x, y) => x * s + y * c;

  const faces = [
    { n: [0, 0, 1], v: [[-hw, hh, hd], [-hw, -hh, hd], [hw, -hh, hd], [hw, hh, hd]] },
    { n: [0, 0, -1], v: [[hw, hh, -hd], [hw, -hh, -hd], [-hw, -hh, -hd], [-hw, hh, -hd]] },
    { n: [1, 0, 0], v: [[hw, hh, hd], [hw, -hh, hd], [hw, -hh, -hd], [hw, hh, -hd]] },
    { n: [-1, 0, 0], v: [[-hw, hh, -hd], [-hw, -hh, -hd], [-hw, -hh, hd], [-hw, hh, hd]] },
    { n: [0, 1, 0], v: [[-hw, hh, -hd], [-hw, hh, hd], [hw, hh, hd], [hw, hh, -hd]] },
    { n: [0, -1, 0], v: [[-hw, -hh, hd], [-hw, -hh, -hd], [hw, -hh, -hd], [hw, -hh, hd]] }
  ];

  for (const f of faces) {
    const base = posArr.length / 3;
    const fnx = nx(f.n[0], f.n[1]);
    const fny = ny(f.n[0], f.n[1]);
    const fnz = f.n[2];
    for (const [vx, vy, vz] of f.v) {
      posArr.push(tx(vx, vy), ty(vx, vy), tz(vz));
      normArr.push(fnx, fny, fnz);
    }
    uvArr.push(0, 0, 0, 1, 1, 1, 1, 0);
    idxArr.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
}

/**
 * Herbruikbare IEC 60320 C14 netentree (3-pins apparatensteker voor 100-240 VAC).
 * Lokale oriëntatie: voorvlak kijkt naar -X (opening naar buiten langs -X),
 * breedte langs Z (27 mm binnenschacht, 48 mm met bevestigingsoortjes), hoogte langs Y (20 mm).
 */
export function addIecC14Inlet(b, mats, { name = 'iec_c14', pos = [0, 0, 0], rotDeg = [0, 0, 0], parent = b.root }) {
  const group = b.addNode(name, { pos, rotDeg, parent });
  const darkCavity = b.material('mat_iec_cavity', {
    color: [0.03, 0.032, 0.038, 1],
    metallic: 0.05,
    roughness: 0.85
  });
  const bodyBlack = b.material('mat_iec_body', {
    color: [0.09, 0.095, 0.11, 1],
    metallic: 0.06,
    roughness: 0.48
  });

  // Afgeronde holle buitenflens met bevestigingsoortjes links/rechts (langs Z) — uitsparing in midden zodat C14 echt hol is!
  const flangeOuter = roundedPolygonPoints(
    [
      [-23.5, -5.5, 4.5],
      [-16.0, -11.8, 3.0],
      [16.0, -11.8, 3.0],
      [23.5, -5.5, 4.5],
      [23.5, 5.5, 4.5],
      [16.0, 11.8, 3.0],
      [-16.0, 11.8, 3.0],
      [-23.5, 5.5, 4.5]
    ],
    3.0,
    5
  );
  // Echte holle C14-buitenmantel met karakteristieke afgeschuinde bovenhoeken (beveled top corners)
  const c14Outer = roundedPolygonPoints(
    [
      [-13.8, -9.8, 1.4],
      [13.8, -9.8, 1.4],
      [13.8, 4.2, 1.2],
      [8.4, 9.8, 1.2],
      [-8.4, 9.8, 1.2],
      [-13.8, 4.2, 1.2]
    ],
    1.2,
    4
  );
  const c14Inner = offsetContour(c14Outer, -2.0);
  // Buitenflens als holle kraag rondom de C14-opening (gebruikt 2 afgeronde oortjes links/rechts + omlijsting)
  b.addExtrudedShell({
    name: `${name}_flange_ring`,
    outerZY: offsetContour(c14Outer, 2.2),
    innerZY: c14Inner,
    depth: 2.6,
    pos: [-1.0, 0, 0],
    mat: bodyBlack,
    parent: group
  });
  for (const side of [-1, 1]) {
    b.addCylinder({
      radiusTop: 6.4,
      radiusBottom: 6.4,
      height: 2.6,
      segments: 16,
      pos: [-1.0, 0, side * 18.2],
      rotDeg: [0, 0, 90],
      mat: bodyBlack,
      parent: group
    });
    b.addBox({
      size: [2.6, 12.6, 6.0],
      pos: [-1.0, 0, side * 14.8],
      mat: bodyBlack,
      parent: group
    });
  }

  // 2 kleine verzonken montagevijsjes op de oortjes
  for (const sz of [-19.2, 19.2]) {
    b.addCylinder({
      radiusTop: 1.9,
      radiusBottom: 1.9,
      height: 1.2,
      segments: 12,
      pos: [-2.4, 0, sz],
      rotDeg: [0, 0, 90],
      mat: mats.steel,
      parent: group
    });
  }

  b.addExtrudedShell({
    name: `${name}_shroud`,
    outerZY: c14Outer,
    innerZY: c14Inner,
    depth: 12.5,
    pos: [3.2, 0, 0],
    mat: bodyBlack,
    parent: group
  });

  // Donkere achterwand in de schacht
  b.addExtrudedProfile({
    name: `${name}_backwall`,
    pointsZY: c14Inner,
    depth: 1.4,
    pos: [9.0, 0, 0],
    mat: darkCavity,
    parent: group
  });

  // 3 rechthoekige metalen pinnen: links (N), rechts (L), middenboven langere aarding (PE)
  const pinMat = mats.steel;
  // Aardingspin (PE, middenboven, iets langer wegens veiligheidsvolgorde)
  b.addBox({ size: [11.2, 4.0, 1.9], pos: [3.2, 3.6, 0], mat: pinMat, parent: group });
  // Fase (L) en Nul (N) links en rechts onderin
  b.addBox({ size: [9.8, 4.0, 1.9], pos: [3.9, -2.8, -7.0], mat: pinMat, parent: group });
  b.addBox({ size: [9.8, 4.0, 1.9], pos: [3.9, -2.8, 7.0], mat: pinMat, parent: group });

  b.addNode(`port_${name}`, { pos: [-2.5, 0, 0], parent: group });
  return group;
}

/**
 * Herbruikbare I/O-tuimelschakelaar (rocker switch) met witte 'O' en 'I' markering.
 * Lokale oriëntatie: voorvlak kijkt naar -X, breedte langs Z (21 mm), hoogte langs Y (15 mm).
 */
export function addRockerSwitch(
  b,
  mats,
  { name = 'io_switch', pos = [0, 0, 0], rotDeg = [0, 0, 0], isOn = false, parent = b.root }
) {
  const group = b.addNode(name, { pos, rotDeg, parent });
  const frameBlack = b.material('mat_switch_frame', {
    color: [0.08, 0.085, 0.098, 1],
    metallic: 0.05,
    roughness: 0.46
  });
  const darkRecess = b.material('mat_switch_recess', {
    color: [0.025, 0.028, 0.032, 1],
    metallic: 0.04,
    roughness: 0.85
  });

  // SVG met scherpe witte 'I' (links) en 'O' (rechts) op de zwarte tuimelknop
  const rockerSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="160" viewBox="0 0 256 160">
    <rect width="256" height="160" fill="#15171c"/>
    <rect x="6" y="6" width="244" height="148" rx="10" fill="none" stroke="#252932" stroke-width="4"/>
    <!-- Witte 'I' aan de linkerzijde -->
    <rect x="64" y="42" width="12" height="76" rx="4" fill="#eef1f6"/>
    <!-- Witte 'O' aan de rechterzijde -->
    <circle cx="186" cy="80" r="28" fill="none" stroke="#eef1f6" stroke-width="11"/>
  </svg>`;
  const paddleFaceMat = b.material(`mat_${name}_face`, {
    color: [1, 1, 1, 1],
    metallic: 0.06,
    roughness: 0.38,
    pngBuffer: svgToPng(rockerSvg, 256)
  });

  // Afgerond buitenkader
  const bezelOuter = roundedPolygonPoints(
    [
      [-10.8, -7.8],
      [10.8, -7.8],
      [10.8, 7.8],
      [-10.8, 7.8]
    ],
    1.4,
    4
  );
  const bezelInner = offsetContour(bezelOuter, -2.1);
  b.addExtrudedShell({
    name: `${name}_bezel`,
    outerZY: bezelOuter,
    innerZY: bezelInner,
    depth: 3.4,
    pos: [-1.0, 0, 0],
    mat: frameBlack,
    parent: group
  });

  // Donkere inbouwholte achter de knop
  b.addBox({ size: [2.0, 11.4, 17.4], pos: [1.0, 0, 0], mat: darkRecess, parent: group });

  // Gekantelde tuimelknop (stand 'O' = uit: rechterkant ingedrukt, linkerkant steekt iets uit)
  const tiltDeg = isOn ? -13 : 13;
  const paddleNode = b.addNode(`${name}_paddle`, { pos: [-1.6, 0, 0], rotDeg: [0, tiltDeg, 0], parent: group });
  b.addBox({
    name: `${name}_paddle_mesh`,
    size: [4.2, 10.6, 16.4],
    pos: [0, 0, 0],
    mat: frameBlack,
    faceMats: { left: paddleFaceMat },
    parent: paddleNode
  });

  return group;
}

/**
 * Herbruikbaar echt open 3D-honingraatventilatierooster (in één gecombineerde mesh!).
 * Ligt in het YZ-vlak (loodrecht op X, ideaal voor PSU-achterzijde of PC-behuizing).
 * Gebruik `rotDeg` om op elk ander vlak te plaatsen.
 */
export function addHoneycombGrille(
  b,
  mats,
  {
    name = 'honeycomb_grille',
    widthZ = 80,
    heightY = 70,
    thicknessX = 1.6,
    hexRadiusMm = 3.2,
    wallMm = 1.15,
    pos = [0, 0, 0],
    rotDeg = [0, 0, 0],
    mat = null,
    parent = b.root
  }
) {
  const posArr = [];
  const normArr = [];
  const uvArr = [];
  const idxArr = [];

  // Staggered hexagonal grid in (Z, Y) met punt-boven zeshoeken:
  // Horizontale afstand tussen centra langs Z: dx = sqrt(3) * R
  // Verticale afstand tussen rijen langs Y: dy = 1.5 * R
  const R = hexRadiusMm;
  const stepZ = Math.sqrt(3) * R;
  const stepY = 1.5 * R;
  const halfW = widthZ / 2;
  const halfH = heightY / 2;

  // Teken enkel de 3 unieke ribben per cel (onder-rechts, rechts, boven-rechts) om dubbele ribben te vermijden!
  const edgeLen = R + wallMm * 0.45;
  const cols = Math.ceil(widthZ / stepZ) + 2;
  const rows = Math.ceil(heightY / stepY) + 2;

  // Helper om een rib in het YZ-vlak (dikte langs X) toe te voegen
  const addStrutYZ = (z1, y1, z2, y2) => {
    const mz = (z1 + z2) / 2;
    const my = (y1 + y2) / 2;
    if (Math.abs(mz) > halfW || Math.abs(my) > halfH) return;
    const dz = z2 - z1;
    const dy = y2 - y1;
    const len = Math.hypot(dz, dy);
    if (len < 0.2) return;
    const angle = Math.atan2(dy, dz); // rotatie in ZY-vlak

    // Bouw 6-vlak balk in (Z, Y, X) -> transformeer naar (X, Y, Z)
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const hl = len / 2 + wallMm * 0.22;
    const hw = wallMm / 2;
    const ht = thicknessX / 2;

    const toWorld = (lx, ly, lz) => {
      // lx langs rib, ly loodrecht in YZ, lz langs X
      const wz = mz + lx * c - ly * s;
      const wy = my + lx * s + ly * c;
      const wx = lz;
      return [wx * MM, wy * MM, wz * MM];
    };
    const toNorm = (nx, ny, nz) => {
      const wz = nx * c - ny * s;
      const wy = nx * s + ny * c;
      return [nz, wy, wz];
    };

    const faces = [
      // Voorzijde (-X) & achterzijde (+X)
      { n: [0, 0, -1], v: [[-hl, hw, -ht], [-hl, -hw, -ht], [hl, -hw, -ht], [hl, hw, -ht]] },
      { n: [0, 0, 1], v: [[hl, hw, ht], [hl, -hw, ht], [-hl, -hw, ht], [-hl, hw, ht]] },
      // Boven- en onderrand van de rib (zichtbaar als je schuin door de honingraat kijkt!)
      { n: [0, 1, 0], v: [[-hl, hw, ht], [-hl, hw, -ht], [hl, hw, -ht], [hl, hw, ht]] },
      { n: [0, -1, 0], v: [[hl, -hw, ht], [hl, -hw, -ht], [-hl, -hw, -ht], [-hl, -hw, ht]] }
    ];

    for (const f of faces) {
      const base = posArr.length / 3;
      const [fnx, fny, fnz] = toNorm(f.n[0], f.n[1], f.n[2]);
      for (const [vx, vy, vz] of f.v) {
        const [wx, wy, wz] = toWorld(vx, vy, vz);
        posArr.push(wx, wy, wz);
        normArr.push(fnx, fny, fnz);
      }
      uvArr.push(0, 0, 0, 1, 1, 1, 1, 0);
      idxArr.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  };

  for (let r = -Math.ceil(rows / 2); r <= Math.ceil(rows / 2); r++) {
    const cy = r * stepY;
    const zOffset = (r & 1) ? stepZ / 2 : 0;
    for (let c = -Math.ceil(cols / 2); c <= Math.ceil(cols / 2); c++) {
      const cz = c * stepZ + zOffset;
      // 6 hoekpunten van zeshoek rond (cz, cy) met straal R (punt boven/onder)
      const pts = [];
      for (let k = 0; k < 6; k++) {
        const a = (Math.PI / 6) + (k * Math.PI) / 3;
        pts.push([cz + Math.cos(a) * R, cy + Math.sin(a) * R]);
      }
      // 3 unieke ribben per cel: k=0, 1, 2
      addStrutYZ(pts[0][0], pts[0][1], pts[1][0], pts[1][1]);
      addStrutYZ(pts[1][0], pts[1][1], pts[2][0], pts[2][1]);
      addStrutYZ(pts[2][0], pts[2][1], pts[3][0], pts[3][1]);
    }
  }

  return b.addRawMesh({
    name,
    positions: posArr,
    normals: normArr,
    uvs: uvArr,
    indices: idxArr,
    mat: mat || mats.blackAnodized,
    pos,
    rotDeg,
    parent
  });
}

/**
 * Herbruikbare 120 mm axiaalventilator met 7 gekromde bladen, centrale naaf en
 * optioneel zwart cirkelvormig draadrooster (zoals op de Sharkoon SHP Bronze PSU).
 *
 * Lokale oriëntatie: ventilator-as langs Y, inlaatzijde/rooster op y = +height/2 (of draai 180° voor onderzijde).
 */
export function addCoolingFan120(
  b,
  mats,
  {
    name = 'fan_120',
    sizeMm = 120,
    thicknessMm = 22,
    withFrame = true,
    withWireGrille = false,
    hubLabel = '',
    pos = [0, 0, 0],
    rotDeg = [0, 0, 0],
    parent = b.root
  }
) {
  const group = b.addNode(name, { pos, rotDeg, parent });
  const fanBlack = b.material('mat_fan_plastic_black', {
    color: [0.085, 0.09, 0.105, 1],
    metallic: 0.08,
    roughness: 0.45
  });
  const wireBlack = b.material('mat_fan_wire_grille', {
    color: [0.11, 0.115, 0.13, 1],
    metallic: 0.72,
    roughness: 0.32
  });

  // 1. Optioneel vierkant 120x120 mm ventilatorframe met ronde opening (voor losse kastventilatoren)
  if (withFrame) {
    const r = sizeMm / 2;
    const outerFrame = roundedPolygonPoints(
      [
        [-r, -r],
        [-r, r],
        [r, r],
        [r, -r]
      ],
      4.5,
      5
    );
    // Gebruik 4 hoekblokken + een cilinderring van 20 segmenten voor de echte open ventilatorring
    const ringR = r - 3.5;
    const segs = 20;
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const deg = -(i / segs) * 360;
      const segLen = (2 * Math.PI * ringR) / segs + 1.5;
      b.addBox({
        size: [4.2, thicknessMm, segLen],
        pos: [Math.cos(a) * ringR, 0, Math.sin(a) * ringR],
        rotDeg: [0, deg, 0],
        mat: fanBlack,
        parent: group
      });
    }
    // 4 montagehoeken (105 x 105 mm standaard 120mm fan-schroefpatroon)
    const holeOff = sizeMm * 0.4375; // 52.5 mm voor 120 mm fan
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        b.addBox({
          size: [16, thicknessMm, 16],
          pos: [sx * (r - 8.5), 0, sz * (r - 8.5)],
          mat: fanBlack,
          parent: group
        });
        b.addCylinder({
          radiusTop: 2.2,
          radiusBottom: 2.2,
          height: thicknessMm + 0.6,
          segments: 12,
          pos: [sx * holeOff, 0, sz * holeOff],
          mat: mats.darkGreyPlastic,
          parent: group
        });
      }
    }
  }

  // 2. Centrale motornaaf (40 mm diameter)
  let hubTopMat = fanBlack;
  if (hubLabel) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
      <circle cx="128" cy="128" r="124" fill="#14161b"/>
      <circle cx="128" cy="128" r="110" fill="none" stroke="#2c313c" stroke-width="6"/>
      <text x="128" y="138" text-anchor="middle" font-family="Arial" font-weight="900" font-size="34" fill="#dce2ec" letter-spacing="2">${hubLabel}</text>
    </svg>`;
    hubTopMat = b.material(`mat_fanhub_${name}`, {
      color: [1, 1, 1, 1],
      metallic: 0.15,
      roughness: 0.4,
      pngBuffer: svgToPng(svg, 256)
    });
  }
  b.addCylinder({
    name: `${name}_hub`,
    radiusTop: sizeMm * 0.165,
    radiusBottom: sizeMm * 0.17,
    height: thicknessMm * 0.68,
    segments: 24,
    pos: [0, 0, 0],
    mat: fanBlack,
    topMat: hubTopMat,
    parent: group
  });

  // 3. 7 gekantelde, vloeiende ventilatorbladen
  const bladeCount = 7;
  const bladeLen = sizeMm * 0.305;
  const bladeMidR = sizeMm * 0.31;
  for (let i = 0; i < bladeCount; i++) {
    const a = (i / bladeCount) * Math.PI * 2;
    const degY = -(i / bladeCount) * 360;
    const bladeHolder = b.addNode(`${name}_blade_${i}`, {
      pos: [Math.cos(a) * bladeMidR, 0, Math.sin(a) * bladeMidR],
      rotDeg: [0, degY, 0],
      parent: group
    });
    b.addBox({
      size: [bladeLen, 2.2, 23.0],
      pos: [0, 0, 0],
      rotDeg: [28, 12, 0],
      mat: fanBlack,
      parent: bladeHolder
    });
  }

  // 4. Optioneel zwart metalen cirkelvormig draadrooster (finger guard, exact zoals op SHP Bronze!)
  if (withWireGrille) {
    const grilleY = thicknessMm / 2 + 1.8;
    const grilleGroup = b.addNode(`${name}_wire_grille`, { pos: [0, grilleY, 0], parent: group });
    const ringRadii = [11, 20, 29, 38, 47, 56];
    const segs = 28;
    const posArr = [];
    const normArr = [];
    const uvArr = [];
    const idxArr = [];

    // 6 concentrische draadringen in één enkele mesh
    for (const r of ringRadii) {
      const segLen = (2 * Math.PI * r) / segs + 0.6;
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const cx = Math.cos(a) * r;
        const cz = Math.sin(a) * r;
        // Balk in XZ-vlak (we hergebruiken pushBoxToArrays met X,Z -> X,Y mapping en draaien de node later!)
        pushBoxToArrays(posArr, normArr, uvArr, idxArr, cx, cz, 0, 1.5, segLen, 1.5, a);
      }
    }
    // 4 diagonale draadspaken naar de 4 schroefgaten (105 mm steek -> r = 74.2 mm diagonaal)
    for (let k = 0; k < 4; k++) {
      const a = Math.PI / 4 + (k * Math.PI) / 2;
      const midR = 40;
      pushBoxToArrays(posArr, normArr, uvArr, idxArr, Math.cos(a) * midR, Math.sin(a) * midR, -0.7, 66, 2.0, 1.8, a);
    }

    // Draai het XY-rooster 90° rond X naar het XZ-vlak
    b.addRawMesh({
      name: `${name}_grille_wires`,
      positions: posArr,
      normals: normArr,
      uvs: uvArr,
      indices: idxArr,
      mat: wireBlack,
      pos: [0, 0, 0],
      rotDeg: [90, 0, 0],
      parent: grilleGroup
    });

    // 4 bevestigingsschroeven op de hoeken van het draadrooster (105 × 105 mm)
    const screwOff = sizeMm * 0.4375;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        b.addCylinder({
          radiusTop: 3.1,
          radiusBottom: 3.1,
          height: 1.8,
          segments: 14,
          pos: [sx * screwOff, 0.2, sz * screwOff],
          mat: wireBlack,
          parent: grilleGroup
        });
      }
    }
  }

  return group;
}
