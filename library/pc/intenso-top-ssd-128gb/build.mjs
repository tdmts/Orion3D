/**
 * Procedurele glTF 2.0 (.glb) generator voor de Intenso 2,5" SSD SATA III TOP (128 GB).
 *
 * Bron: ICEES/datasheets/ssd-intern-25-top.pdf + SFF-8201 (2,5" 7 mm form factor) + SATA Rev 3.x
 * Afmetingen: 70.0 mm (X) x 7.0 mm (Y) x 100.0 mm (Z)
 * Oriëntatie:
 * - Bovenzijde (+Y) draagt het geel-zwarte Intenso TOP-label (bovenkant bij -Z, 'SATA III' bij +Z).
 * - Achterzijde (+Z) bevat de verzonken 15-pin SATA Power (links, -X) en 7-pin SATA Data (rechts, +X) L-connectoren.
 * - Onderzijde (-Y, y = 0) draagt het leesbare typeplaatje (Art.-Nr. 3812430, EAN 4 034303 016679) en 4 M3-montagegaten.
 * - Ankerpunt 'anchor_ssd_mount' ligt op [0, 0, 0] (onderzijde midden).
 */

import { GltfPartBuilder, roundedPolygonPoints, svgToPng } from '../../_primitives/gltf-builder.mjs';
import { addSataDriveComboConnector, getCommonMaterials } from '../../_primitives/pc-connectors.mjs';
import { addThreadedHole } from '../../_primitives/mechanical-parts.mjs';

const W = 70.0; // X (breedte)
const H = 7.0;  // Y (hoogte / dikte)
const D = 100.0; // Z (lengte / diepte)

// SFF-8201 connectoruitsparing aan de achterzijde (+Z): x = -30.8 .. +10.6 mm (breedte 41.4 mm, midden -10.1 mm)
const CONN_X_MIN = -30.8;
const CONN_X_MAX = 10.6;
const CONN_CENTER_X = (CONN_X_MIN + CONN_X_MAX) / 2; // -10.1 mm
const CONN_CUT_DEPTH = 6.6; // mm diep vanaf z = +50 mm

// SFF-8201 M3 montagegaten: onderlinge breedte 61.72 mm (±30.86), lengte 76.60 mm (z = -40.6 en +36.0)
const HOLE_X = 30.86;
const HOLE_Z_FRONT = -40.6;
const HOLE_Z_REAR = 36.0;

function createIntensoTopSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="700" height="1000" viewBox="0 0 700 1000">
    <!-- Matzwarte aluminium/kunststof omlijsting (conform datasheetfoto) -->
    <rect width="700" height="1000" fill="#14161a"/>
    <!-- Subtiele binnenrand / verzonken kader -->
    <rect x="44" y="54" width="612" height="892" rx="18" fill="#0d0f12"/>

    <!-- Hoofdsticker met afgeronde hoeken -->
    <clipPath id="labelClip">
      <rect x="52" y="62" width="596" height="876" rx="14"/>
    </clipPath>
    <g clip-path="url(#labelClip)">
      <!-- Witte onderste 2/3 achtergrond -->
      <rect x="52" y="62" width="596" height="876" fill="#f7f8fa"/>
      <!-- Intenso geel bovenvlak -->
      <rect x="52" y="62" width="596" height="316" fill="#f6cf00"/>

      <!-- (Intenso)® logo gecentreerd in geel vlak -->
      <g fill="#121316" font-family="Arial">
        <text x="350" y="232" text-anchor="middle" font-weight="900" font-size="78" letter-spacing="-1">(Intenso)</text>
        <text x="530" y="192" font-weight="700" font-size="22">®</text>
        <text x="350" y="274" text-anchor="middle" font-weight="400" font-size="26" fill="#2b2d30" letter-spacing="0.5">for everyday life</text>
      </g>

      <!-- Midden-links: 2,5" SSD / TOP / Solid State Drive -->
      <g fill="#121316" font-family="Arial">
        <text x="96" y="492" font-weight="900" font-size="66" letter-spacing="-1">2,5" SSD</text>
        <text x="96" y="564" font-weight="900" font-size="68" letter-spacing="1">TOP</text>
        <text x="96" y="612" font-weight="400" font-size="26" fill="#5e6570">Solid State Drive</text>
      </g>

      <!-- Rode capaciteitscirkel rechts: 128 GB -->
      <circle cx="526" cy="524" r="76" fill="#d81927"/>
      <g fill="#ffffff" font-family="Arial" text-anchor="middle">
        <text x="526" y="528" font-weight="900" font-size="54" letter-spacing="-1">128</text>
        <text x="526" y="566" font-weight="700" font-size="30" letter-spacing="1">GB</text>
      </g>

      <!-- Onderaan links: SATA III -->
      <text x="96" y="868" font-family="Arial" font-weight="900" font-size="44" fill="#121316" letter-spacing="1">SATA III</text>
    </g>
  </svg>`;
}

function createIntensoBottomSvg() {
  // Eenvoudige maar strakke EAN-13 streepjescode visualisatie (4 034303 016679)
  const barPattern = [
    2, 1, 2, 1, 3, 2, 1, 1, 2, 3, 1, 2, 2, 1, 1, 3, 2, 1, 2, 2, 1, 2, 1, 3,
    1, 2, 2, 1, 3, 1, 1, 2, 2, 2, 1, 1, 3, 2, 1, 2, 1, 2, 2, 1, 3, 1, 2, 1, 2
  ];
  let bx = 178;
  const bars = [];
  for (let i = 0; i < barPattern.length; i++) {
    const w = barPattern[i] * 3.4;
    if (i % 2 === 0) {
      bars.push(`<rect x="${bx.toFixed(1)}" y="662" width="${w.toFixed(1)}" height="78" fill="#111317"/>`);
    }
    bx += w;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="700" height="1000" viewBox="0 0 700 1000">
    <!-- Matzwarte metalen onderzijde -->
    <rect width="700" height="1000" fill="#171a1f"/>

    <!-- Subtiele geperste reliëflijnen op de bodem (laten schroefgaten op x=41/659 vrij) -->
    <rect x="86" y="96" width="528" height="752" rx="16" fill="#121519" stroke="#252a33" stroke-width="4"/>

    <!-- Technisch typeplaatje in het midden (volledig leesbaar voor Opdracht Inventaris) -->
    <rect x="108" y="136" width="484" height="672" rx="12" fill="#f3f5f8" stroke="#c3cad4" stroke-width="3"/>

    <!-- Gele topbalk met (Intenso) -->
    <rect x="108" y="136" width="484" height="86" rx="10" fill="#f6cf00"/>
    <rect x="108" y="192" width="484" height="30" fill="#f6cf00"/>
    <text x="136" y="194" font-family="Arial" font-weight="900" font-size="40" fill="#121316">(Intenso)®</text>
    <text x="564" y="192" text-anchor="end" font-family="Arial" font-weight="900" font-size="30" fill="#121316">TOP 128 GB</text>

    <!-- Specificaties exact uit ssd-intern-25-top.pdf -->
    <g font-family="Arial" fill="#171a20">
      <text x="136" y="268" font-weight="900" font-size="30">2,5" SSD SATA III TOP</text>
      <text x="136" y="302" font-weight="700" font-size="22" fill="#3a424e">Solid State Drive  •  3D-NAND + SLC Cache</text>

      <line x1="136" y1="324" x2="564" y2="324" stroke="#cfd5de" stroke-width="2"/>

      <text x="136" y="362" font-weight="700" font-size="22">Capacity:</text>
      <text x="330" y="362" font-weight="900" font-size="24" fill="#c91824">128 GB</text>

      <text x="136" y="398" font-weight="700" font-size="22">Interface:</text>
      <text x="330" y="398" font-weight="700" font-size="22">SATA III (6 Gbps)</text>

      <text x="136" y="434" font-weight="700" font-size="22">Art.-Nr. / Model:</text>
      <text x="330" y="434" font-family="Consolas" font-weight="700" font-size="23">3812430</text>

      <text x="136" y="470" font-weight="700" font-size="22">Performance:</text>
      <text x="330" y="470" font-size="20">Read 550 / Write 500 MB/s</text>

      <text x="136" y="506" font-weight="700" font-size="22">Endurance:</text>
      <text x="330" y="506" font-size="20">60 TBW • MTBF 2.0M h</text>

      <text x="136" y="542" font-weight="700" font-size="22">Power Rating:</text>
      <text x="330" y="542" font-family="Consolas" font-weight="700" font-size="21">DC +5V === 1.0A</text>

      <text x="136" y="578" font-weight="700" font-size="22">Features:</text>
      <text x="330" y="578" font-size="20">SMART • TRIM • 0 dB</text>

      <line x1="136" y1="600" x2="564" y2="600" stroke="#cfd5de" stroke-width="2"/>

      <text x="136" y="636" font-family="Consolas" font-weight="700" font-size="20" fill="#2d3440">S/N: INT3812430-0428  •  FW: S11F02</text>
    </g>

    <!-- EAN-13 barcode (4 034303 016679 uit datasheet) -->
    <rect x="150" y="652" width="400" height="114" rx="6" fill="#ffffff" stroke="#d5dbe3" stroke-width="2"/>
    ${bars.join('\n')}
    <text x="350" y="758" text-anchor="middle" font-family="Consolas" font-weight="700" font-size="20" fill="#111317">EAN  4 034303 016679</text>

    <!-- Certificeringen en fabrikant -->
    <text x="136" y="794" font-family="Arial" font-weight="900" font-size="21" fill="#2a303a">CE   FC   RoHS   UKCA</text>
    <text x="564" y="794" text-anchor="end" font-family="Arial" font-size="16" fill="#4f5866">Intenso Int. GmbH • Germany</text>

    <!-- Pijltjes naar SATA Power / Data nabij de connectorrand (+Z = onderaan SVG) -->
    <g font-family="Arial" font-weight="700" font-size="17" fill="#8e97a6">
      <!-- Let op: op het ondervlak loopt u van +X (links in SVG) naar -X (rechts in SVG)!
           Daardoor zit 7-pin DATA linksonder in deze SVG en 15-pin POWER rechtsonder! -->
      <text x="226" y="902" text-anchor="middle">DATA (7-PIN) ▼</text>
      <text x="430" y="902" text-anchor="middle">POWER (15-PIN) ▼</text>
    </g>
  </svg>`;
}

