/**
 * Procedurele glTF 2.0 (.glb) generator voor de Sharkoon S1000 Micro-ATX behuizing
 * (uitvoering met metalen zijpaneel, EAN 4044951013937, zwart).
 *
 * Bron: ICEES/datasheets/ds-s1000-en-02.pdf
 * Buitenmaten (L x B x H): 453 mm (X) x 195 mm (Z) x 402 mm (Y)
 * Oriëntatie:
 * - Voorzijde: +X (x = +226.5 mm) — strak frontpaneel, zij-luchtinlaten, 5,25"-klep, Front I/O bovenaan, 120 mm voorfan + stoffilter.
 * - Achterzijde: -X (x = -226.5 mm) — Rear I/O uitsparing, 120 mm achterfan achter open 3D-honingraat, 4 PCIe slots, PSU-uitsparing onderaan.
 * - Linkerzijde (moederbordkamer): +Z (z = +97.5 mm) — afneembaar metalen linker zijpaneel met zijrooster.
 * - Rechterzijde (achter moederbordplaat): -Z (z = -97.5 mm) — 2,5"-SSD beugel, kabelgeleiding, toegang PSU-tunnel, afneembaar rechter zijpaneel.
 * - Onderzijde: y = 0 mm (4 behuizingsvoeten van 18 mm + bodemstoffilter onder de voeding).
 */

import { GltfPartBuilder, svgToPng } from '../../_primitives/gltf-builder.mjs';
import { getCommonMaterials } from '../../_primitives/pc-connectors.mjs';
import { addScrew, addStandoff, addThreadedHole } from '../../_primitives/mechanical-parts.mjs';
import { addCoolingFan120, addHoneycombGrille } from '../../_primitives/power-cooling.mjs';
import {
  addCaseFoot,
  addDriveBracket25,
  addDustFilter,
  addExpansionSlotBay,
  addFrontIoPanel
} from '../../_primitives/case-parts.mjs';

const L = 453; // X: -226.5 .. +226.5
const H = 402; // Y: 0 .. 402
const W = 195; // Z: -97.5 .. +97.5

const CHASSIS_X_MIN = -L / 2; // -226.5
const CHASSIS_X_MAX = 196.5;  // stalen frame eindigt hier; frontpaneel loopt tot +226.5
const CHASSIS_LEN = CHASSIS_X_MAX - CHASSIS_X_MIN; // 423 mm
const CHASSIS_CX = (CHASSIS_X_MIN + CHASSIS_X_MAX) / 2; // -15.0

const FOOT_H = 18.0;
const FLOOR_Y = FOOT_H;       // 18.0 mm (buitenkant bodem)
const ROOF_Y = H;             // 402.0 mm (buitenkant dak)
const T = 1.6;                // staalplaatdikte

const TRAY_Z = -76.0;         // moederbordplaat Z-centrum (-76.8 .. -75.2)
const STANDOFF_H = 6.5;
const MB_X = -121.5;
const MB_Y = 250.0;
const MB_Z = TRAY_Z + T / 2 + STANDOFF_H; // -68.7 mm (PCB-onderzijde rust op standoffs!)

const PSU_X = CHASSIS_X_MIN + T + 70.0; // -154.9 mm (achterzijde PSU op -224.9 mm, flush met achterwand!)
const PSU_Y = FLOOR_Y + T + 4.0;        // 23.6 mm (rust op 4 mm rubber ontkoppelingsvoetjes)
const PSU_Z = 12.0;                     // +12 mm (links ruimte +9 mm, rechts kabelkanaal 33 mm)
const SHROUD_TOP_Y = 116.0;             // bovenkant PSU-tunnel

function createFrontBezelLogoSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="1024" viewBox="0 0 600 1024">
    <!-- Strak matzwart geborsteld voorpaneel (Sharkoon S1000) -->
    <rect width="600" height="1024" fill="#13151a"/>
    <!-- Subtiele verticale lichtreflectie (geborsteld kunststof/metaal effect) -->
    <defs>
      <linearGradient id="frontSheen" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#111318"/>
        <stop offset="35%" stop-color="#191c22"/>
        <stop offset="65%" stop-color="#16181e"/>
        <stop offset="100%" stop-color="#101216"/>
      </linearGradient>
    </defs>
    <rect width="600" height="1024" fill="url(#frontSheen)"/>

    <!-- Subtiele horizontale naadlijn onder de 5,25" drive-bay klep -->
    <rect x="8" y="42" width="584" height="118" rx="4" fill="#15181e" stroke="#242832" stroke-width="3"/>
    <line x1="0" y1="166" x2="600" y2="166" stroke="#08090c" stroke-width="5"/>

    <!-- Subtiel zilvergrijs Sharkoon logo gecentreerd onderaan -->
    <g transform="translate(188, 845)" fill="#cfd5df" opacity="0.92">
      <!-- Gestileerde Sharkoon vin -->
      <path d="M 0 38 C 12 10, 32 0, 44 -2 C 32 14, 30 28, 40 40 C 24 35, 10 36, 0 38 Z"/>
      <text x="50" y="34" font-family="Arial" font-weight="900" font-size="34" letter-spacing="1.5">Sharkoon</text>
    </g>
  </svg>`;
}

function createShroudSideSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="256" viewBox="0 0 1024 256">
    <rect width="1024" height="256" fill="#13151a"/>
    <!-- Subtiel ingeperst donkergrijs Sharkoon-reliëf op de zijkant van de PSU-tunnel (zie datasheet p. 3 & 4) -->
    <g transform="translate(360, 102)" fill="#1d2129" stroke="#252a34" stroke-width="1.5">
      <path d="M 0 42 C 14 10, 38 0, 52 -2 C 38 16, 36 32, 48 44 C 28 38, 12 40, 0 42 Z"/>
      <text x="62" y="38" font-family="Arial" font-weight="900" font-size="42" letter-spacing="2">Sharkoon</text>
    </g>
  </svg>`;
}

