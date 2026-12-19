/**
 * Herbruikbare elektronica- en PC-connector bouwblokken (in millimeters).
 * Worden gedeeld tussen moederborden, uitbreidingskaarten, switches en industriële modules.
 */

import { svgToPng } from './gltf-builder.mjs';

export function getCommonMaterials(b) {
  return {
    blackPlastic: b.material('mat_black_plastic', { color: [0.11, 0.11, 0.13, 1], metallic: 0.05, roughness: 0.55 }),
    darkGreyPlastic: b.material('mat_dark_grey_plastic', { color: [0.22, 0.23, 0.26, 1], metallic: 0.08, roughness: 0.5 }),
    lightGreyPlastic: b.material('mat_light_grey_plastic', { color: [0.76, 0.77, 0.79, 1], metallic: 0.05, roughness: 0.55 }),
    whitePlastic: b.material('mat_white_plastic', { color: [0.92, 0.92, 0.92, 1], metallic: 0.02, roughness: 0.5 }),
    usbBlue: b.material('mat_usb_blue', { color: [0.06, 0.38, 0.85, 1], metallic: 0.05, roughness: 0.4 }),
    vgaBlue: b.material('mat_vga_blue', { color: [0.09, 0.32, 0.76, 1], metallic: 0.05, roughness: 0.45 }),
    audioGreen: b.material('mat_audio_green', { color: [0.25, 0.74, 0.34, 1], metallic: 0.05, roughness: 0.45 }),
    audioPink: b.material('mat_audio_pink', { color: [0.92, 0.46, 0.62, 1], metallic: 0.05, roughness: 0.45 }),
    audioBlue: b.material('mat_audio_blue', { color: [0.22, 0.55, 0.88, 1], metallic: 0.05, roughness: 0.45 }),
    ps2Purple: b.material('mat_ps2_purple', { color: [0.46, 0.22, 0.68, 1], metallic: 0.05, roughness: 0.45 }),
    steel: b.material('mat_steel', { color: [0.78, 0.80, 0.83, 1], metallic: 0.88, roughness: 0.28 }),
    brushedAlu: b.material('mat_brushed_alu', { color: [0.70, 0.72, 0.75, 1], metallic: 0.82, roughness: 0.38 }),
    blackAnodized: b.material('mat_black_anodized', { color: [0.14, 0.15, 0.17, 1], metallic: 0.65, roughness: 0.42 }),
    gold: b.material('mat_gold', { color: [0.90, 0.73, 0.22, 1], metallic: 0.92, roughness: 0.22 }),
    icBlack: b.material('mat_ic_black', { color: [0.09, 0.09, 0.10, 1], metallic: 0.1, roughness: 0.45 }),
    chokeGrey: b.material('mat_choke_grey', { color: [0.34, 0.35, 0.38, 1], metallic: 0.35, roughness: 0.6 }),
    copper: b.material('mat_copper', { color: [0.78, 0.46, 0.24, 1], metallic: 0.88, roughness: 0.3 }),
    ledGreen: b.material('mat_led_green', { color: [0.15, 0.85, 0.25, 1], metallic: 0.1, roughness: 0.3 }),
    ledOrange: b.material('mat_led_orange', { color: [0.95, 0.55, 0.10, 1], metallic: 0.1, roughness: 0.3 })
  };
}

/**
 * DDR4 DIMM-slot langs de Z-as (138 mm lang, 8.2 mm breed, 8.5 mm hoog).
 * De asymmetrische DDR4-inkeping (notch) zit 4.4 mm onder het midden (+Z richting)
 * overeenkomstig de fysieke Gigabyte A520M S2H oriëntatie.
 *
 * Voegt ook 3 functionele nodes toe:
 * - mount_<slotId> (exacte ankerpositie voor de RAM-module)
 * - latch_<slotId>_top en latch_<slotId>_bottom (beweegbare vergrendelklemmen)
 */
export function addDdr4Slot(b, mats, { slotId, x, z, pcbTopY, notchOffsetZ = 4.4 }) {
  const slotLen = 138;
  const slotWidth = 7.6;
  const slotH = 8.4;
  const wallT = 2.0;

  const group = b.addNode(`slot_${slotId}`, { pos: [x, pcbTopY, z] });

  // Twee lange zijwanden links en rechts van de gleuf
  b.addBox({
    name: `${slotId}_wall_l`,
    size: [wallT, slotH, slotLen],
    pos: [-(slotWidth / 2 - wallT / 2), slotH / 2, 0],
    mat: mats.blackPlastic,
    parent: group
  });
  b.addBox({
    name: `${slotId}_wall_r`,
    size: [wallT, slotH, slotLen],
    pos: [slotWidth / 2 - wallT / 2, slotH / 2, 0],
    mat: mats.blackPlastic,
    parent: group
  });
  // Bodem van het slot
  b.addBox({
    name: `${slotId}_base`,
    size: [slotWidth, 2.2, slotLen],
    pos: [0, 1.1, 0],
    mat: mats.blackPlastic,
    parent: group
  });
  // Vergulde contactstrip zichtbaar in de gleuf
  b.addBox({
    name: `${slotId}_contacts`,
    size: [1.2, 2.4, slotLen - 10],
    pos: [0, 2.5, 0],
    mat: mats.gold,
    parent: group
  });
  // Asymmetrisch DDR4-nokje (keying bridge) in de gleuf
  b.addBox({
    name: `${slotId}_key_notch`,
    size: [slotWidth - 1.2, slotH - 0.6, 2.8],
    pos: [0, (slotH - 0.6) / 2, notchOffsetZ],
    mat: mats.darkGreyPlastic,
    parent: group
  });
  // Eindtorens aan boven- en onderzijde van het slot
  for (const dir of [-1, 1]) {
    b.addBox({
      name: `${slotId}_tower_${dir < 0 ? 'top' : 'bot'}`,
      size: [slotWidth + 1.0, slotH + 3.0, 5.2],
      pos: [0, (slotH + 3.0) / 2, dir * (slotLen / 2 + 2.6)],
      mat: mats.blackPlastic,
      parent: group
    });
  }

  // Beweegbare vergrendelklemmen (draaien rond X-as vanuit het scharnierpunt!)
  const latchTop = b.addNode(`latch_${slotId}_top`, {
    pos: [0, 3.0, -(slotLen / 2 + 3.5)],
    parent: group
  });
  b.addBox({
    name: `latch_${slotId}_top_body`,
    size: [6.2, 11.5, 4.4],
    pos: [0, 5.5, -1.2],
    mat: mats.darkGreyPlastic,
    parent: latchTop
  });
  b.addBox({
    name: `latch_${slotId}_top_tab`,
    size: [6.6, 2.6, 6.2],
    pos: [0, 11.2, -2.5],
    mat: mats.lightGreyPlastic,
    parent: latchTop
  });

  const latchBot = b.addNode(`latch_${slotId}_bottom`, {
    pos: [0, 3.0, slotLen / 2 + 3.5],
    parent: group
  });
  b.addBox({
    name: `latch_${slotId}_bottom_body`,
    size: [6.2, 11.5, 4.4],
    pos: [0, 5.5, 1.2],
    mat: mats.darkGreyPlastic,
    parent: latchBot
  });
  b.addBox({
    name: `latch_${slotId}_bottom_tab`,
    size: [6.6, 2.6, 6.2],
    pos: [0, 11.2, 2.5],
    mat: mats.lightGreyPlastic,
    parent: latchBot
  });

  // Ankerpunt waar de onderkant (edge connector) van een DDR4-module in klikt
  b.addNode(`mount_${slotId}`, {
    pos: [0, 2.6, 0],
    parent: group
  });

  return group;
}

