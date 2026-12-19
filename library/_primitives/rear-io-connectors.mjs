/**
 * Gedetailleerde, herbruikbare 3D-connectormodules voor achterpanelen (Rear I/O),
 * netwerkswitches (DeN), industriële IPC's en embedded systems (Raspberry Pi).
 *
 * Alle poorten richten standaard naar -X (links op het moederbord), met:
 * - X: diepte (poortopening ligt op x = 0 en kijkt naar -X; behuizing loopt naar +X)
 * - Y: hoogte (omhoog)
 * - Z: breedte langs het achterpaneel
 */

import { svgToPng, roundedPolygonPoints, offsetContour } from './gltf-builder.mjs';

/**
 * Realistische, verdiepte USB Type-A poort (USB 2.0 zwart of USB 3.x blauw).
 * Echte holle metalen kooi van 4 dunne wanden + kunststof tong + gouden contacten.
 */
export function addUsbAPort(b, mats, { name, x, y, z, rotDeg = [0, 0, 0], usb3 = false, parent }) {
  const outerW = 13.4; // Z
  const outerH = 5.8; // Y
  const depth = 6.5; // X (+X naar binnen)
  const wall = 0.55;
  const g = b.addNode(name, { pos: [x, y, z], rotDeg, parent });

  const cavityMat = b.material('mat_port_cavity_dark', { color: [0.03, 0.03, 0.04, 1], metallic: 0.05, roughness: 0.9 });

  // 4 dunne metalen kooiwanden rondom de opening
  b.addBox({ size: [depth, wall, outerW], pos: [depth / 2, outerH / 2 - wall / 2, 0], mat: mats.steel, parent: g });
  b.addBox({ size: [depth, wall, outerW], pos: [depth / 2, -outerH / 2 + wall / 2, 0], mat: mats.steel, parent: g });
  b.addBox({ size: [depth, outerH, wall], pos: [depth / 2, 0, -outerW / 2 + wall / 2], mat: mats.steel, parent: g });
  b.addBox({ size: [depth, outerH, wall], pos: [depth / 2, 0, outerW / 2 - wall / 2], mat: mats.steel, parent: g });

  // Donkere achterwand van de holte
  b.addBox({ size: [0.6, outerH - wall * 2, outerW - wall * 2], pos: [depth - 0.3, 0, 0], mat: cavityMat, parent: g });

  // Binnenste kunststof tong (USB 2 = zwart, USB 3 = helder blauw!)
  const tongueMat = usb3 ? mats.usbBlue : mats.blackPlastic;
  const tongueH = 1.85;
  const tongueW = 11.4;
  const tongueY = 0.85;
  b.addBox({
    size: [depth - 1.1, tongueH, tongueW],
    pos: [depth / 2 + 0.3, tongueY, 0],
    mat: tongueMat,
    parent: g
  });

  // 4 gouden basiscontacten onderaan de tong (zowel USB 2 als USB 3)
  const pinOffsets4 = [-3.6, -1.2, 1.2, 3.6];
  for (const pz of pinOffsets4) {
    b.addBox({
      size: [3.6, 0.35, 0.95],
      pos: [2.8, tongueY - tongueH / 2 - 0.1, pz],
      mat: mats.gold,
      parent: g
    });
  }

  // USB 3: 5 extra voorste SuperSpeed goudcontacten zichtbaar aan de voorkant van de blauwe tong
  if (usb3) {
    const pinOffsets5 = [-4.0, -2.0, 0, 2.0, 4.0];
    for (const pz of pinOffsets5) {
      b.addBox({
        size: [1.4, 0.32, 0.72],
        pos: [1.3, tongueY - tongueH / 2 - 0.12, pz],
        mat: mats.gold,
        parent: g
      });
    }
  }

  return g;
}

/**
 * Gedetailleerde PS/2 combo-poort (half paars, half groen, 6 Mini-DIN pinnen + sleutelgleuf).
 */