export async function build(outGlbPath) {
  const b = new GltfPartBuilder('intenso-top-ssd-128gb');
  const mats = getCommonMaterials(b);

  const shellMat = b.material('mat_ssd_shell_black', {
    color: [0.095, 0.10, 0.115, 1],
    metallic: 0.42,
    roughness: 0.44
  });
  const seamMat = b.material('mat_ssd_seam_dark', {
    color: [0.045, 0.05, 0.06, 1],
    metallic: 0.25,
    roughness: 0.65
  });
  const topLabelMat = b.material('mat_intenso_top_label', {
    color: [1, 1, 1, 1],
    metallic: 0.08,
    roughness: 0.42,
    pngBuffer: svgToPng(createIntensoTopSvg(), 768)
  });
  const bottomLabelMat = b.material('mat_intenso_bottom_label', {
    color: [1, 1, 1, 1],
    metallic: 0.12,
    roughness: 0.48,
    pngBuffer: svgToPng(createIntensoBottomSvg(), 768)
  });

  // Ankerpunt onderaan midden (klikt op de 2,5"-montagebeugel achter de moederbordplaat)
  b.addNode('anchor_ssd_mount', { pos: [0, 0, 0] });

  // --- 1. Bovenste schaal (afgeronde hoeken r = 2.8 mm, y = 5.45 .. 7.0 mm) ---
  // Loopt volledig over de 70 x 100 mm footprint zodat de bovenzijde boven het SATA-blok netjes sluit
  const fullContour = roundedPolygonPoints(
    [
      [-W / 2, -D / 2],
      [-W / 2, D / 2],
      [W / 2, D / 2],
      [W / 2, -D / 2]
    ],
    2.8,
    6
  );
  const chamferContour = roundedPolygonPoints(
    [
      [-(W / 2 - 0.55), -(D / 2 - 0.55)],
      [-(W / 2 - 0.55), D / 2 - 0.55],
      [W / 2 - 0.55, D / 2 - 0.55],
      [W / 2 - 0.55, -(D / 2 - 0.55)]
    ],
    2.4,
    6
  );

  // Hoofdrand bovenschaal (y = 5.45 .. 6.65 mm)
  b.addExtrudedProfileY({
    name: 'ssd_top_shell',
    pointsXZ: fullContour,
    height: 1.2,
    pos: [0, 6.05, 0],
    mat: shellMat
  });
  // Afgeschuind bovendeksel met de haarscherpe Intenso TOP-sticker (y = 6.65 .. 7.0 mm)
  b.addExtrudedProfileY({
    name: 'ssd_top_sticker',
    pointsXZ: chamferContour,
    height: 0.35,
    pos: [0, 6.825, 0],
    mat: shellMat,
    topMat: topLabelMat
  });

  // --- 2. Onderste & middenschaal MET ECHTE UITSPARING voor de SATA-connectoren (y = 0 .. 5.45 mm) ---
  // Hoofdlichaam voor de connectoruitsparing (z = -50 .. +43.4 mm, afgeronde voorhoeken bij -Z)
  const mainFrontZMax = D / 2 - CONN_CUT_DEPTH; // +43.4 mm
  const mainBodyContour = roundedPolygonPoints(
    [
      [-W / 2, -D / 2, 2.8],
      [-W / 2, mainFrontZMax, 0.3],
      [W / 2, mainFrontZMax, 0.3],
      [W / 2, -D / 2, 2.8]
    ],
    2.8,
    6
  );
  b.addExtrudedProfileY({
    name: 'ssd_main_lower',
    pointsXZ: mainBodyContour,
    height: 5.1,
    pos: [0, 2.9, 0],
    mat: shellMat
  });

  // Linker achterste hoekpilaar naast de 15-pin SATA Power connector (x = -35 .. -30.8, z = +43.2 .. +50)
  const rearLeftContour = roundedPolygonPoints(
    [
      [-W / 2, mainFrontZMax - 0.4, 0.2],
      [-W / 2, D / 2, 2.8],
      [CONN_X_MIN, D / 2, 0.4],
      [CONN_X_MIN, mainFrontZMax - 0.4, 0.2]
    ],
    0.4,
    5
  );
  b.addExtrudedProfileY({
    name: 'ssd_rear_pillar_left',
    pointsXZ: rearLeftContour,
    height: 5.1,
    pos: [0, 2.9, 0],
    mat: shellMat
  });

  // Rechter achterste behuizingssegment naast de 7-pin SATA Data connector (x = +10.6 .. +35, z = +43.2 .. +50)
  const rearRightContour = roundedPolygonPoints(
    [
      [CONN_X_MAX, mainFrontZMax - 0.4, 0.2],
      [CONN_X_MAX, D / 2, 0.4],
      [W / 2, D / 2, 2.8],
      [W / 2, mainFrontZMax - 0.4, 0.2]
    ],
    0.4,
    5
  );
  b.addExtrudedProfileY({
    name: 'ssd_rear_pillar_right',
    pointsXZ: rearRightContour,
    height: 5.1,
    pos: [0, 2.9, 0],
    mat: shellMat
  });

  // Subtiele schaalnaad rondom (y = 3.25 mm)
  const seamContour = roundedPolygonPoints(
    [
      [-(W / 2 + 0.06), -(D / 2 + 0.06), 2.8],
      [-(W / 2 + 0.06), mainFrontZMax - 0.2, 0.3],
      [W / 2 + 0.06, mainFrontZMax - 0.2, 0.3],
      [W / 2 + 0.06, -(D / 2 + 0.06), 2.8]
    ],
    2.8,
    5
  );
  b.addExtrudedProfileY({
    name: 'ssd_seam_band',
    pointsXZ: seamContour,
    height: 0.32,
    pos: [0, 3.35, 0],
    mat: seamMat
  });

  // Afgeschuinde bodemplaat met het haarscherpe onderzijde-typeplaatje (y = 0 .. 0.35 mm, stopt bij de connectoruitsparing)
  const bottomContour = roundedPolygonPoints(
    [
      [-(W / 2 - 0.45), -(D / 2 - 0.45), 2.4],
      [-(W / 2 - 0.45), mainFrontZMax - 0.2, 0.3],
      [W / 2 - 0.45, mainFrontZMax - 0.2, 0.3],
      [W / 2 - 0.45, -(D / 2 - 0.45), 2.4]
    ],
    2.4,
    6
  );
  b.addExtrudedProfileY({
    name: 'ssd_bottom_label',
    pointsXZ: bottomContour,
    height: 0.35,
    pos: [0, 0.175, 0],
    mat: shellMat,
    bottomMat: bottomLabelMat
  });

  // --- 3. Verzonken SATA 15-pin Power + 7-pin Data combo-connector aan +Z ---
  addSataDriveComboConnector(b, mats, {
    name: 'sata_drive_combo',
    portPowerName: 'port_sata_power',
    portDataName: 'port_sata_data',
    pos: [CONN_CENTER_X, 2.75, D / 2 - 3.6]
  });

  // --- 4. 4 onderste + 4 zijdelingse SFF-8201 M3-montagegaten ---
  const bottomHolesGroup = b.addNode('grp_ssd_mount_bottom');
  for (const hx of [-HOLE_X, HOLE_X]) {
    for (const hz of [HOLE_Z_FRONT, HOLE_Z_REAR]) {
      addThreadedHole(b, mats, {
        name: `ssd_m3_bot_${hx < 0 ? 'l' : 'r'}_${hz < 0 ? 'f' : 'r'}`,
        outerRadiusMm: 2.35,
        holeRadiusMm: 1.45,
        depthMm: 1.4,
        pos: [hx, 0.0, hz],
        rotDeg: [180, 0, 0],
        parent: bottomHolesGroup
      });
    }
  }

  const sideHolesGroup = b.addNode('grp_ssd_mount_sides');
  for (const side of [-1, 1]) {
    for (const hz of [HOLE_Z_FRONT, HOLE_Z_REAR]) {
      addThreadedHole(b, mats, {
        name: `ssd_m3_side_${side < 0 ? 'l' : 'r'}_${hz < 0 ? 'f' : 'r'}`,
        outerRadiusMm: 2.15,
        holeRadiusMm: 1.35,
        depthMm: 1.4,
        pos: [side * (W / 2), 3.0, hz],
        rotDeg: [0, 0, side < 0 ? 90 : -90],
        parent: sideHolesGroup
      });
    }
  }

  // --- 5. Inspectie-aandachtspunten en detail-ankers ---
  b.addNode('inspect_ssd_top', { pos: [0, 7.2, 0] });
  b.addNode('inspect_ssd_model', { pos: [0, 7.2, -16] });
  b.addNode('inspect_ssd_perf', { pos: [0, 7.2, 26] });
  b.addNode('inspect_ssd_connectors', { pos: [CONN_CENTER_X, 2.8, D / 2] });
  b.addNode('inspect_ssd_sata_power', { pos: [CONN_CENTER_X - 7.9, 2.8, D / 2] });
  b.addNode('inspect_ssd_sata_data', { pos: [CONN_CENTER_X + 12.4, 2.8, D / 2] });
  b.addNode('inspect_ssd_bottom', { pos: [0, -0.2, -4] });
  b.addNode('inspect_ssd_label_back', { pos: [0, -0.2, -6] });
  b.addNode('inspect_ssd_mounts', { pos: [HOLE_X, 0.2, HOLE_Z_REAR] });

  await b.writeGlb(outGlbPath);
}