export async function build(outGlbPath) {
  const b = new GltfPartBuilder('sharkoon-s1000');
  const mats = getCommonMaterials(b);

  const steelBlack = b.material('mat_s1000_steel_black', {
    color: [0.095, 0.10, 0.115, 1],
    metallic: 0.56,
    roughness: 0.46
  });
  const chassisDark = b.material('mat_s1000_chassis_inner', {
    color: [0.075, 0.08, 0.092, 1],
    metallic: 0.48,
    roughness: 0.52
  });
  const bezelPlastic = b.material('mat_s1000_bezel_black', {
    color: [0.085, 0.09, 0.105, 1],
    metallic: 0.12,
    roughness: 0.44
  });
  const ventDark = b.material('mat_s1000_vent_dark', {
    color: [0.025, 0.028, 0.035, 1],
    metallic: 0.05,
    roughness: 0.88
  });
  const rubberPad = b.material('mat_s1000_rubber', {
    color: [0.055, 0.058, 0.066, 1],
    metallic: 0.02,
    roughness: 0.92
  });
  const frontFaceMat = b.material('mat_s1000_front_face', {
    color: [1, 1, 1, 1],
    metallic: 0.14,
    roughness: 0.42,
    pngBuffer: svgToPng(createFrontBezelLogoSvg(), 768)
  });
  const shroudFaceMat = b.material('mat_s1000_shroud_face', {
    color: [1, 1, 1, 1],
    metallic: 0.48,
    roughness: 0.48,
    pngBuffer: svgToPng(createShroudSideSvg(), 1024)
  });

  // --- 1. Hoofdframe: dak, bodem (met echte PSU-ventilatieopening), langsrails & 4 poten ---
  const chassisGroup = b.addNode('grp_case_chassis');

  // Gesloten metalen bovenpaneel (S1000 zonder Window — geen bovenfilter!)
  b.addBox({
    name: 'case_top_panel',
    size: [CHASSIS_LEN, T, W - 2],
    pos: [CHASSIS_CX, ROOF_Y - T / 2, 0],
    mat: steelBlack,
    parent: chassisGroup
  });
  // Bovenste & onderste stalen zijranden waarop de zijpanelen inschuiven
  for (const side of [-1, 1]) {
    b.addBox({
      size: [CHASSIS_LEN, 10, 2.2],
      pos: [CHASSIS_CX, ROOF_Y - 5, side * (W / 2 - 2.6)],
      mat: chassisDark,
      parent: chassisGroup
    });
    b.addBox({
      size: [CHASSIS_LEN, 10, 2.2],
      pos: [CHASSIS_CX, FLOOR_Y + 5, side * (W / 2 - 2.6)],
      mat: chassisDark,
      parent: chassisGroup
    });
  }

  // Bodemplaat (y = 18..19.6) met echte open ventilatie-uitsparing onder de PSU (x = -210..-100, z = -48..+72)
  // Voorste gesloten deel van de bodem (x = -100 .. +196.5)
  b.addBox({
    size: [CHASSIS_X_MAX - (-100), T, W - 2],
    pos: [(CHASSIS_X_MAX - 100) / 2, FLOOR_Y + T / 2, 0],
    mat: steelBlack,
    parent: chassisGroup
  });
  // Achterste smalle strook achter PSU-opening (x = -226.5 .. -210)
  b.addBox({
    size: [16.5, T, W - 2],
    pos: [CHASSIS_X_MIN + 8.25, FLOOR_Y + T / 2, 0],
    mat: steelBlack,
    parent: chassisGroup
  });
  // Linker en rechter bodemstrook naast PSU-opening (x = -210 .. -100)
  b.addBox({
    size: [110, T, 48.5],
    pos: [-155, FLOOR_Y + T / 2, -(W / 2 - 24.75)],
    mat: steelBlack,
    parent: chassisGroup
  });
  b.addBox({
    size: [110, T, 24.5],
    pos: [-155, FLOOR_Y + T / 2, W / 2 - 12.75],
    mat: steelBlack,
    parent: chassisGroup
  });
  // Subtiele ventilatieribben in de PSU-bodemopening
  for (let i = 0; i < 6; i++) {
    const rx = -202 + i * 18;
    b.addBox({ size: [3.2, T, 120], pos: [rx, FLOOR_Y + T / 2, PSU_Z], mat: steelBlack, parent: chassisGroup });
  }

  // 4 schuine behuizingsvoeten (18 mm hoog, op de 4 hoeken)
  const feetPositions = [
    [-190, -68],
    [-190, 68],
    [176, -68],
    [176, 68]
  ];
  for (let i = 0; i < feetPositions.length; i++) {
    const [fx, fz] = feetPositions[i];
    addCaseFoot(b, mats, {
      name: `case_foot_${i + 1}`,
      pos: [fx, 0, fz],
      parent: chassisGroup
    });
  }

  // Afneembaar bodemstoffilter onder de voeding (y = 16.6 mm)
  const bottomFilterGroup = b.addNode('grp_bottom_dust_filter');
  addDustFilter(b, mats, {
    name: 'bottom_dust_filter',
    lengthX: 138,
    widthZ: 128,
    thicknessY: 2.2,
    ribsX: 2,
    ribsZ: 2,
    withPullTab: true,
    pos: [PSU_X, FLOOR_Y - 1.3, PSU_Z],
    parent: bottomFilterGroup
  });

  // --- 2. Achterpaneel (-X, x = -226.5 .. -224.9) met echte uitsparingen (nul overlap!) ---
  // Uitsparingen:
  //  - Rear I/O shield:    y = 207 .. 364, z = -69.5 .. -34.5 (157 x 35 mm, exact rond A520M S2H Rear I/O)
  //  - Rear 120 mm fan:    y = 240 .. 360, z = -23 .. +91 (open 3D honingraat!)
  //  - 4 PCIe slots:       y = 122 .. 202, z = -56 .. +42 (strikt ONDER de Rear I/O uitsparing!)
  //  - PSU opening:        y = 28  .. 104, z = -58 .. +82 (met 4x #6-32 ATX gaten rondom!)
  const rearGroup = b.addNode('grp_case_rear');
  const rx = CHASSIS_X_MIN + T / 2; // -225.7

  // Bovenrand boven Rear I/O & achterventilator (y = 364 .. 402)
  b.addBox({ size: [T, 38, W - 2], pos: [rx, 383, 0], mat: steelBlack, parent: rearGroup });
  // Verticale rechterrand achter moederbordplaat (z = -96.5 .. -70.5, y = 18 .. 364)
  b.addBox({ size: [T, 346, 26], pos: [rx, 191, -83.5], mat: steelBlack, parent: rearGroup });
  // Verticale scheidingsstijl tussen Rear I/O (z=-33.5) en 120 mm achterfan (z=-23), y = 207 .. 364
  b.addBox({ size: [T, 157, 11.5], pos: [rx, 285.5, -28.25], mat: steelBlack, parent: rearGroup });
  // Linker buitenrand naast 120 mm fan & slots (z = +91 .. +96.5, y = 18 .. 364)
  b.addBox({ size: [T, 346, 5.5], pos: [rx, 191, 93.75], mat: steelBlack, parent: rearGroup });
  // Middenbalk tussen achterventilator (y=240) en bovenrand PCIe-slots (y=202), rechts van Rear I/O (z = -23 .. +91)
  b.addBox({ size: [T, 38, 114], pos: [rx, 221, 34], mat: steelBlack, parent: rearGroup });
  // Horizontale scheidingsbalk onder Rear I/O (y = 202 .. 207, z = -70.5 .. +91)
  b.addBox({ size: [T, 5, 161.5], pos: [rx, 204.5, 10.25], mat: steelBlack, parent: rearGroup });
  // Vulplaat links van PCIe-slots (+42 .. +91), y = 116 .. 202
  b.addBox({ size: [T, 86, 49], pos: [rx, 159, 66.5], mat: steelBlack, parent: rearGroup });
  // Smalle strook rechts van PCIe-slots (z = -70.5 .. -56, y = 116 .. 202)
  b.addBox({ size: [T, 86, 14.5], pos: [rx, 159, -63.25], mat: steelBlack, parent: rearGroup });
  // Horizontale dwarsbalk op hoogte PSU-tunnel tussen PCIe-slots (y=122) en PSU-opening (y=104)
  b.addBox({ size: [T, 18, 166.5], pos: [rx, 113, 13.25], mat: steelBlack, parent: rearGroup });
  // Onderste rand onder PSU-opening (y = 18 .. 28)
  b.addBox({ size: [T, 10, 166.5], pos: [rx, 23, 13.25], mat: steelBlack, parent: rearGroup });
  // Linker en rechter schroefflenzen naast de PSU-opening (dragen de 4 #6-32 ATX gaten!)
  b.addBox({ size: [T, 76, 12], pos: [rx, 66, -64], mat: steelBlack, parent: rearGroup });
  b.addBox({ size: [T, 76, 10], pos: [rx, 66, 86], mat: steelBlack, parent: rearGroup });

  // 4 exacte #6-32 ATX PSU-montagegaten op de achterwand (0.00 mm afwijking t.o.v. SHP Bronze 600 W!)
  const psuRearHoles = [
    { id: 'bl', y: PSU_Y + 6, z: PSU_Z - 69 },
    { id: 'br', y: PSU_Y + 6, z: PSU_Z + 69 },
    { id: 'tr', y: PSU_Y + 80, z: PSU_Z + 69 },
    { id: 'tl', y: PSU_Y + 64, z: PSU_Z - 69 }
  ];
  for (const h of psuRearHoles) {
    addThreadedHole(b, mats, {
      name: `case_psu_hole_${h.id}`,
      outerRadiusMm: 2.6,
      holeRadiusMm: 1.75,
      depthMm: 1.8,
      pos: [CHASSIS_X_MIN, h.y, h.z],
      rotDeg: [0, 0, 90],
      ringMat: mats.steel,
      parent: rearGroup
    });
  }

  // Zilveren Rear I/O-shield metalen binnenrand strak rond de uitsparing (y = 207..364, z = -69.5..-34.5)
  const ioFrame = b.addNode('grp_rear_io_cutout', { pos: [rx, 285.5, -52.0], parent: rearGroup });
  b.addBox({ size: [2.4, 2.2, 37.2], pos: [0, 78.5, 0], mat: mats.steel, parent: ioFrame });
  b.addBox({ size: [2.4, 2.2, 37.2], pos: [0, -78.5, 0], mat: mats.steel, parent: ioFrame });
  b.addBox({ size: [2.4, 159, 2.2], pos: [0, 0, -18.5], mat: mats.steel, parent: ioFrame });
  b.addBox({ size: [2.4, 159, 2.2], pos: [0, 0, 18.5], mat: mats.steel, parent: ioFrame });

  // Echt open 3D-honingraatrooster achter de 120 mm achterventilator (y = 240..360, z = -23..+91)
  const rearFanGroup = b.addNode('grp_rear_fan_120');
  addHoneycombGrille(b, mats, {
    name: 'case_rear_honeycomb',
    widthZ: 112,
    heightY: 112,
    thicknessX: 1.6,
    hexRadiusMm: 3.6,
    wallMm: 1.25,
    pos: [rx, 300, 34],
    mat: steelBlack,
    parent: rearFanGroup
  });
  // 4 montagevijsjes op de achterwand voor de 120 mm achterventilator (105 x 105 mm)
  for (const dy of [-52.5, 52.5]) {
    for (const dz of [-52.5, 52.5]) {
      addScrew(b, mats, {
        name: `rear_fan_screw_${dy}_${dz}`,
        headRadiusMm: 2.5,
        headHeightMm: 1.4,
        style: 'phillips',
        pos: [CHASSIS_X_MIN, 300 + dy, 34 + dz],
        rotDeg: [0, 0, 90],
        mat: steelBlack,
        parent: rearFanGroup
      });
    }
  }
  // 1x voorgemonteerde 120 mm achterventilator (binnenin achter het honingraatrooster)
  addCoolingFan120(b, mats, {
    name: 'rear_exhaust_fan_120',
    sizeMm: 120,
    thicknessMm: 22,
    withFrame: true,
    withWireGrille: false,
    hubLabel: 'S1000',
    pos: [CHASSIS_X_MIN + T + 11.5, 300, 34],
    rotDeg: [0, 0, -90],
    parent: rearFanGroup
  });
  // Kabeluitgang van de achterste kastventilator (loopt naar SYS_FAN1 op het moederbord)
  b.addNode('port_case_rear_fan_origin', { pos: [-204, 244, -18], parent: rearFanGroup });

  // 4 Micro-ATX PCIe uitbreidingsslots (y = 122..202, strikt onder Rear I/O!)
  addExpansionSlotBay(b, mats, {
    name: 'grp_expansion_slots',
    slotCount: 4,
    pitchMm: 20.0,
    slotWidthZ: 96,
    pos: [rx, 162, -7],
    mat: steelBlack,
    parent: rearGroup
  });

  // --- 3. Moederbordplaat (z = -76 mm) met CPU-cutout, kabeldoorvoeren & 6 messing standoffs ---
  const trayGroup = b.addNode('grp_motherboard_tray');
  // Opgebouwd uit stroken rondom:
  //  - CPU backplate cutout: x = -175 .. -65, y = 240 .. 345
  //  - Kabeldoorvoer top (ATX_12V): x = -195 .. -145, y = 376 .. 392
  //  - Kabeldoorvoer rechtsboven (ATX 24-pin): x = -12 .. +14, y = 258 .. 338
  //  - Kabeldoorvoer rechtsonder (SATA / F_U32): x = -12 .. +14, y = 138 .. 226
  // Linker strook langs achterwand (x = -225 .. -175, y = 116 .. 376)
  b.addBox({ size: [50, 260, T], pos: [-200, 246, TRAY_Z], mat: chassisDark, parent: trayGroup });
  // Bovenstrook boven CPU cutout (x = -145 .. +196, y = 345 .. 400)
  b.addBox({ size: [341, 55, T], pos: [25.5, 372.5, TRAY_Z], mat: chassisDark, parent: trayGroup });
  // Bovenstrook linksboven tussen ATX_12V gat en CPU cutout (x = -195 .. -145, y = 345 .. 376)
  b.addBox({ size: [50, 31, T], pos: [-170, 360.5, TRAY_Z], mat: chassisDark, parent: trayGroup });
  // Bovenrand boven ATX_12V gat (x = -225 .. -145, y = 392 .. 400)
  b.addBox({ size: [80, 8, T], pos: [-185, 396, TRAY_Z], mat: chassisDark, parent: trayGroup });
  // Strook onder CPU cutout (x = -175 .. -12, y = 116 .. 240) — draagt ook de 2,5" SSD-beugel aan -Z!
  b.addBox({ size: [163, 124, T], pos: [-93.5, 178, TRAY_Z], mat: chassisDark, parent: trayGroup });
  // Kolom rechts naast CPU cutout tot kabeldoorvoeren (x = -65 .. -12, y = 240 .. 345)
  b.addBox({ size: [53, 105, T], pos: [-38.5, 292.5, TRAY_Z], mat: chassisDark, parent: trayGroup });
  // Bruggetjes tussen de twee rechter kabeldoorvoeren (x = -12 .. +14; onderste opening loopt van y = 122 .. 226!)
  b.addBox({ size: [26, 6, T], pos: [1, 119, TRAY_Z], mat: chassisDark, parent: trayGroup });
  b.addBox({ size: [26, 32, T], pos: [1, 242, TRAY_Z], mat: chassisDark, parent: trayGroup });
  b.addBox({ size: [26, 7, T], pos: [1, 341.5, TRAY_Z], mat: chassisDark, parent: trayGroup });
  // Voorste deel van de moederbordplaat rechts van de kabeldoorvoeren (x = +14 .. +196, y = 116 .. 345)
  b.addBox({ size: [182, 229, T], pos: [105, 230.5, TRAY_Z], mat: chassisDark, parent: trayGroup });
  // Onderste verticale steunplaat naast PSU-tunnel (laat PSU-vak achteraan open voor makkelijke inbouw van rechts!)
  b.addBox({ size: [110, SHROUD_TOP_Y - FLOOR_Y, T], pos: [141, (SHROUD_TOP_Y + FLOOR_Y) / 2, TRAY_Z], mat: chassisDark, parent: trayGroup });

  // 6 messing afstandsbusjes (M3 standoffs, 6.5 mm hoog) EXACT op de 6 gaten van de Gigabyte A520M S2H!
  const standoffsGroup = b.addNode('grp_mb_standoffs');
  const mbHoleLocalXZ = [
    [-76, -112],
    [68, -112],
    [-86, 42],
    [65, 42],
    [-93, 112],
    [65, 103]
  ];
  for (let i = 0; i < mbHoleLocalXZ.length; i++) {
    const [lx, lz] = mbHoleLocalXZ[i];
    addStandoff(b, mats, {
      name: `mb_standoff_${i + 1}`,
      heightMm: STANDOFF_H,
      radiusMm: 2.8,
      pos: [MB_X + lx, MB_Y - lz, TRAY_Z + T / 2],
      rotDeg: [90, 0, 0],
      parent: standoffsGroup
    });
  }

  // Functionele mount-node voor het Micro-ATX moederbord (rotDeg [90, 0, 0] -> PCB top kijkt naar +Z!)
  b.addNode('mount_motherboard', {
    pos: [MB_X, MB_Y, MB_Z],
    rotDeg: [90, 0, 0]
  });

  // --- 4. Gesloten PSU-tunnel (shroud) + ontkoppelde PSU-voetjes + HDD-kooi met koelsleuven ---
  const shroudGroup = b.addNode('grp_psu_shroud');
  const shroudXMin = CHASSIS_X_MIN + T; // -224.9
  const shroudXMax = 164.0;
  const shroudLen = shroudXMax - shroudXMin; // 388.9 mm
  const shroudCx = (shroudXMin + shroudXMax) / 2; // -30.45

  // Linker zijwand van de PSU-tunnel (+Z zijde, z = +93.5) met subtiel Sharkoon-reliëf (zie datasheet p. 3 & 4)
  b.addBox({
    name: 'psu_shroud_side',
    size: [shroudLen, SHROUD_TOP_Y - FLOOR_Y, T],
    pos: [shroudCx, (SHROUD_TOP_Y + FLOOR_Y) / 2, 93.5],
    mat: steelBlack,
    faceMats: { front: shroudFaceMat },
    parent: shroudGroup
  });
  // Voorste afsluitwand van de PSU-tunnel (x = +164, laat ruimte voor de voorste 120 mm fan/radiator!)
  b.addBox({
    name: 'psu_shroud_front',
    size: [T, SHROUD_TOP_Y - FLOOR_Y, 168],
    pos: [shroudXMax, (SHROUD_TOP_Y + FLOOR_Y) / 2, 9.5],
    mat: steelBlack,
    parent: shroudGroup
  });

  // Bovenplaat van de PSU-tunnel (y = 116 mm):
  //  - Laat langs de moederbordplaat (z = -75.2 .. -46) een ruime kabeldoorvoersleuf open voor F_AUDIO/F_PANEL/F_U32!
  //  - Bevat vooraan (x = +35 .. +120, z = +10 .. +74) de karakteristieke ventilatiesleuven voor de HDD-kooi!
  b.addBox({
    name: 'psu_shroud_top_rear',
    size: [260, T, 140],
    pos: [-94.9, SHROUD_TOP_Y - T / 2, 24.0],
    mat: steelBlack,
    parent: shroudGroup
  });
  // Voorste randstroken rondom de HDD-ventilatiesleuven (x = +35 .. +164)
  b.addBox({ size: [44, T, 140], pos: [142, SHROUD_TOP_Y - T / 2, 24.0], mat: steelBlack, parent: shroudGroup });
  b.addBox({ size: [85, T, 56], pos: [77.5, SHROUD_TOP_Y - T / 2, -18.0], mat: steelBlack, parent: shroudGroup });
  b.addBox({ size: [85, T, 20], pos: [77.5, SHROUD_TOP_Y - T / 2, 84], mat: steelBlack, parent: shroudGroup });
  // 8 echte open ventilatiesleuven boven de HDD-kooi (zie datasheet p. 3 & 4 "Air Vents for Optimal Cooling of Drives")
  for (let i = 0; i < 8; i++) {
    const vx = 40 + i * 10.5;
    b.addBox({ size: [4.2, T, 64], pos: [vx, SHROUD_TOP_Y - T / 2, 42], mat: steelBlack, parent: shroudGroup });
  }

  // 4 ontkoppelde rubber PSU-voetjes op de bodem van de tunnel (zie datasheet p. 5 "Decoupled Power Supply Mounting")
  for (const px of [PSU_X - 52, PSU_X + 52]) {
    for (const pz of [PSU_Z - 58, PSU_Z + 58]) {
      b.addBox({
        size: [18, 4.0, 14],
        pos: [px, FLOOR_Y + T + 2.0, pz],
        mat: rubberPad,
        parent: shroudGroup
      });
    }
  }

  // Verplaatsbare 3,5"/2,5" HDD-kooi in het voorste deel van de PSU-tunnel (zichtbaar vanaf de rechterzijde -Z!)
  const hddCageGroup = b.addNode('grp_hdd_cage', { pos: [74, FLOOR_Y + T + 44, 18] });
  b.addBox({ size: [128, 2.0, 108], pos: [0, 42, 0], mat: chassisDark, parent: hddCageGroup });
  b.addBox({ size: [128, 84, 2.0], pos: [0, 0, 53], mat: chassisDark, parent: hddCageGroup });
  // 2 uittrekbare HDD-sledes binnenin de kooi
  for (const sy of [-18, 16]) {
    b.addBox({ size: [122, 3.0, 102], pos: [0, sy, 0], mat: mats.darkGreyPlastic, parent: hddCageGroup });
    b.addBox({ size: [6, 12, 4], pos: [-61, sy + 5, -48], mat: mats.blackPlastic, parent: hddCageGroup });
  }

  // Functionele mount-node voor de ATX-voeding
  b.addNode('mount_psu', {
    pos: [PSU_X, PSU_Y, PSU_Z],
    rotDeg: [0, 0, 0]
  });

  // --- 5. 2,5"-SSD montagebeugel achter de moederbordplaat (-Z) ---
  const ssdBracketGroup = b.addNode('grp_ssd_bracket');
  addDriveBracket25(b, mats, {
    name: 'rear_ssd_bracket_25',
    pos: [-115, 185, TRAY_Z - T / 2 - 1.4],
    mat: steelBlack,
    parent: ssdBracketGroup
  });
  // Functionele mount-node voor de Intenso 2,5" SSD (rotDeg [90, 0, 180] -> geel-zwart label kijkt rechtop naar -Z, SATA omlaag!)
  b.addNode('mount_ssd_rear', {
    pos: [-115, 185, TRAY_Z - T / 2 - 2.2],
    rotDeg: [90, 0, 180]
  });

  // --- 6. Verwijderbare 5,25" drive-bay kooi bovenaan-voorin + 120 mm voorventilator + voor-stoffilter ---
  const bay525Group = b.addNode('grp_bay_525', { pos: [130, 353, 8] });
  b.addBox({ size: [132, 46, T], pos: [0, 0, 74], mat: chassisDark, parent: bay525Group });
  b.addBox({ size: [132, T, 148], pos: [0, -23, 0], mat: chassisDark, parent: bay525Group });
  b.addBox({ size: [132, T, 148], pos: [0, 23, 0], mat: chassisDark, parent: bay525Group });

  // Stalen voorwand van het chassis (x = +195.7) met grote opening voor 2x 120/140 mm fans + ovale sleuven
  const frontChassisGroup = b.addNode('grp_front_fan_bay');
  const fcx = CHASSIS_X_MAX - T / 2;
  // Boven- en onderrand + zijstijlen van de stalen voorwand (opening: y = 44 .. 320, z = -56 .. +76)
  b.addBox({ size: [T, 24, W - 2], pos: [fcx, ROOF_Y - 12, 0], mat: chassisDark, parent: frontChassisGroup });
  b.addBox({ size: [T, 26, W - 2], pos: [fcx, FLOOR_Y + 13, 0], mat: chassisDark, parent: frontChassisGroup });
  b.addBox({ size: [T, 340, 41], pos: [fcx, 210, -76], mat: chassisDark, parent: frontChassisGroup });
  b.addBox({ size: [T, 340, 21], pos: [fcx, 210, 86], mat: chassisDark, parent: frontChassisGroup });
  // 1x voorgemonteerde 120 mm voorventilator (onderste positie, conform datasheet p. 5 & 6)
  addCoolingFan120(b, mats, {
    name: 'front_intake_fan_120',
    sizeMm: 120,
    thicknessMm: 22,
    withFrame: true,
    withWireGrille: false,
    hubLabel: 'S1000',
    pos: [CHASSIS_X_MAX - T - 11.5, 118, 10],
    rotDeg: [0, 0, 90],
    parent: frontChassisGroup
  });

  // Afneembaar voor-stoffilter direct vóór het stalen voorframe (zie datasheet p. 5)
  const frontFilterGroup = b.addNode('grp_front_dust_filter');
  addDustFilter(b, mats, {
    name: 'front_dust_filter',
    lengthX: 274,
    widthZ: 132,
    thicknessY: 2.2,
    ribsX: 4,
    ribsZ: 2,
    withPullTab: false,
    pos: [CHASSIS_X_MAX + 2.2, 182, 10],
    rotDeg: [0, 0, 90],
    parent: frontFilterGroup
  });

  // --- 7. Strak zwart Sharkoon S1000 voorpaneel (+X) met zij-luchtinlaten & Front I/O bovenaan ---
  const frontBezelGroup = b.addNode('grp_front_bezel');
  // Hoofdplaat midden-voorzijde (x = +206 .. +226.5, z = -70 .. +70, y = 18 .. 374) met Sharkoon-logo & 5,25"-naad
  b.addBox({
    name: 'front_bezel_center',
    size: [20.5, 356, 140],
    pos: [216.25, 196, 0],
    mat: bezelPlastic,
    faceMats: { right: frontFaceMat },
    parent: frontBezelGroup
  });
  // Bovenrand boven het Front I/O-paneel (y = 396 .. 402)
  b.addBox({ size: [30, 6, W], pos: [211.5, 399, 0], mat: bezelPlastic, parent: frontBezelGroup });

  // Linker & rechter afgeschuinde zijstijlen van het voorpaneel MET verticale luchtinlaatsleuven!
  for (const side of [-1, 1]) {
    // Voorste verticale zijstrook (sluit aan op het middenpaneel)
    b.addBox({
      size: [20, 378, 25],
      pos: [216.5, 207, side * 83.5],
      mat: bezelPlastic,
      parent: frontBezelGroup
    });
    // Zijwand met verticale luchtinlaatsleuven (x = +197 .. +207)
    b.addBox({
      size: [10.5, 378, 4.5],
      pos: [201.8, 207, side * 95.2],
      mat: bezelPlastic,
      parent: frontBezelGroup
    });
    // 26 karakteristieke horizontale luchtinlaatsleuven langs beide zijkanten van het voorpaneel
    for (let i = 0; i < 26; i++) {
      const sy = 44 + i * 11.8;
      b.addBox({
        size: [7.8, 5.2, 5.2],
        pos: [202.0, sy, side * 95.3],
        mat: ventDark,
        parent: frontBezelGroup
      });
    }
  }

  // Front I/O-paneel bovenaan het voorpaneel (y = 385, x = +226.0)
  const frontIoGroup = b.addNode('grp_front_io');
  addFrontIoPanel(b, mats, {
    name: 'case_front_io',
    widthZ: 140,
    heightY: 22,
    pos: [225.8, 385, 0],
    parent: frontIoGroup
  });

  // Interne uitgangsnodes voor de behuizingskabels (komen recht uit de open kabelsleuf langs de moederbordplaat!)
  b.addNode('port_case_f_panel_origin', { pos: [-94, 114, -64], parent: frontIoGroup });
  b.addNode('port_case_fpanel_pled_origin', { pos: [-98, 114, -64], parent: frontIoGroup });
  b.addNode('port_case_fpanel_pw_origin', { pos: [-95, 114, -64], parent: frontIoGroup });
  b.addNode('port_case_fpanel_hdd_origin', { pos: [-92, 114, -64], parent: frontIoGroup });
  b.addNode('port_case_fpanel_res_origin', { pos: [-89, 114, -64], parent: frontIoGroup });
  b.addNode('port_case_f_u32_origin', { pos: [-71, 114, -64], parent: frontIoGroup });
  b.addNode('port_case_f_audio_origin', { pos: [-201, 114, -64], parent: frontIoGroup });

  // --- 8. Mount-nodes voor beide afneembare metalen zijpanelen ---
  b.addNode('mount_sidepanel_left', { pos: [CHASSIS_CX, (FLOOR_Y + ROOF_Y) / 2, W / 2 - T / 2] });
  b.addNode('mount_sidepanel_right', { pos: [CHASSIS_CX, (FLOOR_Y + ROOF_Y) / 2, -(W / 2 - T / 2)] });

  // --- 9. Inspectie-aandachtspunten en detail-ankers (Verken-modus) ---
  b.addNode('inspect_case_front', { pos: [226, 230, 0] });
  b.addNode('inspect_case_front_io', { pos: [226, 385, 0] });
  b.addNode('inspect_case_front_filter', { pos: [198, 175, 10] });
  b.addNode('inspect_case_bay525', { pos: [140, 353, 8] });

  b.addNode('inspect_case_rear', { pos: [-226, 210, 0] });
  b.addNode('inspect_case_rear_io', { pos: [-226, 285.5, -52.0] });
  b.addNode('inspect_case_rear_fan', { pos: [-226, 300, 34] });
  b.addNode('inspect_case_pcie_slots', { pos: [-226, 162, -7] });
  b.addNode('inspect_case_psu_cutout', { pos: [-226, 66, 12] });

  b.addNode('inspect_case_interior', { pos: [-40, 220, 10] });
  b.addNode('inspect_case_standoffs', { pos: [MB_X, MB_Y, MB_Z] });
  b.addNode('inspect_case_psu_shroud', { pos: [-30, 70, 94] });
  b.addNode('inspect_case_bottom_filter', { pos: [PSU_X, FLOOR_Y - 2, PSU_Z] });

  b.addNode('inspect_case_backside', { pos: [-90, 200, -82] });
  b.addNode('inspect_case_ssd_bracket', { pos: [-115, 185, -82] });
  b.addNode('inspect_case_hdd_cage', { pos: [74, 64, -40] });

  await b.writeGlb(outGlbPath);
}