/**
 * PCI Express slot langs de X-as (x16 = 89 mm, x1 = 25 mm).
 */
export function addPcieSlot(b, mats, { name, lengthMm, x, z, pcbTopY, withRetentionClip = false }) {
  const w = 7.8;
  const h = 8.8;
  const group = b.addNode(`slot_${name}`, { pos: [x, pcbTopY, z] });

  b.addBox({ size: [lengthMm, h, 2.2], pos: [0, h / 2, -(w / 2 - 1.1)], mat: mats.blackPlastic, parent: group });
  b.addBox({ size: [lengthMm, h, 2.2], pos: [0, h / 2, w / 2 - 1.1], mat: mats.blackPlastic, parent: group });
  b.addBox({ size: [lengthMm, 2.2, w], pos: [0, 1.1, 0], mat: mats.blackPlastic, parent: group });
  b.addBox({ size: [lengthMm - 4, 2.2, 1.2], pos: [0, 2.4, 0], mat: mats.gold, parent: group });
  // PCIe keying bridge links (na 14 mm)
  b.addBox({ size: [2.4, h - 0.5, w - 1.0], pos: [-lengthMm / 2 + 14.5, (h - 0.5) / 2, 0], mat: mats.darkGreyPlastic, parent: group });

  if (withRetentionClip) {
    b.addBox({ size: [11, 7.5, 9.5], pos: [lengthMm / 2 + 5.5, 4.5, 1.5], mat: mats.darkGreyPlastic, parent: group });
  }
  b.addNode(`mount_${name}`, { pos: [0, 2.6, 0], parent: group });
  return group;
}

/**
 * Rechthoekige vermogensconnector (bv. ATX 24-pin of ATX_12V 8-pin)
 * met aparte celwanden, donkere pinholtes en zichtbare metalen pinnen.
 */
export function addPowerHeader(b, mats, { portName, cols, rows, pitchMm = 4.2, x, z, pcbTopY, rotYDeg = 0 }) {
  const sizeX = cols * pitchMm + 2.4;
  const sizeZ = rows * pitchMm + 2.4;
  const h = 12.6;
  const wallT = 1.1;
  const group = b.addNode(`hdr_${portName}`, { pos: [x, pcbTopY, z], rotDeg: [0, rotYDeg, 0] });

  // Bodemplaat + 4 dunne buitenwanden (zodat de bovenkant echt hol is!)
  b.addBox({ size: [sizeX, 3.0, sizeZ], pos: [0, 1.5, 0], mat: mats.blackPlastic, parent: group });
  b.addBox({ size: [sizeX, h, wallT], pos: [0, h / 2, -(sizeZ / 2 - wallT / 2)], mat: mats.blackPlastic, parent: group });
  b.addBox({ size: [sizeX, h, wallT], pos: [0, h / 2, sizeZ / 2 - wallT / 2], mat: mats.blackPlastic, parent: group });
  b.addBox({ size: [wallT, h, sizeZ], pos: [-(sizeX / 2 - wallT / 2), h / 2, 0], mat: mats.blackPlastic, parent: group });
  b.addBox({ size: [wallT, h, sizeZ], pos: [sizeX / 2 - wallT / 2, h / 2, 0], mat: mats.blackPlastic, parent: group });

  // Tussenwandjes tussen de cellen (raster)
  for (let c = 1; c < cols; c++) {
    const cx = -((cols * pitchMm) / 2) + c * pitchMm;
    b.addBox({ size: [0.65, h - 1.0, sizeZ - wallT], pos: [cx, (h - 1.0) / 2 + 0.5, 0], mat: mats.darkGreyPlastic, parent: group });
  }
  for (let r = 1; r < rows; r++) {
    const rz = -((rows * pitchMm) / 2) + r * pitchMm;
    b.addBox({ size: [sizeX - wallT, h - 1.0, 0.65], pos: [0, (h - 1.0) / 2 + 0.5, rz], mat: mats.darkGreyPlastic, parent: group });
  }

  // Metalen pinnen in elke cel
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      const px = (c - (cols - 1) / 2) * pitchMm;
      const pz = (r - (rows - 1) / 2) * pitchMm;
      b.addBox({ size: [1.15, 7.4, 1.15], pos: [px, h - 4.2, pz], mat: mats.steel, parent: group });
    }
  }
  // Vergrendelnokje aan de buitenzijde
  b.addBox({ size: [1.8, 3.2, 5.2], pos: [sizeX / 2 + 0.85, h - 3.2, 0], mat: mats.darkGreyPlastic, parent: group });

  b.addNode(portName, { pos: [0, h, 0], parent: group });
  return group;
}

/**
 * 4-pin PWM ventilatorheader (CPU_FAN / SYS_FAN) met opstaande geleidetab.
 */
