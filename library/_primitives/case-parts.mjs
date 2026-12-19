/**
 * Herbruikbare 3D-behuizingsbouwblokken (in millimeters):
 * - Front I/O-paneel (aan/uit-knop met LED-ring, reset, HDD-LED, 2x USB 3.0 Type-A, 2x 3,5 mm audio)
 * - PCIe uitbreidingsslot-rek (Micro-ATX 4 slots / ATX 7 slots) met geventileerde plaatjes & schroeven
 * - Afneembaar stoffilter (fijnmazig rooster met kader, ribben en treklipje)
 * - 2,5"-SSD montagebeugel / slede met enkele duimschroef (SFF-8201)
 * - Schuine behuizingsvoet met rubberen antislip-pad
 *
 * Gedeeld tussen PC-behuizingen, 19"-racks, netwerkswitches en industriële schakelkasten.
 */

import { svgToPng } from './gltf-builder.mjs';
import { addScrew, addThreadedHole } from './mechanical-parts.mjs';
import { addAudioJack, addUsbAPort } from './rear-io-connectors.mjs';

/**
 * Herbruikbaar Front I/O-paneel (kijkt standaard naar +X, breedte langs Z, hoogte langs Y).
 * Lay-out van links (+Z, moederbordzijde) naar rechts (-Z), exact conform Sharkoon S1000 foto's:
 *   [Audio koptelefoon] [Audio mic]  [USB 3.0] [USB 3.0]  [HDD LED + Reset]  [Power knop met blauwe LED]
 */
