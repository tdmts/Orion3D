/**
 * Procedurele glTF 2.0 (.glb) generator voor de Sharkoon SHP Bronze 600 W ATX-voeding.
 *
 * Bron: ICEES/datasheets/ds-shp-bronze-en-07.pdf + ICEES/img/voeding-shp-bronze.jpg
 * Afmetingen (L x B x H): 140 mm (X) x 150 mm (Z) x 86 mm (Y)
 * Oriëntatie (identiek aan inbouwpositie in de Sharkoon S1000-behuizing):
 * - Achterzijde (-X, x = -70 mm): IEC C14 netentree, I/O-schakelaar, open 3D-honingraat + interne spoel/elco's, 4x #6-32 ATX-gaten.
 * - Voorzijde (+X, x = +70 mm): rubber kabeldoorvoertule met vaste zwarte kabelbundels (ATX 24-pin, ATX_12V 8-pin, SATA-power).
 * - Linker zijvlak (+Z, z = +75 mm): haarscherp Sharkoon SHP Bronze 600 W typeplaatje met volledige railtabel (rechtop leesbaar).
 * - Onderzijde (-Y, y = 0 mm): 120 mm ventilator + zwart cirkelvormig draadrooster; anchor_psu_mount op [0, 0, 0].
 */

import { GltfPartBuilder, svgToPng } from '../../_primitives/gltf-builder.mjs';
import { getCommonMaterials } from '../../_primitives/pc-connectors.mjs';
import { addScrew, addThreadedHole } from '../../_primitives/mechanical-parts.mjs';
import {
  addCoolingFan120,
  addHoneycombGrille,
  addIecC14Inlet,
  addRockerSwitch
} from '../../_primitives/power-cooling.mjs';

const L = 140; // X (diepte/lengte)
const H = 86;  // Y (hoogte)
const W = 150; // Z (breedte)
const T = 1.6; // plaatdikte staal