export function addFanHeader(b, mats, { portName, x, z, pcbTopY, rotYDeg = 0, plasticMat = null }) {
  const group = b.addNode(`hdr_${portName}`, { pos: [x, pcbTopY, z], rotDeg: [0, rotYDeg, 0] });
  const bodyMat = plasticMat || mats.lightGreyPlastic;
  // Basisplaatje
  b.addBox({ size: [11.0, 2.4, 5.2], pos: [0, 1.2, 0], mat: bodyMat, parent: group });
  // Opstaande tab (keying achter de eerste 3 pinnen)
  b.addBox({ size: [8.0, 9.2, 1.4], pos: [-1.1, 4.6, -1.9], mat: bodyMat, parent: group });
  // 4 pinnen (2.54 mm pitch)
  for (let i = 0; i < 4; i++) {
    b.addBox({ size: [0.65, 8.2, 0.65], pos: [(i - 1.5) * 2.54, 4.5, 0.3], mat: mats.steel, parent: group });
  }
  b.addNode(portName, { pos: [0, 9.2, 0], parent: group });
  return group;
}

/**
 * Holle SATA III datapoort met echte L-vormige binnentong en 7 goudcontacten.
 */
export function addSataPort(b, mats, { portName, x, z, pcbTopY, rotYDeg = 0 }) {
  const w = 14.8;
  const d = 6.2;
  const h = 8.0;
  const wall = 1.05;
  const group = b.addNode(`hdr_${portName}`, { pos: [x, pcbTopY, z], rotDeg: [0, rotYDeg, 0] });

  // Bodem + 4 buitenwanden (holle behuizing)
  b.addBox({ size: [w, 1.8, d], pos: [0, 0.9, 0], mat: mats.blackPlastic, parent: group });
  b.addBox({ size: [w, h, wall], pos: [0, h / 2, -(d / 2 - wall / 2)], mat: mats.blackPlastic, parent: group });
  b.addBox({ size: [w, h, wall], pos: [0, h / 2, d / 2 - wall / 2], mat: mats.blackPlastic, parent: group });
  b.addBox({ size: [wall, h, d], pos: [-(w / 2 - wall / 2), h / 2, 0], mat: mats.blackPlastic, parent: group });
  b.addBox({ size: [wall, h, d], pos: [w / 2 - wall / 2, h / 2, 0], mat: mats.blackPlastic, parent: group });

  // Kenmerkende L-vormige SATA-binnentong + 7 goudcontacten
  b.addBox({ size: [10.6, 5.4, 1.1], pos: [-0.4, 4.4, 0.3], mat: mats.darkGreyPlastic, parent: group });
  b.addBox({ size: [1.2, 5.4, 2.4], pos: [4.5, 4.4, -0.4], mat: mats.darkGreyPlastic, parent: group });
  for (let i = 0; i < 7; i++) {
    b.addBox({
      size: [0.75, 4.8, 0.35],
      pos: [-4.4 + i * 1.35, 4.5, 0.95],
      mat: mats.gold,
      parent: group
    });
  }

  b.addNode(portName, { pos: [0, h, 0], parent: group });
  return group;
}

/**
 * Herbruikbaar SATA 2,5"/3,5" drive-side connectorblok (Serial ATA Rev 3.x):
 * 15-pin SATA Power (breed, links bij label omhoog) + 7-pin SATA Data (smal, rechts),
 * beide met realistische L-vormige kunststof tong, afgeschermde omkasting en vergulde contacten
 * aan de onderzijde van de tong.
 *
 * Lokale oriëntatie: connectoren steken uit richting +Z (achterzijde van de schijf),
 * gecentreerd rond het blok (totale breedte ca. 41.5 mm, diepte 6.6 mm, hoogte 5.6 mm).
 * Exporteert twee functionele nodes: `portPowerName` (15-pin) en `portDataName` (7-pin),
 * en aparte subgroepen (`grp_sata_power`, `grp_sata_data`) zodat beide apart klikbaar zijn.
 */
export function addSataDriveComboConnector(
  b,
  mats,
  {
    name = 'sata_drive_combo',
    portPowerName = 'port_sata_power',
    portDataName = 'port_sata_data',
    pos = [0, 0, 0],
    rotDeg = [0, 0, 0],
    parent = b.root
  }
) {
  const group = b.addNode(name, { pos, rotDeg, parent });

  // Achterste kunststof drager/voetplaat in de uitsparing van de schijf
  const backW = 41.4;
  const bodyH = 5.4;
  b.addBox({
    name: `${name}_carrier`,
    size: [backW, bodyH, 2.0],
    pos: [0, 0, -2.6],
    mat: mats.blackPlastic,
    parent: group
  });

  // 3 stevige verticale scheidings- en geleideribben (links buiten, middenbrug tussen power & data, rechts buiten)
  const ribZ = 0.6;
  const ribDepth = 6.2;
  b.addBox({ size: [1.5, bodyH, ribDepth], pos: [-19.95, 0, ribZ], mat: mats.blackPlastic, parent: group });
  b.addBox({ size: [2.4, bodyH, ribDepth], pos: [4.6, 0, ribZ], mat: mats.blackPlastic, parent: group });
  b.addBox({ size: [1.5, bodyH, ribDepth], pos: [19.95, 0, ribZ], mat: mats.blackPlastic, parent: group });

  // Bovenste dunne beschermlip (recessed shroud zoals op een echte 2,5" SSD)
  b.addBox({ size: [backW, 0.85, ribDepth - 0.6], pos: [0, bodyH / 2 - 0.42, ribZ - 0.3], mat: mats.blackPlastic, parent: group });

  // --- 1. 15-pin SATA Power (links: x van -18.5 tot +2.7, midden x = -7.9) ---
  const powerGroup = b.addNode('grp_sata_power', { pos: [-7.9, 0, 0], parent: group });
  const pwrW = 21.0;
  // Horizontale L-tong (bovenin het connectorprofiel, dikte 1.25 mm)
  b.addBox({
    name: `${name}_power_tongue`,
    size: [pwrW, 1.25, 5.8],
    pos: [0, 0.35, 0.7],
    mat: mats.darkGreyPlastic,
    parent: powerGroup
  });
  // Verticale L-keying haak aan de linker buitenzijde (wijst naar beneden)
  b.addBox({
    name: `${name}_power_lkey`,
    size: [1.45, 2.7, 5.8],
    pos: [-(pwrW / 2 - 0.72), -0.35, 0.7],
    mat: mats.darkGreyPlastic,
    parent: powerGroup
  });
  // 15 vergulde contactvingers (1.27 mm pitch, zichtbaar aan de onderzijde én licht op de voorrand)
  for (let i = 0; i < 15; i++) {
    const px = -8.2 + i * 1.27;
    // Pinnen P4, P10, P12 zijn GND (iets langer in SATA hot-plug spec: +0.4 mm)
    const isPrecharge = i === 3 || i === 9 || i === 11;
    const contactLen = isPrecharge ? 5.2 : 4.7;
    b.addBox({
      size: [0.78, 0.38, contactLen],
      pos: [px, -0.32, 0.8 + (isPrecharge ? 0.2 : 0)],
      mat: mats.gold,
      parent: powerGroup
    });
  }
  b.addNode(portPowerName, { pos: [0, 0, 4.0], parent: powerGroup });

  // --- 2. 7-pin SATA Data (rechts: x van +6.5 tot +18.3, midden x = +12.4) ---
  const dataGroup = b.addNode('grp_sata_data', { pos: [12.4, 0, 0], parent: group });
  const dataW = 11.4;
  // Horizontale L-tong
  b.addBox({
    name: `${name}_data_tongue`,
    size: [dataW, 1.25, 5.8],
    pos: [0, 0.35, 0.7],
    mat: mats.darkGreyPlastic,
    parent: dataGroup
  });
  // Verticale L-keying haak aan de rechter buitenzijde (wijst naar beneden)
  b.addBox({
    name: `${name}_data_lkey`,
    size: [1.45, 2.7, 5.8],
    pos: [dataW / 2 - 0.72, -0.35, 0.7],
    mat: mats.darkGreyPlastic,
    parent: dataGroup
  });
  // 7 vergulde contactvingers (1.27 mm pitch; S1, S4, S7 zijn GND en licht langer)
  for (let i = 0; i < 7; i++) {
    const px = -4.2 + i * 1.27;
    const isGnd = i === 0 || i === 3 || i === 6;
    const contactLen = isGnd ? 5.2 : 4.7;
    b.addBox({
      size: [0.78, 0.38, contactLen],
      pos: [px, -0.32, 0.8 + (isGnd ? 0.2 : 0)],
      mat: mats.gold,
      parent: dataGroup
    });
  }
  b.addNode(portDataName, { pos: [0, 0, 4.0], parent: dataGroup });

  return group;
}