export function addFrontIoPanel(
  b,
  mats,
  {
    name = 'front_io_panel',
    widthZ = 148,
    heightY = 24,
    pos = [0, 0, 0],
    rotDeg = [0, 0, 0],
    parent = b.root
  }
) {
  const group = b.addNode(name, { pos, rotDeg, parent });

  const ioPlateMat = b.material('mat_case_front_io_plate', {
    color: [0.09, 0.095, 0.11, 1],
    metallic: 0.14,
    roughness: 0.42
  });
  const bezelTrimMat = b.material('mat_case_front_io_trim', {
    color: [0.16, 0.17, 0.20, 1],
    metallic: 0.35,
    roughness: 0.38
  });

  // Aan/uit-knop met scherp power-symbool + aparte lichtgevende Power-LED ring (aan/uit animeerbaar!)
  const powerBtnSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160">
    <rect width="160" height="160" rx="14" fill="#171b23"/>
    <rect x="8" y="8" width="144" height="144" rx="10" fill="#1e232e" stroke="#3b4558" stroke-width="4"/>
    <path d="M 52 52 A 38 38 0 1 0 108 52" fill="none" stroke="#dbeafe" stroke-width="11" stroke-linecap="round"/>
    <line x1="80" y1="34" x2="80" y2="78" stroke="#dbeafe" stroke-width="11" stroke-linecap="round"/>
  </svg>`;
  const powerBtnMat = b.material('mat_front_power_btn', {
    color: [1, 1, 1, 1],
    metallic: 0.12,
    roughness: 0.34,
    pngBuffer: svgToPng(powerBtnSvg, 160)
  });
  const powerLedMat = b.material('mat_front_power_led', {
    color: [0.18, 0.68, 1.0, 1],
    metallic: 0.04,
    roughness: 0.22
  });

  const ledRedMat = b.material('mat_front_hdd_led_red', {
    color: [0.92, 0.18, 0.16, 1],
    metallic: 0.05,
    roughness: 0.25
  });
  const pcbMat = b.material('mat_front_io_pcb', {
    color: [0.07, 0.28, 0.15, 1],
    metallic: 0.1,
    roughness: 0.55
  });

  // Achterliggende kunststof drager + groene Front I/O PCB binnenin (cableless front panel design!)
  b.addBox({
    name: `${name}_carrier`,
    size: [10, heightY, widthZ],
    pos: [-5.5, 0, 0],
    mat: ioPlateMat,
    parent: group
  });
  b.addBox({
    name: `${name}_pcb`,
    size: [18, 2.0, widthZ - 14],
    pos: [-14, -4, 0],
    mat: pcbMat,
    parent: group
  });
  // Subtiele boven- en onderrand rond het I/O-paneel
  b.addBox({ size: [2.2, 1.4, widthZ], pos: [-0.2, heightY / 2 - 0.7, 0], mat: bezelTrimMat, parent: group });
  b.addBox({ size: [2.2, 1.4, widthZ], pos: [-0.2, -(heightY / 2 - 0.7), 0], mat: bezelTrimMat, parent: group });

  // 1. 2x 3,5 mm audiojacks links (+Z): koptelefoon (z = +50) en microfoon (z = +36)
  // addAudioJack kijkt naar -X -> draai 180° rond Y om naar +X te kijken!
  addAudioJack(b, mats, {
    name: `${name}_headphone`,
    x: 0.2,
    y: 0,
    z: 50,
    rotDeg: [0, 180, 0],
    ringMat: mats.blackPlastic,
    parent: group
  });
  addAudioJack(b, mats, {
    name: `${name}_microphone`,
    x: 0.2,
    y: 0,
    z: 36,
    rotDeg: [0, 180, 0],
    ringMat: mats.blackPlastic,
    parent: group
  });

  // 2. 2x blauwe USB 3.0 Type-A poorten in het midden (z = +15 en z = -4)
  addUsbAPort(b, mats, {
    name: `${name}_usb3_1`,
    x: 0.4,
    y: 0,
    z: 15,
    rotDeg: [0, 180, 0],
    usb3: true,
    parent: group
  });
  addUsbAPort(b, mats, {
    name: `${name}_usb3_2`,
    x: 0.4,
    y: 0,
    z: -4,
    rotDeg: [0, 180, 0],
    usb3: true,
    parent: group
  });

  // 3. Kleine rode HDD-activiteits-LED + verzonken Reset-knop (z = -24)
  b.addCylinder({
    name: `${name}_hdd_led`,
    radiusTop: 1.5,
    radiusBottom: 1.5,
    height: 1.6,
    segments: 14,
    pos: [0.3, 3.2, -23],
    rotDeg: [0, 0, -90],
    mat: ledRedMat,
    parent: group
  });
  b.addCylinder({
    name: `${name}_reset_btn`,
    radiusTop: 2.3,
    radiusBottom: 2.3,
    height: 2.0,
    segments: 16,
    pos: [0.4, -3.2, -23],
    rotDeg: [0, 0, -90],
    mat: bezelTrimMat,
    parent: group
  });

  // 4. Vierkante Power-knop met aparte aanstuurbare blauwe Power-LED ring rechts (z = -46)
  b.addBox({
    name: `${name}_power_bezel`,
    size: [2.4, 17.6, 17.6],
    pos: [-0.4, 0, -46],
    mat: bezelTrimMat,
    parent: group
  });
  // Lichtgevende blauwe Power-LED kader rond de aan/uit-knop (4 randstroken in één node!)
  const ledRingGroup = b.addNode(`${name}_power_led`, { pos: [0.3, 0, -46], parent: group });
  b.addBox({ size: [1.6, 1.5, 16.0], pos: [0, 7.25, 0], mat: powerLedMat, parent: ledRingGroup });
  b.addBox({ size: [1.6, 1.5, 16.0], pos: [0, -7.25, 0], mat: powerLedMat, parent: ledRingGroup });
  b.addBox({ size: [1.6, 13.0, 1.5], pos: [0, 0, 7.25], mat: powerLedMat, parent: ledRingGroup });
  b.addBox({ size: [1.6, 13.0, 1.5], pos: [0, 0, -7.25], mat: powerLedMat, parent: ledRingGroup });
  // Beweegbare drukkap van de aan/uit-knop (drukt naar -X in bij press-button animatie!)
  b.addBox({
    name: `${name}_power_btn`,
    size: [3.2, 12.6, 12.6],
    pos: [1.2, 0, -46],
    mat: ioPlateMat,
    faceMats: { right: powerBtnMat },
    parent: group
  });

  return group;
}

/**
 * Herbruikbaar PCIe uitbreidingsslot-rek aan de achterzijde (-X) van een PC-behuizing.
 * Standaard 4 slots voor Micro-ATX (pitch 20.32 mm), met geventileerde slotplaatjes,
 * bevestigingsschroeven en verticale zij-uitsparing.
 */
export function addExpansionSlotBay(
  b,
  mats,
  {
    name = 'expansion_slots',
    slotCount = 4,
    pitchMm = 20.32,
    slotWidthZ = 98,
    pos = [0, 0, 0],
    mat = null,
    parent = b.root
  }
) {
  const group = b.addNode(name, { pos, parent });
  const steelBlack =
    mat ||
    b.material('mat_case_slot_steel', {
      color: [0.10, 0.105, 0.12, 1],
      metallic: 0.56,
      roughness: 0.46
    });
  const bracketMat = b.material('mat_case_slot_cover', {
    color: [0.13, 0.14, 0.16, 1],
    metallic: 0.62,
    roughness: 0.42
  });
  const darkSlotMat = b.material('mat_case_slot_vent_dark', {
    color: [0.025, 0.028, 0.035, 1],
    metallic: 0.1,
    roughness: 0.85
  });

  const totalH = slotCount * pitchMm;
  const topY = totalH / 2;

  // Scheidingsribben tussen de uitbreidingsslots (horizontale stalen bruggetjes)
  for (let i = 0; i <= slotCount; i++) {
    const y = topY - i * pitchMm;
    b.addBox({
      size: [1.8, 3.6, slotWidthZ + 6],
      pos: [0, y, 0],
      mat: steelBlack,
      parent: group
    });
  }

  // Geventileerde uitbreidingsslot-plaatjes (herbruikbare geperforeerde brackets)
  for (let i = 0; i < slotCount; i++) {
    const cy = topY - (i + 0.5) * pitchMm;
    const coverH = pitchMm - 4.2;
    b.addBox({
      name: `${name}_cover_${i + 1}`,
      size: [1.4, coverH, slotWidthZ - 2],
      pos: [1.2, cy, 0],
      mat: bracketMat,
      parent: group
    });
    // 8 ventilatiesleuven per slotplaatje
    for (let s = 0; s < 8; s++) {
      const sz = -slotWidthZ * 0.36 + s * (slotWidthZ * 0.72 / 7);
      b.addBox({
        size: [1.8, coverH * 0.48, 5.2],
        pos: [1.15, cy, sz],
        mat: darkSlotMat,
        parent: group
      });
    }
    // Montagevijs aan de bovenzijde (+Z zijde, conform ATX-beugel)
    addScrew(b, mats, {
      name: `${name}_screw_${i + 1}`,
      headRadiusMm: 2.3,
      headHeightMm: 1.4,
      style: 'hex-flange',
      pos: [-0.8, cy, slotWidthZ / 2 + 5.5],
      rotDeg: [0, 0, 90],
      mat: steelBlack,
      parent: group
    });
  }

  // Verticale klemplaat/bevestigingsrand rechts naast de slots (+Z)
  b.addBox({
    size: [3.2, totalH + 6, 13],
    pos: [-1.2, 0, slotWidthZ / 2 + 6],
    mat: steelBlack,
    parent: group
  });

  return group;
}

/**
 * Herbruikbaar afneembaar stoffilter (fijn nylon/PVC gaas in kunststof frame met ribben).
 * Standaard plat in het XZ-vlak (dikte langs Y, ideaal voor bodemfilter);
 * gebruik `rotDeg: [0, 0, 90]` voor verticaal voor-stoffilter in het YZ-vlak.
 */
export function addDustFilter(
  b,
  mats,
  {
    name = 'dust_filter',
    lengthX = 148,
    widthZ = 132,
    thicknessY = 2.4,
    ribsX = 3,
    ribsZ = 2,
    withPullTab = true,
    pos = [0, 0, 0],
    rotDeg = [0, 0, 0],
    parent = b.root
  }
) {
  const group = b.addNode(name, { pos, rotDeg, parent });
  const frameMat = b.material('mat_dust_filter_frame', {
    color: [0.09, 0.095, 0.11, 1],
    metallic: 0.08,
    roughness: 0.52
  });

  // Fijnmazige geperforeerde gaastextuur (duidelijk herkenbaar als stoffilter)
  const dots = [];
  for (let y = 8; y < 256; y += 12) {
    for (let x = 8; x < 256; x += 12) {
      dots.push(`<circle cx="${x}" cy="${y}" r="3.4" fill="#090a0d"/>`);
    }
  }
  const meshSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
    <rect width="256" height="256" fill="#2c313b"/>
    ${dots.join('')}
  </svg>`;
  const meshMat = b.material('mat_dust_filter_mesh', {
    color: [1, 1, 1, 1],
    metallic: 0.12,
    roughness: 0.68,
    pngBuffer: svgToPng(meshSvg, 256)
  });

  const border = 5.5;
  // 4 buitenranden van het kunststof filterkader
  b.addBox({ size: [lengthX, thicknessY, border], pos: [0, 0, -(widthZ / 2 - border / 2)], mat: frameMat, parent: group });
  b.addBox({ size: [lengthX, thicknessY, border], pos: [0, 0, widthZ / 2 - border / 2], mat: frameMat, parent: group });
  b.addBox({ size: [border, thicknessY, widthZ - border * 2], pos: [-(lengthX / 2 - border / 2), 0, 0], mat: frameMat, parent: group });
  b.addBox({ size: [border, thicknessY, widthZ - border * 2], pos: [lengthX / 2 - border / 2, 0, 0], mat: frameMat, parent: group });

  // Interne verstevigingsribben
  for (let i = 1; i <= ribsX; i++) {
    const rx = -lengthX / 2 + (lengthX * i) / (ribsX + 1);
    b.addBox({ size: [2.6, thicknessY * 0.9, widthZ - border * 2], pos: [rx, 0, 0], mat: frameMat, parent: group });
  }
  for (let j = 1; j <= ribsZ; j++) {
    const rz = -widthZ / 2 + (widthZ * j) / (ribsZ + 1);
    b.addBox({ size: [lengthX - border * 2, thicknessY * 0.9, 2.6], pos: [0, 0, rz], mat: frameMat, parent: group });
  }

  // Fijnmazig filtergaas in het frame
  b.addBox({
    name: `${name}_mesh`,
    size: [lengthX - border * 1.8, 0.7, widthZ - border * 1.8],
    pos: [0, 0, 0],
    mat: frameMat,
    faceMats: { top: meshMat, bottom: meshMat },
    parent: group
  });

  // Treklipje aan de -X rand (om het filter vlot onder de kast of achter het front uit te schuiven)
  if (withPullTab) {
    b.addBox({
      name: `${name}_pull_tab`,
      size: [9, thicknessY + 1.2, 26],
      pos: [-(lengthX / 2 + 4), -0.4, 0],
      mat: frameMat,
      parent: group
    });
  }

  return group;
}