function createShpBronzeLabelSvg() {
  // Gebaseerd op ICEES/img/voeding-shp-bronze.jpg en exacte 600 W tabel uit ds-shp-bronze-en-07.pdf
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="720" viewBox="0 0 1200 720">
    <!-- Matzwarte stalen achtergrond -->
    <rect width="1200" height="720" fill="#131519"/>

    <!-- Hoofdsticker met subtiele grijze rand -->
    <rect x="38" y="34" width="1124" height="652" rx="14" fill="#0d0e11" stroke="#303540" stroke-width="4"/>

    <!-- Bovenbalk: Sharkoon logo links, SHP BRONZE rechts -->
    <g fill="#f0f2f6" font-family="Arial">
      <!-- Gestileerd Sharkoon vin-symbool -->
      <path d="M 88 122 C 102 82, 134 66, 152 64 C 134 86, 132 108, 146 124 C 122 118, 102 120, 88 122 Z" fill="#f0f2f6"/>
      <text x="164" y="116" font-weight="900" font-size="44" letter-spacing="1">Sharkoon</text>
    </g>

    <g font-family="Arial" text-anchor="end">
      <text x="1116" y="128" font-weight="900" font-size="88" fill="#f4f6f9" letter-spacing="4">SHP</text>
      <text x="1116" y="168" font-weight="800" font-size="30" fill="#c7833d" letter-spacing="8">BRONZE</text>
    </g>
    <line x1="76" y1="186" x2="1124" y2="186" stroke="#2c313b" stroke-width="3"/>

    <!-- Linkerkolom: volledige elektrische specificatietabel (exact 600 W uit ds-shp-bronze-en-07.pdf) -->
    <g transform="translate(76, 206)">
      <!-- Kader rond tabel -->
      <rect x="0" y="0" width="668" height="444" rx="8" fill="#171a20" stroke="#6d7482" stroke-width="2.5"/>

      <!-- Rij 1: Model -->
      <rect x="0" y="0" width="668" height="48" rx="6" fill="#232832"/>
      <text x="16" y="32" font-family="Arial" font-weight="700" font-size="22" fill="#d0d6e0">Model</text>
      <text x="410" y="33" text-anchor="middle" font-family="Arial" font-weight="900" font-size="25" fill="#ffffff">SHP Bronze 600W</text>
      <line x1="0" y1="48" x2="668" y2="48" stroke="#6d7482" stroke-width="2"/>
      <line x1="158" y1="0" x2="158" y2="444" stroke="#6d7482" stroke-width="2"/>

      <!-- Rij 2-3: AC Input -->
      <text x="16" y="88" font-family="Arial" font-weight="700" font-size="20" fill="#cfd5df">Input (AC)</text>
      <text x="242" y="76" text-anchor="middle" font-family="Arial" font-weight="700" font-size="18" fill="#b7beca">Input Voltage</text>
      <text x="418" y="76" text-anchor="middle" font-family="Arial" font-weight="700" font-size="18" fill="#b7beca">Current</text>
      <text x="582" y="76" text-anchor="middle" font-family="Arial" font-weight="700" font-size="18" fill="#b7beca">Frequency</text>
      <line x1="158" y1="90" x2="668" y2="90" stroke="#4a505c" stroke-width="1.5"/>
      <text x="242" y="122" text-anchor="middle" font-family="Consolas" font-weight="700" font-size="21" fill="#ffffff">100 - 240 V</text>
      <text x="418" y="122" text-anchor="middle" font-family="Consolas" font-weight="700" font-size="21" fill="#ffffff">10 A - 5 A</text>
      <text x="582" y="122" text-anchor="middle" font-family="Consolas" font-weight="700" font-size="21" fill="#ffffff">47 - 63 Hz</text>
      <line x1="330" y1="48" x2="330" y2="140" stroke="#4a505c" stroke-width="1.5"/>
      <line x1="502" y1="48" x2="502" y2="140" stroke="#4a505c" stroke-width="1.5"/>
      <line x1="0" y1="140" x2="668" y2="140" stroke="#6d7482" stroke-width="2"/>

      <!-- Rij 4: DC Output rails header -->
      <rect x="159" y="141" width="508" height="44" fill="#20252f"/>
      <text x="16" y="170" font-family="Arial" font-weight="700" font-size="20" fill="#cfd5df">Output (DC)</text>
      <g font-family="Arial" font-weight="900" font-size="21" fill="#f0f3f8" text-anchor="middle">
        <text x="209" y="171">+3.3V</text>
        <text x="311" y="171">+5V</text>
        <text x="413" y="171" fill="#f3b668">+12V</text>
        <text x="515" y="171">-12V</text>
        <text x="617" y="171">+5VSB</text>
      </g>
      <line x1="0" y1="186" x2="668" y2="186" stroke="#6d7482" stroke-width="2"/>

      <!-- Verticale raillijnen -->
      <line x1="260" y1="140" x2="260" y2="250" stroke="#4a505c" stroke-width="1.5"/>
      <line x1="362" y1="140" x2="362" y2="334" stroke="#4a505c" stroke-width="1.5"/>
      <line x1="464" y1="140" x2="464" y2="334" stroke="#4a505c" stroke-width="1.5"/>
      <line x1="566" y1="140" x2="566" y2="334" stroke="#4a505c" stroke-width="1.5"/>

      <!-- Rij 5: Max Output Current -->
      <text x="16" y="216" font-family="Arial" font-weight="700" font-size="18" fill="#cfd5df">Max. Output</text>
      <text x="16" y="238" font-family="Arial" font-weight="700" font-size="18" fill="#cfd5df">Current</text>
      <g font-family="Consolas" font-weight="700" font-size="24" fill="#ffffff" text-anchor="middle">
        <text x="209" y="227">20 A</text>
        <text x="311" y="227">20 A</text>
        <text x="413" y="227" fill="#f3b668">45 A</text>
        <text x="515" y="227">0.3 A</text>
        <text x="617" y="227">2.5 A</text>
      </g>
      <line x1="0" y1="250" x2="668" y2="250" stroke="#6d7482" stroke-width="2"/>

      <!-- Rij 6: Max Combined Power -->
      <text x="16" y="286" font-family="Arial" font-weight="700" font-size="18" fill="#cfd5df">Max. Combined</text>
      <text x="16" y="308" font-family="Arial" font-weight="700" font-size="18" fill="#cfd5df">Power</text>
      <g font-family="Consolas" font-weight="700" font-size="24" fill="#ffffff" text-anchor="middle">
        <text x="260" y="300">120 W</text>
        <text x="413" y="300" fill="#f3b668">540 W</text>
        <text x="515" y="300">3.6 W</text>
        <text x="617" y="300">12.5 W</text>
      </g>
      <line x1="0" y1="334" x2="668" y2="334" stroke="#6d7482" stroke-width="2"/>

      <!-- Rij 7: Total Power -->
      <rect x="159" y="335" width="508" height="54" fill="#1e232d"/>
      <text x="16" y="370" font-family="Arial" font-weight="700" font-size="21" fill="#cfd5df">Total Power</text>
      <text x="413" y="372" text-anchor="middle" font-family="Arial" font-weight="900" font-size="34" fill="#ffffff">600 W</text>
      <line x1="0" y1="389" x2="668" y2="389" stroke="#6d7482" stroke-width="2"/>

      <!-- Rij 8: Protections & EAN -->
      <text x="16" y="424" font-family="Arial" font-weight="700" font-size="17" fill="#a8b0be">Protections</text>
      <text x="176" y="424" font-family="Consolas" font-size="18" fill="#d8dde6">OVP • UVP • SCP • OPP • Active PFC • ErP &lt; 0.3W</text>
    </g>

    <!-- Rechterkolom: 80 PLUS BRONZE badge, veiligheidswaarschuwing & certificaten -->
    <g transform="translate(772, 206)">
      <!-- 80 PLUS BRONZE badge -->
      <rect x="210" y="0" width="138" height="192" rx="14" fill="#b47a39" stroke="#d89d58" stroke-width="4"/>
      <rect x="220" y="10" width="118" height="130" rx="8" fill="#111216"/>
      <text x="279" y="94" text-anchor="middle" font-family="Arial" font-weight="900" font-size="72" fill="#c7833d">80</text>
      <text x="279" y="128" text-anchor="middle" font-family="Arial" font-weight="900" font-size="25" fill="#c7833d" letter-spacing="1">PLUS</text>
      <text x="279" y="174" text-anchor="middle" font-family="Arial" font-weight="900" font-size="22" fill="#111216" letter-spacing="1">BRONZE</text>

      <!-- Veiligheidswaarschuwing links naast badge -->
      <g font-family="Arial" fill="#cfd5df">
        <text x="0" y="26" font-weight="900" font-size="17" fill="#f3b668">CAUTION / ACHTUNG</text>
        <text x="0" y="54" font-size="14">Hazardous voltage inside!</text>
        <text x="0" y="76" font-size="14">Do not open housing.</text>
        <text x="0" y="98" font-size="14">Do not cover air vents.</text>
        <text x="0" y="134" font-size="13.5" fill="#9ca4b3">ATX 2.3 Switching PSU</text>
        <text x="0" y="156" font-size="13.5" fill="#9ca4b3">120 mm Quiet Fan</text>
        <text x="0" y="178" font-size="13.5" fill="#9ca4b3">MTBF Min. 100,000 Hours</text>
      </g>

      <!-- Certificeringslogo's (CE FC CB EAC RoHS) -->
      <line x1="0" y1="224" x2="348" y2="224" stroke="#2f3540" stroke-width="2"/>
      <text x="0" y="280" font-family="Arial" font-weight="900" font-size="35" fill="#e6eaf0" letter-spacing="3">CE  FC  CB  EAC</text>

      <!-- Fabrikant & EAN -->
      <g font-family="Arial" fill="#9ca4b3">
        <text x="0" y="336" font-size="16" font-weight="700" fill="#cfd5df">Sharkoon Technologies GmbH</text>
        <text x="0" y="360" font-size="15">Grüninger Weg 48 • 35415 Pohlheim • Germany</text>
        <text x="0" y="396" font-family="Consolas" font-size="18" fill="#d8dde6">EAN: 4044951028962</text>
        <text x="0" y="426" font-family="Consolas" font-size="16">RoHS Compliant  •  Made in China</text>
      </g>
    </g>
  </svg>`;
}

export async function build(outGlbPath) {
  const b = new GltfPartBuilder('sharkoon-shp-bronze-600w');
  const mats = getCommonMaterials(b);

  const steelBlack = b.material('mat_psu_steel_black', {
    color: [0.09, 0.095, 0.11, 1],
    metallic: 0.58,
    roughness: 0.44
  });
  const innerDark = b.material('mat_psu_inner_dark', {
    color: [0.04, 0.042, 0.05, 1],
    metallic: 0.25,
    roughness: 0.72
  });
  const pcbGreen = b.material('mat_psu_pcb_green', {
    color: [0.07, 0.36, 0.18, 1],
    metallic: 0.1,
    roughness: 0.55
  });
  const coilCopper = b.material('mat_psu_coil_copper', {
    color: [0.85, 0.45, 0.18, 1],
    metallic: 0.85,
    roughness: 0.28
  });
  const capWrap = b.material('mat_psu_cap_dark', {
    color: [0.12, 0.14, 0.19, 1],
    metallic: 0.2,
    roughness: 0.38
  });
  const labelMat = b.material('mat_shp_bronze_label', {
    color: [1, 1, 1, 1],
    metallic: 0.12,
    roughness: 0.45,
    pngBuffer: svgToPng(createShpBronzeLabelSvg(), 1024)
  });

  // Ankerpunt onderaan midden (klikt straks op de ontkoppelde PSU-voetjes in de Sharkoon S1000)
  b.addNode('anchor_psu_mount', { pos: [0, 0, 0] });

  // --- 1. Matzwarte stalen behuizing (holle opbouw zodat je door de honingraat en ventilator kijkt!) ---
  const casingGroup = b.addNode('grp_psu_casing');

  // Bovenpaneel (y = H - T/2)
  b.addBox({
    name: 'psu_top_plate',
    size: [L, T, W],
    pos: [0, H - T / 2, 0],
    mat: steelBlack,
    parent: casingGroup
  });

  // Linker zijpaneel (+Z) van matzwart staal + apart verzonken klikbaar typeplaatje erop
  b.addBox({
    name: 'psu_side_left',
    size: [L, H, T],
    pos: [0, H / 2, W / 2 - T / 2],
    mat: steelBlack,
    parent: casingGroup
  });
  b.addBox({
    name: 'psu_label_sticker',
    size: [L - 5, H - 5, 0.35],
    pos: [0, H / 2, W / 2 + 0.18],
    mat: steelBlack,
    faceMats: { front: labelMat }
  });

  // Rechter zijpaneel (-Z)
  b.addBox({
    name: 'psu_side_right',
    size: [L, H, T],
    pos: [0, H / 2, -(W / 2 - T / 2)],
    mat: steelBlack,
    parent: casingGroup
  });

  // Voorpaneel (+X, richting binnenzijde PC-kast)
  b.addBox({
    name: 'psu_front_plate',
    size: [T, H, W],
    pos: [L / 2 - T / 2, H / 2, 0],
    mat: steelBlack,
    parent: casingGroup
  });

  // Onderpaneel (y = T/2) met echte open 118 x 118 mm ventilatoruitsparing in het midden!
  // 4 randstroken rondom de ventilatoropening (x: -59..+59, z: -59..+59)
  b.addBox({ size: [11, T, W], pos: [-(L / 2 - 5.5), T / 2, 0], mat: steelBlack, parent: casingGroup });
  b.addBox({ size: [11, T, W], pos: [L / 2 - 5.5, T / 2, 0], mat: steelBlack, parent: casingGroup });
  b.addBox({ size: [118, T, 16], pos: [0, T / 2, -(W / 2 - 8)], mat: steelBlack, parent: casingGroup });
  b.addBox({ size: [118, T, 16], pos: [0, T / 2, W / 2 - 8], mat: steelBlack, parent: casingGroup });

  // 4 kleine dekselschroefjes op de zijranden
  for (const sx of [-58, 58]) {
    addScrew(b, mats, {
      name: `psu_case_screw_r_${sx}`,
      headRadiusMm: 2.3,
      headHeightMm: 1.1,
      style: 'phillips',
      pos: [sx, H - 7, -W / 2],
      rotDeg: [-90, 0, 0],
      mat: steelBlack,
      parent: casingGroup
    });
  }

  // --- 2. Achterpaneel (-X): linkerzone MET ECHTE UITSPARING voor IEC C14 + open 3D-honingraat rechts ---
  // Linker achterpaneel (z = -75 .. -16 mm) opgesplitst rond de IEC C14 opening (y = 17..37, z = -59..-32)
  // Onderstrook onder IEC C14 (y = 0 .. 17)
  b.addBox({ size: [T, 17, 59], pos: [-(L / 2 - T / 2), 8.5, -45.5], mat: steelBlack, parent: casingGroup });
  // Bovenzone boven IEC C14 (y = 37 .. 86, draagt I/O-schakelaar)
  b.addBox({ size: [T, 49, 59], pos: [-(L / 2 - T / 2), 61.5, -45.5], mat: steelBlack, parent: casingGroup });
  // Linker en rechter stijltje naast IEC C14 (y = 17 .. 37)
  b.addBox({ size: [T, 20, 16], pos: [-(L / 2 - T / 2), 27, -67], mat: steelBlack, parent: casingGroup });
  b.addBox({ size: [T, 20, 16], pos: [-(L / 2 - T / 2), 27, -24], mat: steelBlack, parent: casingGroup });
  // Smalle randen rond het honingraatveld (z = -16 .. +75 mm, y = 0 .. 86 mm)
  b.addBox({ size: [T, 7, 91], pos: [-(L / 2 - T / 2), 3.5, 29.5], mat: steelBlack, parent: casingGroup });
  b.addBox({ size: [T, 7, 91], pos: [-(L / 2 - T / 2), H - 3.5, 29.5], mat: steelBlack, parent: casingGroup });
  b.addBox({ size: [T, H, 6], pos: [-(L / 2 - T / 2), H / 2, W / 2 - 3], mat: steelBlack, parent: casingGroup });

  // Echte open 3D-honingraatventilatie (z = -16 .. +69 mm -> breedte 85 mm, midden z = +26.5 mm; y = 7 .. 79 mm -> hoogte 72 mm)
  addHoneycombGrille(b, mats, {
    name: 'psu_honeycomb',
    widthZ: 84,
    heightY: 71,
    thicknessX: 1.6,
    hexRadiusMm: 3.1,
    wallMm: 1.15,
    pos: [-(L / 2 - T / 2), H / 2, 26.5],
    mat: steelBlack
  });

  // IEC 60320 C14 netentree (onderin op linker achterpaneel) & I/O-tuimelschakelaar (erboven)
  addIecC14Inlet(b, mats, {
    name: 'iec_c14',
    pos: [-L / 2, 27, -45.5]
  });
  addRockerSwitch(b, mats, {
    name: 'io_switch',
    pos: [-L / 2, 57, -45.5],
    isOn: false
  });

  // 4 asymmetrische Intel ATX #6-32 schroefgaten aan de achterzijde (-X)
  const mountHolesGroup = b.addNode('grp_psu_mount_holes');
  const atxHoles = [
    { id: 'bl', y: 6, z: -69 },
    { id: 'br', y: 6, z: 69 },
    { id: 'tr', y: 80, z: 69 },
    { id: 'tl', y: 64, z: -69 } // asymmetrisch 4e gat volgens ATX-standaard!
  ];
  for (const h of atxHoles) {
    addThreadedHole(b, mats, {
      name: `psu_atx_hole_${h.id}`,
      outerRadiusMm: 2.6,
      holeRadiusMm: 1.65,
      depthMm: 1.8,
      pos: [-L / 2, h.y, h.z],
      rotDeg: [0, 0, 90],
      ringMat: mats.steel,
      parent: mountHolesGroup
    });
  }

  // --- 3. Subtiele interne voedingscomponenten (zichtbaar door honingraat & ventilator, net als op de foto!) ---
  const internalsGroup = b.addNode('grp_psu_internals');
  // Hoofd-PCB die de volledige binnenzijde afdekt (geen achtergrondkier achter de ventilatorbladen)
  b.addBox({ size: [135, 4, 145], pos: [0, H - 6, 0], mat: pcbGreen, parent: internalsGroup });
  // Koperen Active-PFC torusspoel direct achter de honingraat (karakteristiek oranje-koper accent op de foto!)
  b.addCylinder({
    radiusTop: 18,
    radiusBottom: 18,
    height: 16,
    segments: 20,
    pos: [-46, 36, 22],
    rotDeg: [0, 0, 90],
    mat: coilCopper,
    parent: internalsGroup
  });
  b.addCylinder({
    radiusTop: 10,
    radiusBottom: 10,
    height: 17,
    segments: 16,
    pos: [-46, 36, 22],
    rotDeg: [0, 0, 90],
    mat: innerDark,
    parent: internalsGroup
  });
  // Tweede kleinere filterspoel
  b.addCylinder({
    radiusTop: 11,
    radiusBottom: 11,
    height: 13,
    segments: 16,
    pos: [-42, 56, 48],
    rotDeg: [90, 0, 0],
    mat: coilCopper,
    parent: internalsGroup
  });
  // Primaire hoogspannings-elco (zwart met zilveren top) en aluminium koelrib
  b.addCylinder({
    radiusTop: 14,
    radiusBottom: 14,
    height: 36,
    segments: 20,
    pos: [-36, 56, -4],
    mat: capWrap,
    topMat: mats.steel,
    parent: internalsGroup
  });
  b.addBox({ size: [6, 40, 88], pos: [-14, 58, 12], mat: mats.brushedAlu, parent: internalsGroup });
  b.addBox({ size: [6, 38, 82], pos: [18, 58, 10], mat: mats.brushedAlu, parent: internalsGroup });
  // Hoofdtransformator (geel geïsoleerd blok in het midden)
  const trafoYellow = b.material('mat_psu_trafo_yellow', {
    color: [0.82, 0.66, 0.14, 1],
    metallic: 0.05,
    roughness: 0.45
  });
  b.addBox({ size: [26, 34, 30], pos: [2, 56, 4], mat: trafoYellow, parent: internalsGroup });

  // --- 4. 120 mm ventilator + zwart cirkelvormig draadrooster onderaan (y = 0) ---
  addCoolingFan120(b, mats, {
    name: 'psu_fan_120',
    sizeMm: 120,
    thicknessMm: 22,
    withFrame: false,
    withWireGrille: true,
    hubLabel: 'SHP',
    pos: [0, 12, 0],
    rotDeg: [180, 180, 0]
  });

  // --- 5. Kabeldoorvoertule (rubber grommet) aan de voorzijde (+X) + uitgangsnodes ---
  const cableExitGroup = b.addNode('grp_psu_cable_grommet', { pos: [L / 2, 28, 38] });
  // Zwarte rubber tule/kraag
  b.addCylinder({
    radiusTop: 15.5,
    radiusBottom: 16.5,
    height: 7.5,
    segments: 22,
    pos: [3.2, 0, 0],
    rotDeg: [0, 0, -90],
    mat: mats.blackPlastic,
    parent: cableExitGroup
  });
  b.addCylinder({
    radiusTop: 12.2,
    radiusBottom: 12.2,
    height: 10.0,
    segments: 20,
    pos: [5.5, 0, 0],
    rotDeg: [0, 0, -90],
    mat: innerDark,
    parent: cableExitGroup
  });
  // Subtiele zwarte gevlochten kabelhals die uit de tule komt
  b.addCylinder({
    radiusTop: 9.5,
    radiusBottom: 11.2,
    height: 16.0,
    segments: 18,
    pos: [12.0, 0, 0],
    rotDeg: [0, 0, -90],
    mat: mats.darkGreyPlastic,
    parent: cableExitGroup
  });

  // 3 functionele uitgangsnodes voor de kabelbundels naar moederbord en SSD
  b.addNode('port_psu_atx24_origin', { pos: [17, 4, -2], parent: cableExitGroup });
  b.addNode('port_psu_atx12v_origin', { pos: [17, 6, -7], parent: cableExitGroup });
  b.addNode('port_psu_sata_power_origin', { pos: [17, -4, 4], parent: cableExitGroup });

  // --- 6. Inspectie-aandachtspunten en detail-ankers ---
  b.addNode('inspect_psu_rear', { pos: [-L / 2, H / 2, 0] });
  b.addNode('inspect_psu_iec', { pos: [-L / 2 - 2, 27, -45.5] });
  b.addNode('inspect_psu_switch', { pos: [-L / 2 - 2, 57, -45.5] });
  b.addNode('inspect_psu_honeycomb', { pos: [-L / 2, H / 2, 26] });
  b.addNode('inspect_psu_mounts', { pos: [-L / 2, 80, 69] });

  b.addNode('inspect_psu_label', { pos: [0, H / 2, W / 2] });
  b.addNode('inspect_psu_label_model', { pos: [26, 78, W / 2] });
  b.addNode('inspect_psu_label_rails', { pos: [-16, 4, W / 2] });

  b.addNode('inspect_psu_fan', { pos: [0, 0, 0] });
  b.addNode('inspect_psu_cables', { pos: [L / 2 + 10, 28, 38] });

  await b.writeGlb(outGlbPath);
}