/**
 * Generieke pinheader (F_PANEL, F_USB, F_AUDIO, TPM, COM, D_LED1, LED_C, CI, CLR_CMOS, enz.).
 * Ondersteunt ontbrekende keying-pinnen via `missingCoords` (lijst van [col, row], 0-gebaseerd).
 */
export function addPinHeaderBlock(
  b,
  mats,
  { portName, cols, rows = 2, pitchMm = 2.54, x, z, pcbTopY, rotYDeg = 0, colorMat = null, missingCoords = [] }
) {
  const group = b.addNode(`hdr_${portName}`, { pos: [x, pcbTopY, z], rotDeg: [0, rotYDeg, 0] });
  const baseMat = colorMat || mats.blackPlastic;
  const missingSet = new Set(missingCoords.map(([c, r]) => `${c},${r}`));

  b.addBox({
    size: [cols * pitchMm + 1.2, 2.5, rows * pitchMm + 1.2],
    pos: [0, 1.25, 0],
    mat: baseMat,
    parent: group
  });
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      if (missingSet.has(`${c},${r}`)) continue;
      b.addBox({
        size: [0.6, 6.8, 0.6],
        pos: [(c - (cols - 1) / 2) * pitchMm, 4.2, (r - (rows - 1) / 2) * pitchMm],
        mat: mats.gold,
        parent: group
      });
    }
  }
  if (portName) {
    b.addNode(portName, { pos: [0, 7.6, 0], parent: group });
  }
  return group;
}

/**
 * Herbruikbare holle ommantelde pinheader (shrouded box header), bv. USB 3.2 Gen 1 (F_U32, 19-pin),
 * IDC-headers op industriële PLC's of JTAG/ISP-headers op embedded boards.
 * Met echte holle wanden, keying-uitsparing (notch) en ondersteuning voor ontbrekende keying-pinnen.
 */
export function addShroudedHeader(
  b,
  mats,
  {
    portName,
    cols = 10,
    rows = 2,
    pitchMm = 2.0,
    heightMm = 9.4,
    x,
    z,
    pcbTopY,
    rotYDeg = 0,
    notchSide = 'top',
    notchWidthMm = 4.6,
    colorMat = null,
    missingCoords = []
  }
) {
  const group = b.addNode(`hdr_${portName}`, { pos: [x, pcbTopY, z], rotDeg: [0, rotYDeg, 0] });
  const bodyMat = colorMat || mats.blackPlastic;
  const missingSet = new Set(missingCoords.map(([c, r]) => `${c},${r}`));

  const wall = 1.2;
  const innerW = cols * pitchMm + 1.6;
  const innerD = rows * pitchMm + 2.0;
  const outerW = innerW + wall * 2;
  const outerD = innerD + wall * 2;

  // Bodem + linker- en rechterzijwand
  b.addBox({ size: [outerW, 2.0, outerD], pos: [0, 1.0, 0], mat: bodyMat, parent: group });
  b.addBox({ size: [wall, heightMm, outerD], pos: [-(outerW / 2 - wall / 2), heightMm / 2, 0], mat: bodyMat, parent: group });
  b.addBox({ size: [wall, heightMm, outerD], pos: [outerW / 2 - wall / 2, heightMm / 2, 0], mat: bodyMat, parent: group });

  // Voor- en achterwand (met optionele keying-uitsparing in de opgegeven wand)
  const addWallWithOptionalNotch = (zPos, hasNotch) => {
    if (!hasNotch) {
      b.addBox({ size: [outerW, heightMm, wall], pos: [0, heightMm / 2, zPos], mat: bodyMat, parent: group });
      return;
    }
    const segW = (outerW - notchWidthMm) / 2;
    b.addBox({ size: [segW, heightMm, wall], pos: [-(notchWidthMm / 2 + segW / 2), heightMm / 2, zPos], mat: bodyMat, parent: group });
    b.addBox({ size: [segW, heightMm, wall], pos: [notchWidthMm / 2 + segW / 2, heightMm / 2, zPos], mat: bodyMat, parent: group });
    // Lage drempel onderaan de uitsparing
    b.addBox({ size: [notchWidthMm, 2.6, wall], pos: [0, 1.3, zPos], mat: bodyMat, parent: group });
  };

  addWallWithOptionalNotch(-(outerD / 2 - wall / 2), notchSide === 'top');
  addWallWithOptionalNotch(outerD / 2 - wall / 2, notchSide === 'bottom');

  // Vergulde contactpinnen binnenin de holle kooi
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      if (missingSet.has(`${c},${r}`)) continue;
      b.addBox({
        size: [0.55, heightMm - 2.2, 0.55],
        pos: [(c - (cols - 1) / 2) * pitchMm, (heightMm - 2.2) / 2 + 1.4, (r - (rows - 1) / 2) * pitchMm],
        mat: mats.gold,
        parent: group
      });
    }
  }

  if (portName) {
    b.addNode(portName, { pos: [0, heightMm, 0], parent: group });
  }
  return group;
}