/**
 * Herbruikbare 2,5"-SSD montagebeugel / slede (zoals achter de moederbordplaat van de Sharkoon S1000).
 * Lokale oriëntatie: achterplaat ligt op z = 0 (dikte 1.6 mm), SSD schroeft aan de -Z kant,
 * bevestigingsduimschroef zit bovenaan (+Y).
 */
export function addDriveBracket25(
  b,
  mats,
  {
    name = 'ssd_bracket_25',
    pos = [0, 0, 0],
    rotDeg = [0, 0, 0],
    mat = null,
    parent = b.root
  }
) {
  const group = b.addNode(name, { pos, rotDeg, parent });
  const plateMat =
    mat ||
    b.material('mat_case_bracket_black', {
      color: [0.11, 0.115, 0.135, 1],
      metallic: 0.58,
      roughness: 0.44
    });

  // Hoofdplaat (76 mm breed langs X x 106 mm hoog langs Y x 1.6 mm dik langs Z)
  b.addBox({
    name: `${name}_plate`,
    size: [76, 106, 1.6],
    pos: [0, 0, 0],
    mat: plateMat,
    parent: group
  });
  // Omgezette zijgeleiders (houden de 2,5" SSD netjes op zijn plaats)
  b.addBox({ size: [2.0, 92, 7.2], pos: [-38.5, 0, -3.6], mat: plateMat, parent: group });
  b.addBox({ size: [2.0, 92, 7.2], pos: [38.5, 0, -3.6], mat: plateMat, parent: group });

  // Bovenste bevestigingslip + gekartelde duimschroef (1 vijs om hele slede uit de kast te nemen!)
  b.addBox({ size: [22, 14, 1.6], pos: [0, 59, 0], mat: plateMat, parent: group });
  addScrew(b, mats, {
    name: `${name}_thumbscrew`,
    headRadiusMm: 4.4,
    headHeightMm: 5.5,
    style: 'thumbscrew',
    pos: [0, 60, -0.8],
    rotDeg: [-90, 0, 0],
    mat: plateMat,
    parent: group
  });

  // 2 onderste inhakingslipjes (schuiven in gleufjes van de moederbordplaat)
  b.addBox({ size: [12, 8, 2.4], pos: [-22, -55, 1.2], mat: plateMat, parent: group });
  b.addBox({ size: [12, 8, 2.4], pos: [22, -55, 1.2], mat: plateMat, parent: group });

  // 4 SFF-8201 M3-schroefgaten op de beugel (61.72 x 76.60 mm)
  for (const hx of [-30.86, 30.86]) {
    for (const hy of [-36.0, 40.6]) {
      addThreadedHole(b, mats, {
        name: `${name}_m3_${hx < 0 ? 'l' : 'r'}_${hy < 0 ? 'b' : 't'}`,
        outerRadiusMm: 2.3,
        holeRadiusMm: 1.5,
        depthMm: 1.6,
        pos: [hx, hy, -0.8],
        rotDeg: [-90, 0, 0],
        parent: group
      });
    }
  }

  return group;
}