export function addPs2ComboPort(b, mats, { name, x, y, z, rotDeg = [0, 0, 0], parent }) {
  const g = b.addNode(name, { pos: [x, y, z], rotDeg, parent });

  const ps2Svg = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
    <!-- Buitenste behuizing: links paars (toetsenbord), rechts groen (muis) -->
    <rect width="256" height="256" fill="#22252b"/>
    <path d="M 128 8 A 120 120 0 0 0 128 248 Z" fill="#6f36a8"/>
    <path d="M 128 8 A 120 120 0 0 1 128 248 Z" fill="#2ea84d"/>
    <!-- Metalen afschermingsring -->
    <circle cx="128" cy="128" r="96" fill="none" stroke="#c8ced6" stroke-width="14"/>
    <circle cx="128" cy="128" r="88" fill="#181a1f"/>
    <!-- Zwarte vierkante keying-sleuf onderaan -->
    <rect x="110" y="162" width="36" height="32" rx="4" fill="#090a0d" stroke="#525864" stroke-width="3"/>
    <!-- 6 Mini-DIN pingaten (exact patroon: 2 boven, 2 midden-buiten, 2 onder-buiten) -->
    <g fill="#060709" stroke="#858c98" stroke-width="3">
      <circle cx="96" cy="78" r="11"/>
      <circle cx="160" cy="78" r="11"/>
      <circle cx="72" cy="122" r="11"/>
      <circle cx="184" cy="122" r="11"/>
      <circle cx="80" cy="164" r="11"/>
      <circle cx="176" cy="164" r="11"/>
    </g>
    <!-- Kleine uitsparing bovenaan in de metalen ring -->
    <rect x="116" y="34" width="24" height="14" fill="#181a1f"/>
  </svg>`;

  const ps2FaceMat = b.material('mat_ps2_combo_face', {
    color: [1, 1, 1, 1],
    metallic: 0.25,
    roughness: 0.42,
    pngBuffer: svgToPng(ps2Svg, 256)
  });

  // 3D vooruitstekende ronde PS/2-behuizing
  b.addCylinder({
    radiusTop: 5.7,
    radiusBottom: 5.7,
    height: 3.4,
    segments: 24,
    pos: [1.2, 0, 0],
    rotDeg: [0, 0, 90],
    mat: mats.darkGreyPlastic,
    parent: g
  });
  // Voorvlak met haarscherp 6-pins + paars/groen combo-patroon (op -X)
  b.addBox({
    size: [0.4, 11.4, 11.4],
    pos: [-0.6, 0, 0],
    mat: mats.darkGreyPlastic,
    faceMats: { left: ps2FaceMat },
    parent: g
  });
  return g;
}

/**
 * Realistische VGA (DE-15 D-SUB, blauw) met:
 * - gestanste metalen montageflens met afgeronde oren (geen scherp blok!),
 * - naadloze, afgeronde metalen D-SUB kraag (holle extrusie),
 * - verdiept blauw binnenvlak met 3x5 verspringende pingaten,
 * - twee zeskantige schroefbusjes met flensring.
 */
export function addVgaPort(b, mats, { name, x, y, z, rotDeg = [0, 0, 0], parent }) {
  const g = b.addNode(name, { pos: [x, y, z], rotDeg, parent });

  const vgaPinSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="256" viewBox="0 0 512 256">
    <rect width="512" height="256" fill="#1247a8"/>
    <!-- Subtiele randafschuining binnenin de metalen D-kraag -->
    <rect x="8" y="8" width="496" height="240" rx="48" fill="#103d94" stroke="#0a2b6b" stroke-width="10"/>
    <!-- 15 pingaten in 3 verspringende rijen van 5 -->
    <g fill="#07090d" stroke="#5b90e8" stroke-width="4">
      <!-- Rij 1 (boven, 5 gaten) -->
      <circle cx="112" cy="70" r="16"/>
      <circle cx="184" cy="70" r="16"/>
      <circle cx="256" cy="70" r="16"/>
      <circle cx="328" cy="70" r="16"/>
      <circle cx="400" cy="70" r="16"/>
      <!-- Rij 2 (midden, verspringend, 5 gaten) -->
      <circle cx="136" cy="128" r="16"/>
      <circle cx="196" cy="128" r="16"/>
      <circle cx="256" cy="128" r="16"/>
      <circle cx="316" cy="128" r="16"/>
      <circle cx="376" cy="128" r="16"/>
      <!-- Rij 3 (onder, 5 gaten) -->
      <circle cx="112" cy="186" r="16"/>
      <circle cx="184" cy="186" r="16"/>
      <circle cx="256" cy="186" r="16"/>
      <circle cx="328" cy="186" r="16"/>
      <circle cx="400" cy="186" r="16"/>
    </g>
  </svg>`;

  const vgaInsulatorMat = b.material('mat_vga_pins_face', {
    color: [1, 1, 1, 1],
    metallic: 0.08,
    roughness: 0.45,
    pngBuffer: svgToPng(vgaPinSvg, 512)
  });

  // 1. Achterste blauwe kunststof behuizing met zachte afgeronde hoeken (zit achter de metalen flens)
  const backBodyZY = roundedPolygonPoints(
    [
      [-14.6, -5.6, 2.4],
      [14.6, -5.6, 2.4],
      [14.6, 5.6, 2.4],
      [-14.6, 5.6, 2.4]
    ],
    2.4,
    6
  );
  b.addExtrudedProfile({
    name: `${name}_rear_body`,
    pointsZY: backBodyZY,
    depth: 5.0,
    pos: [3.2, 0, 0],
    mat: mats.vgaBlue,
    parent: g
  });

  // 2. Gestanste metalen montageflens met afgeronde oren (stadium-vorm rond de twee schroefbusjes)
  const flangeZY = roundedPolygonPoints(
    [
      [-15.4, -6.1, 4.8],
      [15.4, -6.1, 4.8],
      [15.4, 6.1, 4.8],
      [-15.4, 6.1, 4.8]
    ],
    4.8,
    8
  );
  b.addExtrudedProfile({
    name: `${name}_metal_flange`,
    pointsZY: flangeZY,
    depth: 1.4,
    pos: [0.3, 0, 0],
    mat: mats.steel,
    parent: g
  });

  // 3. Naadloze, holle metalen D-SUB trapeziumkraag met vloeiend afgeronde hoeken!
  const dOuterZY = roundedPolygonPoints(
    [
      [-8.2, -4.7, 2.2],
      [8.2, -4.7, 2.2],
      [9.4, 4.7, 2.2],
      [-9.4, 4.7, 2.2]
    ],
    2.2,
    7
  );
  const dInnerZY = offsetContour(dOuterZY, -0.75);
  b.addExtrudedShell({
    name: `${name}_d_shell`,
    outerZY: dOuterZY,
    innerZY: dInnerZY,
    depth: 4.8,
    pos: [-2.4, 0, 0],
    mat: mats.steel,
    parent: g
  });

  // 4. Verdiept blauw 15-pin isolatieblok IN de metalen D-kraag (1.6 mm terugliggend t.o.v. de kraagrand)
  const dCoreZY = offsetContour(dOuterZY, -0.82);
  b.addExtrudedProfile({
    name: `${name}_pin_block`,
    pointsZY: dCoreZY,
    depth: 3.4,
    pos: [-1.4, 0, 0],
    mat: mats.vgaBlue,
    frontMat: vgaInsulatorMat,
    parent: g
  });

  // 5. Twee zeskantige schroefbusjes met ronde aanlegflens op de afgeronde oren
  for (const sz of [-12.5, 12.5]) {
    b.addCylinder({
      radiusTop: 3.0,
      radiusBottom: 3.0,
      height: 0.9,
      segments: 16,
      pos: [-0.6, 0, sz],
      rotDeg: [0, 0, 90],
      mat: mats.steel,
      parent: g
    });
    b.addCylinder({
      radiusTop: 2.25,
      radiusBottom: 2.25,
      height: 4.4,
      segments: 6,
      pos: [-2.8, 0, sz],
      rotDeg: [0, 0, 90],
      mat: mats.steel,
      parent: g
    });
    b.addCylinder({
      radiusTop: 1.15,
      radiusBottom: 1.15,
      height: 4.6,
      segments: 12,
      pos: [-2.9, 0, sz],
      rotDeg: [0, 0, 90],
      mat: mats.blackPlastic,
      parent: g
    });
  }

  return g;
}