/**
 * Herbruikbare M.2 Socket 3 (M-key) kaartconnector.
 * Opening kijkt standaard naar +X (waar de 2242/2260/2280 afstandsbusjes zitten).
 */
export function addM2Slot(b, mats, { name = 'm2a_cpu', x, z, pcbTopY, rotYDeg = 0 }) {
  const group = b.addNode(`slot_${name}`, { pos: [x, pcbTopY, z], rotDeg: [0, rotYDeg, 0] });
  const lenZ = 21.8;
  const depthX = 6.8;
  const h = 4.6;

  // Onderlip, bovenlip en achterwand zodat de gleuf aan +X echt open is
  b.addBox({ size: [depthX, 1.3, lenZ], pos: [0, 0.65, 0], mat: mats.blackPlastic, parent: group });
  b.addBox({ size: [depthX, 1.2, lenZ], pos: [0, h - 0.6, 0], mat: mats.blackPlastic, parent: group });
  b.addBox({ size: [1.8, h, lenZ], pos: [-(depthX / 2 - 0.9), h / 2, 0], mat: mats.blackPlastic, parent: group });
  b.addBox({ size: [depthX, h, 1.4], pos: [0, h / 2, -(lenZ / 2 - 0.7)], mat: mats.blackPlastic, parent: group });
  b.addBox({ size: [depthX, h, 1.4], pos: [0, h / 2, lenZ / 2 - 0.7], mat: mats.blackPlastic, parent: group });

  // M-key nokje (asymmetrisch bovenaan de gleuf)
  b.addBox({ size: [depthX - 1.0, 2.2, 1.5], pos: [0.4, 2.3, -5.6], mat: mats.darkGreyPlastic, parent: group });

  // Zichtbare gouden contactpinnen in de M.2 gleuf
  for (let i = 0; i < 16; i++) {
    const pz = -8.6 + i * 1.15;
    if (Math.abs(pz + 5.6) < 1.1) continue;
    b.addBox({ size: [2.2, 0.45, 0.55], pos: [1.5, 1.55, pz], mat: mats.gold, parent: group });
  }

  // Kleine metalen SMD-soldeeroortjes aan de uiteinden
  for (const side of [-1, 1]) {
    b.addBox({ size: [3.2, 0.8, 1.6], pos: [0.5, 0.4, side * (lenZ / 2 + 0.6)], mat: mats.steel, parent: group });
  }

  b.addNode(`mount_${name}`, { pos: [3.5, 2.6, 0], parent: group });
  return group;
}

/**
 * Kleine SMD status-LED (bv. QFLED, power/link/fault LED op moederborden en PLC's).
 */
export function addSmdLed(b, mats, { name, x, z, pcbTopY, ledMat = null }) {
  const group = b.addNode(name, { pos: [x, pcbTopY, z] });
  b.addBox({ size: [2.6, 0.7, 1.5], pos: [0, 0.35, 0], mat: mats.whitePlastic, parent: group });
  b.addBox({ size: [1.5, 0.65, 1.1], pos: [0, 0.9, 0], mat: ledMat || mats.ledOrange, parent: group });
  for (const side of [-1, 1]) {
    b.addBox({ size: [0.45, 0.65, 1.5], pos: [side * 1.4, 0.35, 0], mat: mats.steel, parent: group });
  }
  return group;
}

/**
 * Herbruikbare SOIC SMD-chip (bv. SOIC-8 SPI Flash BIOS/UEFI-chip, EEPROM, op-amp)
 * met zwarte behuizing, zilveren pootjes aan twee zijden, Pin-1 markering en laseropdruk.
 */