/**
 * Herbruikbare schuine PC-behuizingsvoet met rubberen antislip-pad onderaan (y = 0 .. heightMm).
 */
export function addCaseFoot(
  b,
  mats,
  {
    name = 'case_foot',
    lengthX = 52,
    widthZ = 34,
    heightMm = 18,
    pos = [0, 0, 0],
    parent = b.root
  }
) {
  const group = b.addNode(name, { pos, parent });
  const footMat = b.material('mat_case_foot_plastic', {
    color: [0.08, 0.085, 0.098, 1],
    metallic: 0.08,
    roughness: 0.56
  });
  const rubberMat = b.material('mat_case_foot_rubber', {
    color: [0.05, 0.052, 0.06, 1],
    metallic: 0.02,
    roughness: 0.9
  });

  // Getrapte voet (breder bovenaan, iets smaller onderaan zoals op de Sharkoon S1000)
  b.addBox({ size: [lengthX, heightMm * 0.45, widthZ], pos: [0, heightMm * 0.775, 0], mat: footMat, parent: group });
  b.addBox({
    size: [lengthX - 7, heightMm * 0.45, widthZ - 5],
    pos: [0, heightMm * 0.325, 0],
    mat: footMat,
    parent: group
  });
  // Antislip rubber pad (y = 0 .. 2 mm)
  b.addBox({
    size: [lengthX - 10, 2.0, widthZ - 8],
    pos: [0, 1.0, 0],
    mat: rubberMat,
    parent: group
  });

  return group;
}