/**
 * Realistische DVI-D Dual-Link poort (wit) met:
 * - afgeronde metalen + witte montageflens (geen scherpe blokhoeken),
 * - naadloze, vloeiend afgeronde metalen DVI-kraag (holle extrusie),
 * - verdiept wit binnenvlak met 3x8 = 24 vierkante digitale pinnen + platte sleuf,
 * - twee zeskantige schroefbusjes met aanlegflens.
 */
export function addDviPort(b, mats, { name, x, y, z, rotDeg = [0, 0, 0], parent }) {
  const g = b.addNode(name, { pos: [x, y, z], rotDeg, parent });

  const pins = [];
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 8; col++) {
      const px = 42 + col * 42;
      const py = 48 + row * 52;
      pins.push(`<rect x="${px}" y="${py}" width="22" height="22" rx="3" fill="#0b0d11" stroke="#b3bac4" stroke-width="3"/>`);
    }
  }

  const dviPinSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="560" height="220" viewBox="0 0 560 220">
    <rect width="560" height="220" fill="#f3f5f8"/>
    <rect x="6" y="6" width="548" height="208" rx="34" fill="#eef1f5" stroke="#cdd4de" stroke-width="8"/>
    <!-- 24 vierkante digitale pinnen (3 x 8 matrix) -->
    ${pins.join('\n')}
    <!-- Horizontale platte DVI-D sleuf rechts (digitaal, zonder 4 analoge C1-C4 pinnen) -->
    <rect x="404" y="98" width="98" height="24" rx="4" fill="#0b0d11" stroke="#9aa3b0" stroke-width="3"/>
  </svg>`;

  const dviInsulatorMat = b.material('mat_dvi_pins_face', {
    color: [1, 1, 1, 1],
    metallic: 0.05,
    roughness: 0.48,
    pngBuffer: svgToPng(dviPinSvg, 560)
  });

  // 1. Achterste witte behuizing met afgeronde hoeken
  const backBodyZY = roundedPolygonPoints(
    [
      [-17.8, -5.6, 2.4],
      [17.8, -5.6, 2.4],
      [17.8, 5.6, 2.4],
      [-17.8, 5.6, 2.4]
    ],
    2.4,
    6
  );
  b.addExtrudedProfile({
    name: `${name}_rear_body`,
    pointsZY: backBodyZY,
    depth: 5.0,
    pos: [3.2, 0, 0],
    mat: mats.whitePlastic,
    parent: g
  });

  // 2. Gestanste metalen montageflens met afgeronde oren
  const flangeZY = roundedPolygonPoints(
    [
      [-18.6, -5.9, 4.6],
      [18.6, -5.9, 4.6],
      [18.6, 5.9, 4.6],
      [-18.6, 5.9, 4.6]
    ],
    4.6,
    8
  );
  b.addExtrudedProfile({
    name: `${name}_metal_flange`,
    pointsZY: flangeZY,
    depth: 1.4,
    pos: [0.3, 0, 0],
    mat: mats.steel,
    parent: g
  });

  // 3. Naadloze, holle metalen DVI-kraag met licht trapeziumvormige zijkanten en afgeronde hoeken
  const dviOuterZY = roundedPolygonPoints(
    [
      [-11.8, -4.5, 2.0],
      [11.8, -4.5, 2.0],
      [12.7, 4.5, 2.0],
      [-12.7, 4.5, 2.0]
    ],
    2.0,
    7
  );
  const dviInnerZY = offsetContour(dviOuterZY, -0.75);
  b.addExtrudedShell({
    name: `${name}_dvi_shell`,
    outerZY: dviOuterZY,
    innerZY: dviInnerZY,
    depth: 4.5,
    pos: [-2.25, 0, 0],
    mat: mats.steel,
    parent: g
  });

  // 4. Verdiept wit 24-pin isolatieblok IN de metalen DVI-kraag
  const dviCoreZY = offsetContour(dviOuterZY, -0.82);
  b.addExtrudedProfile({
    name: `${name}_pin_block`,
    pointsZY: dviCoreZY,
    depth: 3.1,
    pos: [-1.25, 0, 0],
    mat: mats.whitePlastic,
    frontMat: dviInsulatorMat,
    parent: g
  });

  // 5. Twee zeskantige schroefbusjes met aanlegflens
  for (const sz of [-15.8, 15.8]) {
    b.addCylinder({
      radiusTop: 2.9,
      radiusBottom: 2.9,
      height: 0.9,
      segments: 16,
      pos: [-0.6, 0, sz],
      rotDeg: [0, 0, 90],
      mat: mats.steel,
      parent: g
    });
    b.addCylinder({
      radiusTop: 2.2,
      radiusBottom: 2.2,
      height: 4.3,
      segments: 6,
      pos: [-2.75, 0, sz],
      rotDeg: [0, 0, 90],
      mat: mats.steel,
      parent: g
    });
    b.addCylinder({
      radiusTop: 1.1,
      radiusBottom: 1.1,
      height: 4.5,
      segments: 12,
      pos: [-2.85, 0, sz],
      rotDeg: [0, 0, 90],
      mat: mats.blackPlastic,
      parent: g
    });
  }

  return g;
}

/**
 * Realistische HDMI Type-A poort: naadloze holle metalen extrusie met
 * vloeiend afgeronde en 45° afgeschuinde onderhoeken, diepe holte en 19 goudcontacten.
 */
export function addHdmiPort(b, mats, { name, x, y, z, rotDeg = [0, 0, 0], parent }) {
  const g = b.addNode(name, { pos: [x, y, z], rotDeg, parent });

  const cavityMat = b.material('mat_port_cavity_dark', { color: [0.03, 0.03, 0.04, 1], metallic: 0.05, roughness: 0.9 });

  // Buitenste HDMI-profiel met karakteristieke schuine onderhoeken (vloeiend afgerond!)
  const hdmiOuterZY = roundedPolygonPoints(
    [
      [-5.1, -2.85, 0.7],
      [5.1, -2.85, 0.7],
      [7.4, -0.55, 0.7],
      [7.4, 2.85, 0.8],
      [-7.4, 2.85, 0.8],
      [-7.4, -0.55, 0.7]
    ],
    0.7,
    5
  );
  const hdmiInnerZY = offsetContour(hdmiOuterZY, -0.62);

  // Metalen achterhuis op de PCB (afgeronde randen)
  const houseZY = roundedPolygonPoints(
    [
      [-7.9, -3.5, 1.1],
      [7.9, -3.5, 1.1],
      [7.9, 3.5, 1.1],
      [-7.9, 3.5, 1.1]
    ],
    1.1,
    5
  );
  b.addExtrudedProfile({
    name: `${name}_housing`,
    pointsZY: houseZY,
    depth: 10.5,
    pos: [9.0, 0, 0],
    mat: mats.steel,
    parent: g
  });

  // Naadloze holle HDMI-kraag (loopt van x = -1.6 tot x = +4.2)
  b.addExtrudedShell({
    name: `${name}_shell`,
    outerZY: hdmiOuterZY,
    innerZY: hdmiInnerZY,
    depth: 5.8,
    pos: [1.3, 0, 0],
    mat: mats.steel,
    parent: g
  });

  // Donkere achterwand diep in de HDMI-holte
  b.addExtrudedProfile({
    name: `${name}_cavity_back`,
    pointsZY: hdmiInnerZY,
    depth: 0.8,
    pos: [3.8, 0, 0],
    mat: cavityMat,
    parent: g
  });

  // Dunne zwarte HDMI-middentong + 19 fijne goudcontacten op een subtiele contactstrip
  b.addBox({ size: [4.2, 0.95, 10.8], pos: [1.6, 0.15, 0], mat: mats.blackPlastic, parent: g });
  for (let i = 0; i < 9; i++) {
    b.addBox({
      size: [3.2, 0.3, 0.55],
      pos: [1.2, 0.68, -4.0 + i * 1.0],
      mat: mats.gold,
      parent: g
    });
  }

  return g;
}

/**
 * Gedetailleerde RJ-45 Gigabit Ethernet-poort met echte getrapte 3D-inkeping voor het clipje,
 * 8 diagonale gouden veercontacten en duidelijke groen/oranje status-LED's.
 */
export function addRj45Port(b, mats, { name, x, y, z, rotDeg = [0, 0, 0], parent }) {
  const g = b.addNode(name, { pos: [x, y, z], rotDeg, parent });

  const goldPins = [];
  for (let i = 0; i < 8; i++) {
    const px = 84 + i * 21;
    goldPins.push(`<rect x="${px}" y="138" width="10" height="72" rx="3" fill="#e8ba3a" stroke="#997316" stroke-width="1.5"/>`);
  }

  const rj45Svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="280" viewBox="0 0 320 280">
    <!-- Metalen EMI-schild -->
    <rect width="320" height="280" fill="#c7cdd6"/>
    <rect x="6" y="6" width="308" height="268" fill="none" stroke="#858e9b" stroke-width="6"/>

    <!-- Speed LED linksboven (oranje = 1 Gbps / groen = 100 Mbps) en Activity LED rechtsboven (groen), conform datasheet p. 11 -->
    <rect x="24" y="24" width="44" height="24" rx="4" fill="#1b2028" stroke="#6d7684" stroke-width="3"/>
    <rect x="29" y="29" width="34" height="14" rx="2" fill="#f58b1f"/>

    <rect x="252" y="24" width="44" height="24" rx="4" fill="#1b2028" stroke="#6d7684" stroke-width="3"/>
    <rect x="257" y="29" width="34" height="14" rx="2" fill="#2bd64a"/>

    <!-- Kenmerkende getrapte RJ-45 opening (smalle bovenkant voor klikclipje, brede onderkant) -->
    <polygon points="122,42 198,42 198,74 226,74 226,96 276,96 276,246 44,246 44,96 94,96 94,74 122,74"
      fill="#0d1015" stroke="#4d5563" stroke-width="6"/>

    <!-- 8 gouden veercontacten binnenin de RJ-45 poort -->
    ${goldPins.join('\n')}
    <!-- Achterste donkere kam boven de contacten -->
    <rect x="70" y="106" width="180" height="32" rx="3" fill="#1a1f27"/>
  </svg>`;

  const rj45FaceMat = b.material('mat_rj45_face', {
    color: [1, 1, 1, 1],
    metallic: 0.35,
    roughness: 0.35,
    pngBuffer: svgToPng(rj45Svg, 320)
  });

  // Verdiept voorvlak (3.5 mm naar binnen) met de 8 gouden contacten en LED's
  const cavityDepth = 3.2;
  b.addBox({
    size: [0.6, 13.8, 16.0],
    pos: [cavityDepth, 0, 0],
    mat: mats.steel,
    faceMats: { left: rj45FaceMat },
    parent: g
  });

  // Echte 3D metalen omkadering rond de RJ-45 opening (links, rechts, onder, en twee getrapte schouders boven!)
  b.addBox({ size: [cavityDepth, 1.4, 16.0], pos: [cavityDepth / 2, -6.2, 0], mat: mats.steel, parent: g });
  b.addBox({ size: [cavityDepth, 13.8, 2.2], pos: [cavityDepth / 2, 0, -6.9], mat: mats.steel, parent: g });
  b.addBox({ size: [cavityDepth, 13.8, 2.2], pos: [cavityDepth / 2, 0, 6.9], mat: mats.steel, parent: g });
  // Bovenste schouders links/rechts met daarboven de twee LED-venstertjes
  b.addBox({ size: [cavityDepth, 4.2, 4.8], pos: [cavityDepth / 2, 4.8, -5.6], mat: mats.steel, parent: g });
  b.addBox({ size: [cavityDepth, 4.2, 4.8], pos: [cavityDepth / 2, 4.8, 5.6], mat: mats.steel, parent: g });
  b.addBox({ size: [cavityDepth, 1.2, 16.0], pos: [cavityDepth / 2, 6.3, 0], mat: mats.steel, parent: g });

  // Echte 3D LED-vensters vooraan op de metalen schouders (links = Speed oranje 1 Gbps, rechts = Activity groen)
  b.addBox({ size: [0.6, 1.4, 2.4], pos: [-0.2, 5.1, -5.5], mat: mats.ledOrange, parent: g });
  b.addBox({ size: [0.6, 1.4, 2.4], pos: [-0.2, 5.1, 5.5], mat: mats.ledGreen, parent: g });

  return g;
}

/**
 * 3,5 mm audiojack met gekleurde kunststof ring, chromen kraag en diep donker gat.
 */
export function addAudioJack(b, mats, { name, x, y, z, rotDeg = [0, 0, 0], ringMat, parent }) {
  const g = b.addNode(name, { pos: [x, y, z], rotDeg, parent });
  // Gekleurde kunststof buitenkraag
  b.addCylinder({
    radiusTop: 4.1,
    radiusBottom: 4.1,
    height: 2.6,
    segments: 20,
    pos: [-0.8, 0, 0],
    rotDeg: [0, 0, 90],
    mat: ringMat,
    parent: g
  });
  // Chromen binnenring
  b.addCylinder({
    radiusTop: 2.8,
    radiusBottom: 2.8,
    height: 3.0,
    segments: 18,
    pos: [-1.0, 0, 0],
    rotDeg: [0, 0, 90],
    mat: mats.steel,
    parent: g
  });
  // Diep 3,5 mm gat
  b.addCylinder({
    radiusTop: 1.85,
    radiusBottom: 1.85,
    height: 3.3,
    segments: 16,
    pos: [-1.15, 0, 0],
    rotDeg: [0, 0, 90],
    mat: mats.blackPlastic,
    parent: g
  });
  return g;
}