export function addSoicChip(
  b,
  mats,
  { name, pinsPerSide = 4, lengthMm = 5.4, widthMm = 4.6, heightMm = 2.0, x, z, pcbTopY, rotYDeg = 0, labelLines = [] }
) {
  const group = b.addNode(name, { pos: [x, pcbTopY, z], rotDeg: [0, rotYDeg, 0] });

  let topMat = mats.icBlack;
  if (labelLines.length > 0) {
    const linesMarkup = labelLines
      .map(
        (txt, i) =>
          `<text x="128" y="${96 + i * 44}" text-anchor="middle" font-family="Consolas" font-weight="700" font-size="${i === 0 ? 34 : 26}" fill="#b7bec8">${txt}</text>`
      )
      .join('');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
      <rect width="256" height="256" fill="#181a1f"/>
      <rect x="8" y="8" width="240" height="240" rx="14" fill="none" stroke="#2c303a" stroke-width="6"/>
      <circle cx="42" cy="42" r="14" fill="#d4dae3"/>
      ${linesMarkup}
    </svg>`;
    topMat = b.material(`mat_ic_${name}`, {
      color: [1, 1, 1, 1],
      metallic: 0.1,
      roughness: 0.48,
      pngBuffer: svgToPng(svg, 256)
    });
  }

  // Chipbehuizing
  b.addBox({
    name: `${name}_body`,
    size: [widthMm, heightMm, lengthMm],
    pos: [0, heightMm / 2 + 0.15, 0],
    mat: mats.icBlack,
    faceMats: { top: topMat },
    parent: group
  });

  // Zilveren gull-wing pootjes aan linker- en rechterzijde
  const pitch = lengthMm / (pinsPerSide + 0.6);
  for (let i = 0; i < pinsPerSide; i++) {
    const pz = (i - (pinsPerSide - 1) / 2) * pitch;
    for (const side of [-1, 1]) {
      b.addBox({
        size: [1.3, 0.5, 0.55],
        pos: [side * (widthMm / 2 + 0.55), 0.3, pz],
        mat: mats.steel,
        parent: group
      });
    }
  }
  return group;
}

/**
 * Herbruikbare vierkante QFP/QFN-chip (bv. Super I/O, netwerkcontroller, audio-codec, MCU)
 * met pootjes rondom alle vier zijden en leesbare laseropdruk.
 */
export function addQfpChip(
  b,
  mats,
  { name, sizeMm = 14, heightMm = 2.1, pinsPerSide = 10, x, z, pcbTopY, labelLines = [] }
) {
  const group = b.addNode(name, { pos: [x, pcbTopY, z] });

  let topMat = mats.icBlack;
  if (labelLines.length > 0) {
    const linesMarkup = labelLines
      .map(
        (txt, i) =>
          `<text x="128" y="${104 + i * 38}" text-anchor="middle" font-family="Consolas" font-weight="700" font-size="${i === 0 ? 34 : 24}" fill="#bcc3ce">${txt}</text>`
      )
      .join('');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
      <rect width="256" height="256" fill="#17191e"/>
      <rect x="8" y="8" width="240" height="240" rx="10" fill="none" stroke="#2d323c" stroke-width="6"/>
      <circle cx="38" cy="38" r="11" fill="#c5ccd6"/>
      ${linesMarkup}
    </svg>`;
    topMat = b.material(`mat_qfp_${name}`, {
      color: [1, 1, 1, 1],
      metallic: 0.12,
      roughness: 0.48,
      pngBuffer: svgToPng(svg, 256)
    });
  }

  b.addBox({
    name: `${name}_body`,
    size: [sizeMm, heightMm, sizeMm],
    pos: [0, heightMm / 2 + 0.15, 0],
    mat: mats.icBlack,
    faceMats: { top: topMat },
    parent: group
  });

  // Zilveren pootjes langs de 4 randen
  const pitch = (sizeMm - 2.0) / Math.max(1, pinsPerSide - 1);
  for (let i = 0; i < pinsPerSide; i++) {
    const off = -(sizeMm - 2.0) / 2 + i * pitch;
    for (const side of [-1, 1]) {
      b.addBox({ size: [1.1, 0.45, 0.45], pos: [side * (sizeMm / 2 + 0.45), 0.25, off], mat: mats.steel, parent: group });
      b.addBox({ size: [0.45, 0.45, 1.1], pos: [off, 0.25, side * (sizeMm / 2 + 0.45)], mat: mats.steel, parent: group });
    }
  }
  return group;
}

/**
 * AMD Wraith Stealth koeler + Ryzen 3 4300G op Socket AM4.
 * Realistische zwarte koelvinnen, ronde AMD-shroud, 5-blads ventilator,
 * én volledig uitgebouwde Socket AM4 (met scharnierende vergrendelhendel & oriëntatiedriehoekje),
 * aparte AMD Ryzen 3 4300G processor (met laseropdruk, gouden oriëntatiedriehoekje & PGA-pinnen)
 * en grijs koelpasta-laagje zodat Demo-stap 2.3 dit realistisch en veilig kan animeren.
 */
export function addWraithStealthCooler(b, mats, { x, z, pcbTopY }) {
  const group = b.addNode('cpu_wraith_stealth', { pos: [x, pcbTopY, z] });

  // --- 1. Socket AM4 (1331-pin ZIF PGA) met pinraster, hoekmarkering & scharnierende hendel ---
  const cpuGroup = b.addNode('grp_cpu_am4', { parent: group });
  const socketGroup = b.addNode('grp_am4_socket', { parent: cpuGroup });

  const am4SocketTopSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
    <rect width="512" height="512" fill="#e6e4dc"/>
    <rect x="10" y="10" width="492" height="492" rx="10" fill="#eceae3" stroke="#b9b5a8" stroke-width="6"/>
    <!-- Pinraster (4 blokken met middenuitsparing voor condensatoren) -->
    <g fill="#2b2e34">
      ${Array.from({ length: 18 }, (_, r) =>
        Array.from({ length: 18 }, (_, c) => {
          if (r >= 6 && r <= 11 && c >= 6 && c <= 11) return '';
          if (r === 0 && c === 0) return '';
          const px = 46 + c * 24.5;
          const py = 46 + r * 24.5;
          return `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="4.6"/>`;
        }).join('')
      ).join('')}
    </g>
    <!-- Middenuitsparing -->
    <rect x="182" y="182" width="148" height="148" rx="8" fill="#d5d1c6" stroke="#b4afa0" stroke-width="4"/>
    <text x="256" y="250" text-anchor="middle" font-family="Arial" font-weight="800" font-size="22" fill="#5e5b52">SOCKET</text>
    <text x="256" y="278" text-anchor="middle" font-family="Arial" font-weight="900" font-size="26" fill="#3a3832">AM4</text>
    <!-- Duidelijk oriëntatiedriehoekje linksboven (pin 1) -->
    <polygon points="18,18 68,18 18,68" fill="#d99a1e" stroke="#6c4b08" stroke-width="3"/>
  </svg>`;
  const socketTopMat = b.material('mat_am4_socket_top', {
    color: [1, 1, 1, 1],
    metallic: 0.04,
    roughness: 0.62,
    pngBuffer: svgToPng(am4SocketTopSvg, 512)
  });
  const socketIvory = b.material('mat_am4_ivory', {
    color: [0.87, 0.85, 0.80, 1],
    metallic: 0.04,
    roughness: 0.58
  });

  // AM4-socket basis (42 x 4.0 x 44 mm)
  b.addBox({
    name: 'am4_socket_base',
    size: [42, 4.0, 44],
    pos: [0, 2.0, 1.0],
    mat: socketIvory,
    faceMats: { top: socketTopMat },
    parent: socketGroup
  });
  // Verhoogde ZIF-schuifrand aan de bovenzijde (-Z)
  b.addBox({ size: [42, 4.8, 5.2], pos: [0, 2.4, -21.5], mat: socketIvory, parent: socketGroup });

  // Scharnierende metalen ZIF-vergrendelhendel langs de rechterzijde (+X, draait rond X omhoog!)
  const leverPivot = b.addNode('am4_retention_lever', { pos: [22.6, 3.2, -20.5], parent: socketGroup });
  // Stalen asje + lange hendel langs +Z + gehaakt drukuiteinde
  b.addCylinder({
    radiusTop: 1.3,
    radiusBottom: 1.3,
    height: 44,
    segments: 12,
    pos: [0, 0, 22],
    rotDeg: [90, 0, 0],
    mat: mats.steel,
    parent: leverPivot
  });
  b.addBox({ size: [5.5, 2.2, 3.2], pos: [2.2, 0.4, 43.2], mat: mats.steel, parent: leverPivot });

  // --- 2. AMD Ryzen 3 4300G Processor (apart uitneembaar in Demo-stap 2.3) ---
  const ryzenGroup = b.addNode('grp_cpu_ryzen', { pos: [0, 4.0, 1.0], parent: cpuGroup });

  const ryzenIhsSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
    <defs>
      <linearGradient id="ihs" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#d2d7df"/>
        <stop offset="50%" stop-color="#b9c0ca"/>
        <stop offset="100%" stop-color="#c9cfd8"/>
      </linearGradient>
    </defs>
    <rect width="512" height="512" rx="22" fill="url(#ihs)" stroke="#8b929e" stroke-width="8"/>
    <text x="256" y="136" text-anchor="middle" font-family="Arial" font-weight="900" font-size="44" fill="#3a404a" letter-spacing="4">AMD</text>
    <text x="256" y="218" text-anchor="middle" font-family="Arial" font-weight="900" font-size="70" fill="#232830" letter-spacing="3">RYZEN</text>
    <text x="256" y="280" text-anchor="middle" font-family="Consolas" font-weight="700" font-size="38" fill="#323842">3 4300G</text>
    <text x="256" y="334" text-anchor="middle" font-family="Consolas" font-size="22" fill="#4f5662">100-000000144 • RADEON GRAPHICS</text>
    <text x="256" y="370" text-anchor="middle" font-family="Consolas" font-size="18" fill="#5d6470">DIFFUSED IN TAIWAN • MADE IN MALAYSIA</text>
    <!-- Laser-gegraveerde oriëntatiehoek linksboven op de IHS -->
    <polygon points="34,34 86,34 34,86" fill="#d4a017"/>
  </svg>`;
  const ryzenIhsMat = b.material('mat_ryzen_ihs', {
    color: [1, 1, 1, 1],
    metallic: 0.78,
    roughness: 0.30,
    pngBuffer: svgToPng(ryzenIhsSvg, 512)
  });

  const ryzenPinsSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
    <rect width="512" height="512" fill="#17543c"/>
    <g fill="#dfb33a">
      ${Array.from({ length: 22 }, (_, r) =>
        Array.from({ length: 22 }, (_, c) => {
          if (r >= 8 && r <= 13 && c >= 8 && c <= 13) return '';
          if (r === 0 && c === 0) return '';
          const px = 26 + c * 21.8;
          const py = 26 + r * 21.8;
          return `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="4.8"/>`;
        }).join('')
      ).join('')}
    </g>
    <!-- Middenveld met kleine SMD-condensatoren -->
    <rect x="196" y="196" width="120" height="120" fill="#124230"/>
    <!-- Gouden oriëntatiedriehoekje in de hoek -->
    <polygon points="10,10 66,10 10,66" fill="#f5c542"/>
  </svg>`;
  const ryzenPinsMat = b.material('mat_ryzen_pins', {
    color: [1, 1, 1, 1],
    metallic: 0.82,
    roughness: 0.28,
    pngBuffer: svgToPng(ryzenPinsSvg, 512)
  });
  const cpuSubstrateMat = b.material('mat_ryzen_substrate', {
    color: [0.09, 0.34, 0.24, 1],
    metallic: 0.08,
    roughness: 0.48
  });

  // Groene organische substraat-PCB (40 x 1.3 x 40 mm) met gouden PGA-pinnen aan de onderzijde
  b.addBox({
    name: 'ryzen_substrate',
    size: [40, 1.3, 40],
    pos: [0, 0.65, 0],
    mat: cpuSubstrateMat,
    faceMats: { bottom: ryzenPinsMat },
    parent: ryzenGroup
  });
  // Zichtbaar gouden oriëntatiedriehoekje op de linker-bovenhoek van de groene substraat-PCB (-X, -Z)
  b.addBox({
    name: 'ryzen_gold_triangle',
    size: [4.2, 0.35, 4.2],
    pos: [-17.4, 1.45, -17.4],
    rotDeg: [0, 45, 0],
    mat: mats.gold,
    parent: ryzenGroup
  });
  // Zilveren nikkel-koperen Integrated Heat Spreader (IHS, 36.5 x 2.6 x 36.5 mm)
  b.addBox({
    name: 'ryzen_ihs',
    size: [36.5, 2.6, 36.5],
    pos: [0, 2.6, 0],
    mat: mats.steel,
    faceMats: { top: ryzenIhsMat },
    parent: ryzenGroup
  });

  // --- 3. Koelpasta-laagje (zichtbaar zodra de Wraith Stealth koeler in Demo-stap 2.3 omhoog gaat) ---
  const pasteSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
    <defs>
      <radialGradient id="tp" cx="48%" cy="46%" r="55%">
        <stop offset="0%" stop-color="#9ea5af"/>
        <stop offset="55%" stop-color="#878e99"/>
        <stop offset="100%" stop-color="#767d87"/>
      </radialGradient>
    </defs>
    <rect width="512" height="512" fill="url(#tp)"/>
    <!-- Subtiele micro-structuur van uitgesmeerde koelpasta -->
    <circle cx="215" cy="224" r="110" fill="#aeb5bf" opacity="0.34"/>
    <circle cx="298" cy="290" r="95" fill="#6f7680" opacity="0.28"/>
    <circle cx="256" cy="256" r="168" fill="none" stroke="#b6bcc6" stroke-width="6" opacity="0.26"/>
    <circle cx="256" cy="256" r="112" fill="none" stroke="#6c737e" stroke-width="4" opacity="0.2"/>
  </svg>`;
  const pasteMat = b.material('mat_thermal_paste', {
    color: [0.85, 0.87, 0.90, 1],
    metallic: 0.24,
    roughness: 0.44,
    pngBuffer: svgToPng(pasteSvg, 512)
  });
  // Dunne cirkelvormige laag grijze koelpasta op het midden van de IHS (y = 4.05 mm lokaal op ryzenGroup)
  b.addCylinder({
    name: 'cpu_thermal_paste',
    radiusTop: 11.4,
    radiusBottom: 12.2,
    height: 0.38,
    segments: 28,
    pos: [0, 4.08, 0],
    mat: pasteMat,
    topMat: pasteMat,
    parent: ryzenGroup
  });

  // Erwtgrote druppel koelpasta in het midden van de IHS (zichtbaar tijdens sub-stap 'Koelpasta aanbrengen' in Demo 2.3)
  const peaGroup = b.addNode('cpu_thermal_paste_pea', { pos: [0, 3.9, 0], parent: ryzenGroup });
  const peaMat = b.material('mat_thermal_paste_pea', {
    color: [0.52, 0.56, 0.62, 1],
    metallic: 0.18,
    roughness: 0.34
  });
  b.addCylinder({ radiusTop: 3.1, radiusBottom: 3.6, height: 1.0, segments: 22, pos: [0, 0.5, 0], mat: peaMat, parent: peaGroup });
  b.addCylinder({ radiusTop: 2.3, radiusBottom: 3.1, height: 0.9, segments: 22, pos: [0, 1.45, 0], mat: peaMat, parent: peaGroup });
  b.addCylinder({ radiusTop: 1.1, radiusBottom: 2.3, height: 0.7, segments: 20, pos: [0, 2.25, 0], mat: peaMat, parent: peaGroup });
  b.addCylinder({ radiusTop: 0.3, radiusBottom: 1.1, height: 0.4, segments: 16, pos: [0, 2.8, 0], mat: peaMat, parent: peaGroup });

  // --- 4. Wraith Stealth koelblok + ventilator (apart klikbaar & omhoog te tillen in Demo-stap 2.3) ---
  const coolerGroup = b.addNode('grp_wraith_cooler', { parent: group });

  // Zwarte ronde aluminium koelvinnen (kern + 18 radiale vinnen)
  b.addCylinder({ radiusTop: 43, radiusBottom: 43, height: 21, segments: 32, pos: [0, 18.8, 0], mat: mats.brushedAlu, parent: coolerGroup });
  // Contactvlak onderaan het koelblok met subtiele koelpasta-afdruk
  b.addCylinder({
    name: 'wraith_baseplate_paste',
    radiusTop: 13.0,
    radiusBottom: 13.0,
    height: 0.4,
    segments: 24,
    pos: [0, 8.2, 0],
    mat: pasteMat,
    parent: coolerGroup
  });
  for (let i = 0; i < 18; i++) {
    const angle = (i * 180) / 18;
    b.addBox({
      size: [89, 20.8, 1.3],
      pos: [0, 18.8, 0],
      rotDeg: [0, angle, 0],
      mat: mats.blackAnodized,
      parent: coolerGroup
    });
  }

  // 4 veerbelaste AM4-bevestigingsschroeven op de hoeken (90 x 54 mm AM4 patroon, individueel benoemd)
  const screwCoords = [
    [-45, -27],
    [45, 27],
    [-45, 27],
    [45, -27]
  ];
  screwCoords.forEach(([sx, sz], idx) => {
    const scNode = b.addNode(`wraith_screw_${idx}`, { pos: [sx, 0, sz], parent: coolerGroup });
    b.addCylinder({ radiusTop: 3.8, radiusBottom: 3.8, height: 26, segments: 12, pos: [0, 13.5, 0], mat: mats.blackPlastic, parent: scNode });
    b.addCylinder({ radiusTop: 3.2, radiusBottom: 3.2, height: 2.2, segments: 12, pos: [0, 27.0, 0], mat: mats.steel, parent: scNode });
    // Kruiskopgleuf bovenop de veerschroef
    b.addBox({ size: [3.6, 0.5, 0.7], pos: [0, 28.1, 0], mat: mats.icBlack, parent: scNode });
    b.addBox({ size: [0.7, 0.5, 3.6], pos: [0, 28.1, 0], mat: mats.icBlack, parent: scNode });
  });

  // Bovenste ventilatorbehuizing (ring van ~92 mm diameter, hoogte 19 mm)
  const fanBaseY = 29;
  const fanH = 19;
  const ringR = 45;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const deg = -(i / 16) * 360;
    b.addBox({
      size: [4.2, fanH, 19.5],
      pos: [Math.cos(a) * ringR, fanBaseY + fanH / 2, Math.sin(a) * ringR],
      rotDeg: [0, deg, 0],
      mat: mats.blackPlastic,
      parent: coolerGroup
    });
  }

  const amdBadgeSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
    <circle cx="128" cy="128" r="124" fill="#17181b"/>
    <circle cx="128" cy="128" r="112" fill="none" stroke="#363940" stroke-width="5"/>
    <text x="128" y="118" text-anchor="middle" font-family="Arial" font-weight="900" font-size="46" fill="#e6e8ec" letter-spacing="3">AMD</text>
    <text x="128" y="156" text-anchor="middle" font-family="Arial" font-weight="700" font-size="22" fill="#e04f26" letter-spacing="2">RYZEN 3</text>
    <text x="128" y="182" text-anchor="middle" font-family="Arial" font-size="16" fill="#9aa0aa">4300G • WRAITH</text>
  </svg>`;
  const hubMat = b.material('mat_amd_hub', {
    color: [1, 1, 1, 1],
    metallic: 0.15,
    roughness: 0.4,
    pngBuffer: svgToPng(amdBadgeSvg, 256)
  });

  // Ventilatornaaf met AMD Ryzen 3 opdruk
  b.addCylinder({
    name: 'wraith_fan_hub',
    radiusTop: 18,
    radiusBottom: 18,
    height: 14,
    segments: 24,
    pos: [0, fanBaseY + 10.5, 0],
    mat: mats.blackPlastic,
    topMat: hubMat,
    parent: coolerGroup
  });

  // 5 zwarte ventilatorbladen (licht gekanteld)
  for (let i = 0; i < 5; i++) {
    const aDeg = i * 72;
    const rad = (aDeg * Math.PI) / 180;
    const rMid = 29;
    b.addBox({
      size: [24, 2.2, 16],
      pos: [Math.cos(rad) * rMid, fanBaseY + 10, Math.sin(rad) * rMid],
      rotDeg: [24, -aDeg, 0],
      mat: mats.darkGreyPlastic,
      parent: coolerGroup
    });
  }

  // Kabeluitgang van de Wraith Stealth koeler (beweegt mee met de koeler!)
  b.addNode('port_cooler_fan_origin', { pos: [30, fanBaseY + 4, -34], parent: coolerGroup });
  b.addNode('inspect_cpu_cooler', { pos: [0, fanBaseY + 18, 0], parent: group });

  return group;
}
