/**
 * Procedurele glTF 2.0 (.glb) generator voor de Gigabyte A520M S2H (Micro-ATX)
 * met vast gemonteerde AMD Ryzen 3 4300G + Wraith Stealth koeler (zoals in Labo Assemblage).
 *
 * Bron: ICEES/datasheets/mb-manual-a520m-s2h-e-1301.pdf + moederbord-a520m-s2h.jpg
 * Afmetingen PCB: 205 mm (X) x 244 mm (Z) x 1.8 mm (Y)
 */

import { GltfPartBuilder, svgToPng } from '../../_primitives/gltf-builder.mjs';
import {
  getCommonMaterials,
  addDdr4Slot,
  addPcieSlot,
  addPowerHeader,
  addFanHeader,
  addSataPort,
  addPinHeaderBlock,
  addShroudedHeader,
  addM2Slot,
  addSmdLed,
  addSoicChip,
  addQfpChip,
  addWraithStealthCooler
} from '../../_primitives/pc-connectors.mjs';
import {
  addUsbAPort,
  addPs2ComboPort,
  addVgaPort,
  addDviPort,
  addHdmiPort,
  addRj45Port,
  addAudioJack
} from '../../_primitives/rear-io-connectors.mjs';

const W = 205; // mm (X: -102.5 .. +102.5)
const D = 244; // mm (Z: -122 .. +122)
const PCB_T = 1.8;
const TOP_Y = PCB_T / 2;

function mmToSvgX(xMm) {
  return ((xMm + W / 2) / W) * 1025;
}

function mmToSvgY(zMm) {
  return ((zMm + D / 2) / D) * 1220;
}

function createMotherboardSilkscreenSvg() {
  const holes = [
    [-76, -112],
    [68, -112],
    [-86, 42],
    [65, 42],
    [-93, 112],
    [65, 103]
  ];

  const holeMarkup = holes
    .map(([x, z]) => {
      const sx = mmToSvgX(x).toFixed(1);
      const sy = mmToSvgY(z).toFixed(1);
      return `<g>
        <circle cx="${sx}" cy="${sy}" r="16" fill="#9ea3aa" stroke="#cfd4db" stroke-width="2"/>
        <circle cx="${sx}" cy="${sy}" r="8" fill="#151313"/>
      </g>`;
    })
    .join('\n');

  // Subtiele koperbanen op de donkere PCB
  const traces = [];
  for (let i = 0; i < 18; i++) {
    const x1 = 470 + i * 6;
    const x2 = 740 + (i % 6) * 6;
    traces.push(`<path d="M ${x1} 360 L ${x1 + 35} 395 L ${x2} 395" fill="none" stroke="#2d2623" stroke-width="2"/>`);
  }
  for (let i = 0; i < 12; i++) {
    const y = 760 + i * 7;
    traces.push(`<path d="M 320 ${y} L 650 ${y} L 710 ${y + 35}" fill="none" stroke="#2c2522" stroke-width="1.8"/>`);
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1025" height="1220" viewBox="0 0 1025 1220">
    <rect width="1025" height="1220" fill="#1c1817"/>

    <!-- Gigabyte diagonale grafische strepen -->
    <g opacity="0.22">
      <polygon points="0,120 340,0 440,0 0,220" fill="#8b9098"/>
      <polygon points="560,0 1025,380 1025,440 500,0" fill="#6d737c"/>
      <polygon points="0,780 620,1220 520,1220 0,850" fill="#7c828b"/>
      <line x1="120" y1="670" x2="960" y2="960" stroke="#aeb4bc" stroke-width="14"/>
      <line x1="90" y1="710" x2="880" y2="990" stroke="#606670" stroke-width="6"/>
    </g>

    <!-- Koperbanen -->
    <g>${traces.join('')}</g>

    <!-- Audio Noise Guard scheidingslijn (Gigabyte kenmerk linksonder) -->
    <path d="M 12 860 L 148 860 L 178 890 L 178 1212" fill="none" stroke="#b9872e" stroke-width="3.2" opacity="0.72"/>

    <!-- Montagegaten -->
    ${holeMarkup}

    <!-- Silkscreen labels (exacte posities t.o.v. de componenten, conform handleiding Rev. 1301) -->
    <g fill="#e4e7ec" font-family="Arial" font-weight="700">
      <text x="${mmToSvgX(-46)}" y="${mmToSvgY(-97)}" font-size="17" text-anchor="middle">ATX_12V</text>
      <text x="${mmToSvgX(43)}" y="${mmToSvgY(-101)}" font-size="16" text-anchor="middle">CPU_FAN</text>

      <text x="${mmToSvgX(43)}" y="${mmToSvgY(-68)}" font-size="22" transform="rotate(-90 ${mmToSvgX(43)} ${mmToSvgY(-68)})">DDR4</text>
      <text x="${mmToSvgX(48)}" y="${mmToSvgY(-48)}" font-size="20" transform="rotate(-90 ${mmToSvgX(48)} ${mmToSvgY(-48)})">Socket AM4</text>

      <text x="${mmToSvgX(52)}" y="${mmToSvgY(42)}" font-size="15" transform="rotate(-90 ${mmToSvgX(52)} ${mmToSvgY(42)})">DDR4_A1</text>
      <text x="${mmToSvgX(63)}" y="${mmToSvgY(42)}" font-size="15" transform="rotate(-90 ${mmToSvgX(63)} ${mmToSvgY(42)})">DDR4_B1</text>

      <text x="${mmToSvgX(97)}" y="${mmToSvgY(-90)}" font-size="19" fill="#d0d5dc" transform="rotate(-90 ${mmToSvgX(97)} ${mmToSvgY(-90)})">Designed in Taipei</text>
      <text x="${mmToSvgX(97)}" y="${mmToSvgY(10)}" font-size="21" fill="#d0d5dc" transform="rotate(-90 ${mmToSvgX(97)} ${mmToSvgY(10)})">Ultra Durable</text>
      <text x="${mmToSvgX(98)}" y="${mmToSvgY(58)}" font-size="15" fill="#d0d5dc" transform="rotate(-90 ${mmToSvgX(98)} ${mmToSvgY(58)})">ErP Ready</text>
      <text x="${mmToSvgX(78)}" y="${mmToSvgY(-36)}" font-size="16" transform="rotate(-90 ${mmToSvgX(78)} ${mmToSvgY(-36)})">ATX</text>

      <!-- Midden: M_BIOS, merk + modelnaam -->
      <text x="${mmToSvgX(6)}" y="${mmToSvgY(15)}" font-size="16" text-anchor="start" fill="#f1f5f9">M_BIOS</text>
      <text x="${mmToSvgX(2)}" y="${mmToSvgY(28)}" font-size="30" text-anchor="middle" letter-spacing="4">GIGABYTE</text>
      <text x="${mmToSvgX(8)}" y="${mmToSvgY(51)}" font-size="32" text-anchor="middle" letter-spacing="2" fill="#f3f5f8">A520M S2H</text>

      <!-- M.2 & PCIe -->
      <text x="${mmToSvgX(-18)}" y="${mmToSvgY(53)}" font-size="14" text-anchor="middle">M2A_CPU</text>
      <text x="${mmToSvgX(14)}" y="${mmToSvgY(33)}" font-size="14" text-anchor="middle">42</text>
      <text x="${mmToSvgX(32)}" y="${mmToSvgY(33)}" font-size="14" text-anchor="middle">60</text>
      <text x="${mmToSvgX(52)}" y="${mmToSvgY(33)}" font-size="14" text-anchor="middle">80</text>
      <text x="${mmToSvgX(-42)}" y="${mmToSvgY(31)}" font-size="15" text-anchor="middle">PCIEX1_1</text>
      <text x="${mmToSvgX(-34)}" y="${mmToSvgY(73)}" font-size="16" text-anchor="middle">PCIEX16</text>
      <text x="${mmToSvgX(-42)}" y="${mmToSvgY(107.5)}" font-size="14" text-anchor="middle">PCIEX1_2</text>

      <!-- Linkerrand: alle Rear I/O markeringen + SYS_FAN1 -->
      <text x="${mmToSvgX(-78)}" y="${mmToSvgY(-97)}" font-size="12.5">KB_MS_USB</text>
      <text x="${mmToSvgX(-78)}" y="${mmToSvgY(-68)}" font-size="13">VGA / DVI</text>
      <text x="${mmToSvgX(-78)}" y="${mmToSvgY(-36)}" font-size="13">HDMI</text>
      <text x="${mmToSvgX(-78)}" y="${mmToSvgY(-17)}" font-size="13">U32</text>
      <text x="${mmToSvgX(-80)}" y="${mmToSvgY(-6.5)}" font-size="11.5" fill="#fcd34d">QFLED</text>
      <text x="${mmToSvgX(-78)}" y="${mmToSvgY(1.5)}" font-size="12">QFLASH_PLUS</text>
      <text x="${mmToSvgX(-78)}" y="${mmToSvgY(19)}" font-size="13">U32_LAN</text>
      <text x="${mmToSvgX(-78)}" y="${mmToSvgY(35)}" font-size="13">AUDIO</text>
      <text x="${mmToSvgX(-56)}" y="${mmToSvgY(7.5)}" font-size="14" text-anchor="middle">SYS_FAN1</text>

      <!-- SATA3 met individuele poortnummers (3, 2, 1, 0) zoals in de handleiding -->
      <text x="${mmToSvgX(89)}" y="${mmToSvgY(61)}" font-size="14" text-anchor="middle">SATA3</text>
      <rect x="${mmToSvgX(97.5) - 7}" y="${mmToSvgY(68) - 8}" width="14" height="16" fill="none" stroke="#e4e7ec" stroke-width="1.5"/>
      <text x="${mmToSvgX(97.5)}" y="${mmToSvgY(68) + 5}" font-size="12" text-anchor="middle">3</text>

      <text x="${mmToSvgX(89)}" y="${mmToSvgY(84)}" font-size="14" text-anchor="middle">SATA3</text>
      <rect x="${mmToSvgX(97.5) - 7}" y="${mmToSvgY(92) - 8}" width="14" height="16" fill="none" stroke="#e4e7ec" stroke-width="1.5"/>
      <text x="${mmToSvgX(97.5)}" y="${mmToSvgY(92) + 5}" font-size="12" text-anchor="middle">2</text>
      <rect x="${mmToSvgX(97.5) - 7}" y="${mmToSvgY(101) - 8}" width="14" height="16" fill="none" stroke="#e4e7ec" stroke-width="1.5"/>
      <text x="${mmToSvgX(97.5)}" y="${mmToSvgY(101) + 5}" font-size="12" text-anchor="middle">1</text>
      <rect x="${mmToSvgX(97.5) - 7}" y="${mmToSvgY(110) - 8}" width="14" height="16" fill="none" stroke="#e4e7ec" stroke-width="1.5"/>
      <text x="${mmToSvgX(97.5)}" y="${mmToSvgY(110) + 5}" font-size="12" text-anchor="middle">0</text>

      <!-- Onderzijde: alle 12 interne headers (F_AUDIO t/m SYS_FAN2, conform echte bord langs onderrand) -->
      <text x="${mmToSvgX(-80)}" y="${mmToSvgY(121.3)}" font-size="11.5" text-anchor="middle">F_AUDIO</text>
      <text x="${mmToSvgX(-65)}" y="${mmToSvgY(104.0)}" font-size="11.5" text-anchor="middle">D_LED1</text>
      <text x="${mmToSvgX(-65)}" y="${mmToSvgY(121.3)}" font-size="11.5" text-anchor="middle">LED_C</text>
      <text x="${mmToSvgX(-49)}" y="${mmToSvgY(121.3)}" font-size="11.5" text-anchor="middle">TPM</text>
      <text x="${mmToSvgX(-32)}" y="${mmToSvgY(121.3)}" font-size="11.5" text-anchor="middle">COM</text>
      <text x="${mmToSvgX(-16)}" y="${mmToSvgY(121.3)}" font-size="11.5" text-anchor="middle">F_USB2</text>
      <text x="${mmToSvgX(0)}" y="${mmToSvgY(121.3)}" font-size="11.5" text-anchor="middle">F_USB1</text>
      <text x="${mmToSvgX(14)}" y="${mmToSvgY(100.0)}" font-size="11" text-anchor="middle">SPEAKER</text>
      <text x="${mmToSvgX(20.5)}" y="${mmToSvgY(108.0)}" font-size="11" text-anchor="middle">CI</text>
      <text x="${mmToSvgX(13.5)}" y="${mmToSvgY(121.3)}" font-size="10.2" text-anchor="middle">CLR_CMOS</text>
      <text x="${mmToSvgX(28)}" y="${mmToSvgY(121.3)}" font-size="11.5" text-anchor="middle">F_PANEL</text>
      <text x="${mmToSvgX(23.5)}" y="${mmToSvgY(111.0)}" font-size="7.4" text-anchor="middle" fill="#cbd5e1">+PLED-</text>
      <text x="${mmToSvgX(30.5)}" y="${mmToSvgY(111.0)}" font-size="7.4" text-anchor="middle" fill="#cbd5e1">+PW-</text>
      <text x="${mmToSvgX(50.5)}" y="${mmToSvgY(121.3)}" font-size="12" text-anchor="middle">F_U32</text>
      <text x="${mmToSvgX(72.5)}" y="${mmToSvgY(121.3)}" font-size="11.5" text-anchor="middle">SYS_FAN2</text>

      <!-- Chipset, LAN, CODEC, BAT, REV -->
      <text x="${mmToSvgX(40)}" y="${mmToSvgY(67)}" font-size="13" text-anchor="middle" fill="#cbd5e1">AMD A520</text>
      <text x="${mmToSvgX(-84)}" y="${mmToSvgY(62)}" font-size="11.5" text-anchor="middle">LAN</text>
      <text x="${mmToSvgX(-76)}" y="${mmToSvgY(89)}" font-size="11.5" text-anchor="middle">CODEC</text>
      <text x="${mmToSvgX(-44)}" y="${mmToSvgY(96)}" font-size="14" text-anchor="middle">BAT</text>
      <text x="${mmToSvgX(-98)}" y="${mmToSvgY(118)}" font-size="11.5" fill="#9ea3aa" transform="rotate(-90 ${mmToSvgX(-98)} ${mmToSvgY(118)})">REV: 1.0</text>
    </g>

    <!-- M.2 standoff ringetjes -->
    <circle cx="${mmToSvgX(14)}" cy="${mmToSvgY(40)}" r="8" fill="#c7ccd4" stroke="#1c1817" stroke-width="3"/>
    <circle cx="${mmToSvgX(32)}" cy="${mmToSvgY(40)}" r="8" fill="#c7ccd4" stroke="#1c1817" stroke-width="3"/>
    <circle cx="${mmToSvgX(52)}" cy="${mmToSvgY(40)}" r="8" fill="#c7ccd4" stroke="#1c1817" stroke-width="3"/>
  </svg>`;
}

function createBatteryTopSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
    <circle cx="128" cy="128" r="124" fill="#d7dce2"/>
    <circle cx="128" cy="128" r="114" fill="none" stroke="#a6aeb8" stroke-width="4"/>
    <text x="128" y="84" text-anchor="middle" font-family="Arial" font-weight="800" font-size="36" fill="#4b525c">KTS</text>
    <text x="128" y="114" text-anchor="middle" font-family="Arial" font-size="17" fill="#59606b">LITHIUM BATTERY</text>
    <text x="128" y="148" text-anchor="middle" font-family="Arial" font-weight="800" font-size="32" fill="#3b414a">CR2032</text>
    <text x="128" y="196" text-anchor="middle" font-family="Arial" font-weight="900" font-size="44" fill="#3b414a">+</text>
  </svg>`;
}

function createMacBarcodeSvg() {
  const bars = [];
  for (let i = 0; i < 24; i++) {
    const w = i % 3 === 0 ? 4 : 2;
    bars.push(`<rect x="${18 + i * 7.5}" y="18" width="${w}" height="46" fill="#15171c"/>`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="220" height="100" viewBox="0 0 220 100">
    <rect width="220" height="100" rx="4" fill="#f3f5f7"/>
    ${bars.join('')}
    <text x="110" y="86" text-anchor="middle" font-family="Consolas" font-weight="700" font-size="18" fill="#1a1d24">B42E993DEADD</text>
  </svg>`;
}

function addRearIo(b, mats) {
  // Buitenste rand van de PCB links ligt op x = -W/2 = -102.5 mm.
  // De metalen I/O-behuizingen lopen van x = -103 mm naar binnen tot x = -85 mm.
  const ioFaceX = -W / 2 - 1.0;

  // 1. KB_MS_USB (handleiding p. 10): 2x USB 2.0 (zwart) BOVEN + PS/2 combo (paars/groen 6-pin) ONDER
  const kbGroup = b.addNode('io_kb_ms_usb', { pos: [ioFaceX, TOP_Y, -101] });
  // Achterste metalen behuizing achter de gestapelde poorten
  b.addBox({ size: [12.0, 29.5, 16.0], pos: [12.5, 14.75, 0], mat: mats.steel, parent: kbGroup });
  // Onderste metalen mantel rond PS/2 (dichtst bij de PCB)
  b.addBox({ size: [7.0, 14.8, 16.0], pos: [3.5, 7.4, 0], mat: mats.steel, parent: kbGroup });
  // Bovenste metalen kooi rond de twee USB 2.0 poorten
  b.addBox({ size: [6.8, 14.8, 1.3], pos: [3.4, 22.1, -7.35], mat: mats.steel, parent: kbGroup });
  b.addBox({ size: [6.8, 14.8, 1.3], pos: [3.4, 22.1, 7.35], mat: mats.steel, parent: kbGroup });
  b.addBox({ size: [6.8, 1.4, 16.0], pos: [3.4, 22.0, 0], mat: mats.steel, parent: kbGroup });
  b.addBox({ size: [6.8, 1.4, 16.0], pos: [3.4, 28.8, 0], mat: mats.steel, parent: kbGroup });
  addPs2ComboPort(b, mats, { name: 'port_ps2_combo', x: -0.2, y: 7.4, z: 0, parent: kbGroup });
  addUsbAPort(b, mats, { name: 'port_usb2_bottom', x: 0, y: 18.4, z: 0, usb3: false, parent: kbGroup });
  addUsbAPort(b, mats, { name: 'port_usb2_top', x: 0, y: 25.6, z: 0, usb3: false, parent: kbGroup });

  // 2. VGA (blauw, 15-pin boven) + DVI-D (wit, 24-pin + platte sleuf onder)
  const vidGroup = b.addNode('io_vga_dvi', { pos: [ioFaceX, TOP_Y, -68] });
  b.addBox({ size: [15.5, 31.0, 38.0], pos: [12.8, 15.5, 0], mat: mats.steel, parent: vidGroup });
  addVgaPort(b, mats, { name: 'port_vga_dsub', x: 0, y: 23.2, z: -2.0, parent: vidGroup });
  addDviPort(b, mats, { name: 'port_dvi_d', x: 0, y: 7.4, z: 0, parent: vidGroup });

  // 3. HDMI (afgeschuinde metalen kraag + 19 goudcontacten)
  const hdmiGroup = b.addNode('io_hdmi', { pos: [ioFaceX, TOP_Y, -37] });
  addHdmiPort(b, mats, { name: 'port_hdmi', x: 0, y: 5.5, z: 0, parent: hdmiGroup });

  // 4. U32: 2x gestapelde USB 3.2 Gen 1 (helder blauw binnenstuk + 9 goudcontacten!)
  const u32Group = b.addNode('io_u32', { pos: [ioFaceX, TOP_Y, -18] });
  b.addBox({ size: [10.5, 16.2, 15.6], pos: [11.7, 8.1, 0], mat: mats.steel, parent: u32Group });
  b.addBox({ size: [6.8, 16.2, 1.1], pos: [3.4, 8.1, -7.25], mat: mats.steel, parent: u32Group });
  b.addBox({ size: [6.8, 16.2, 1.1], pos: [3.4, 8.1, 7.25], mat: mats.steel, parent: u32Group });
  b.addBox({ size: [6.8, 1.5, 15.6], pos: [3.4, 0.75, 0], mat: mats.steel, parent: u32Group });
  b.addBox({ size: [6.8, 1.3, 15.6], pos: [3.4, 8.1, 0], mat: mats.steel, parent: u32Group });
  b.addBox({ size: [6.8, 1.5, 15.6], pos: [3.4, 15.45, 0], mat: mats.steel, parent: u32Group });
  addUsbAPort(b, mats, { name: 'port_u32_bottom', x: 0, y: 4.5, z: 0, usb3: true, parent: u32Group });
  addUsbAPort(b, mats, { name: 'port_u32_top', x: 0, y: 11.7, z: 0, usb3: true, parent: u32Group });

  // 5. QFLASH_PLUS microswitch + QFLED status-LED (handleiding p. 4 & 11)
  const qfGroup = b.addNode('io_qflash_plus', { pos: [ioFaceX, TOP_Y, -1] });
  b.addBox({ size: [8, 5, 7], pos: [4.5, 2.5, 0], mat: mats.darkGreyPlastic, parent: qfGroup });
  b.addCylinder({
    radiusTop: 1.8,
    radiusBottom: 1.8,
    height: 3.5,
    segments: 14,
    pos: [-0.8, 2.8, 0],
    rotDeg: [0, 0, 90],
    mat: mats.blackPlastic,
    parent: qfGroup
  });
  b.addNode('port_qflash_plus', { pos: [-1.0, 3.0, 0], parent: qfGroup });
  addSmdLed(b, mats, { name: 'led_qfled', x: -87, z: -7.5, pcbTopY: TOP_Y, ledMat: mats.ledOrange });

  // 6. U32_LAN: RJ-45 Gigabit Ethernet boven + 2x blauwe USB 3.2 onder + MAC-barcode sticker bovenop
  const lanGroup = b.addNode('io_u32_lan', { pos: [ioFaceX, TOP_Y, 18] });
  const macMat = b.material('mat_lan_mac_label', {
    color: [1, 1, 1, 1],
    metallic: 0.05,
    roughness: 0.55,
    pngBuffer: svgToPng(createMacBarcodeSvg(), 220)
  });
  // Achterste deel van het RJ-45 + USB blok met MAC-adres sticker bovenop (zoals op de echte foto!)
  b.addBox({
    size: [14.5, 31.0, 16.4],
    pos: [13.5, 15.5, 0],
    mat: mats.steel,
    faceMats: { top: macMat },
    parent: lanGroup
  });
  // Voorste kooi tussen de USB-poorten en de RJ-45 poort
  b.addBox({ size: [6.8, 16.0, 1.4], pos: [3.4, 8.0, -7.5], mat: mats.steel, parent: lanGroup });
  b.addBox({ size: [6.8, 16.0, 1.4], pos: [3.4, 8.0, 7.5], mat: mats.steel, parent: lanGroup });
  b.addBox({ size: [6.8, 1.5, 16.4], pos: [3.4, 0.75, 0], mat: mats.steel, parent: lanGroup });
  b.addBox({ size: [6.8, 1.3, 16.4], pos: [3.4, 8.1, 0], mat: mats.steel, parent: lanGroup });
  b.addBox({ size: [6.8, 1.8, 16.4], pos: [3.4, 15.8, 0], mat: mats.steel, parent: lanGroup });
  // Achterwand direct achter de RJ-45 opening (van x=3.2 tot 6.5)
  b.addBox({ size: [3.6, 14.6, 16.4], pos: [5.0, 23.6, 0], mat: mats.steel, parent: lanGroup });
  addRj45Port(b, mats, { name: 'port_rj45_lan', x: 0, y: 23.6, z: 0, parent: lanGroup });
  addUsbAPort(b, mats, { name: 'port_lan_usb3_bottom', x: 0, y: 4.5, z: 0, usb3: true, parent: lanGroup });
  addUsbAPort(b, mats, { name: 'port_lan_usb3_top', x: 0, y: 11.7, z: 0, usb3: true, parent: lanGroup });

  // 7. AUDIO: 3x 3,5 mm jacks (blauw lijn-in, groen luidspreker, roze microfoon, direct onder U32_LAN conform bordfoto)
  const audGroup = b.addNode('io_audio', { pos: [ioFaceX, TOP_Y, 34.5] });
  b.addBox({ size: [16.5, 30.0, 13.8], pos: [8.25, 15.0, 0], mat: mats.darkGreyPlastic, parent: audGroup });
  b.addBox({ size: [1.0, 30.0, 14.0], pos: [0.4, 15.0, 0], mat: mats.steel, parent: audGroup });
  addAudioJack(b, mats, { name: 'port_audio_line_in', x: 0, y: 24.5, z: 0, ringMat: mats.audioBlue, parent: audGroup });
  addAudioJack(b, mats, { name: 'port_audio_line_out', x: 0, y: 15.0, z: 0, ringMat: mats.audioGreen, parent: audGroup });
  addAudioJack(b, mats, { name: 'port_audio_mic_in', x: 0, y: 5.5, z: 0, ringMat: mats.audioPink, parent: audGroup });
}

export async function build(outGlbPath) {
  const b = new GltfPartBuilder('gigabyte-a520m-s2h');
  const mats = getCommonMaterials(b);

  // PCB-materialen met scherpe silkscreen-texture op de bovenkant
  const pcbEdgeMat = b.material('mat_pcb_edge', { color: [0.11, 0.095, 0.09, 1], metallic: 0.05, roughness: 0.65 });
  const pcbTopMat = b.material('mat_pcb_top', {
    color: [1, 1, 1, 1],
    metallic: 0.08,
    roughness: 0.52,
    pngBuffer: svgToPng(createMotherboardSilkscreenSvg(), 1025)
  });

  // Ankerpunt op de onderzijde van de PCB (rust exact op de 6 messing standoffs van de behuizing)
  b.addNode('anchor_mb_mount', { pos: [0, -TOP_Y, 0] });

  // Hoofd-PCB (205 x 1.8 x 244 mm)
  b.addBox({
    name: 'pcb_board',
    size: [W, PCB_T, D],
    pos: [0, 0, 0],
    mat: pcbEdgeMat,
    faceMats: { top: pcbTopMat }
  });

  // Achterpaneel (Rear I/O)
  addRearIo(b, mats);

  // VRM-fasen (5 spoelen links van Socket AM4 + 2 boven + condensatoren, gegroepeerd voor klik-inspectie)
  const vrmGroup = b.addNode('grp_vrm', { pos: [0, TOP_Y, 0] });
  for (let i = 0; i < 5; i++) {
    const z = -76 + i * 14;
    b.addBox({ size: [10.5, 6.2, 10.5], pos: [-37, 3.1, z], mat: mats.chokeGrey, parent: vrmGroup });
    b.addCylinder({ radiusTop: 3.6, radiusBottom: 3.6, height: 8.5, segments: 14, pos: [-51, 4.25, z], mat: mats.steel, parent: vrmGroup });
  }
  for (let i = 0; i < 2; i++) {
    const x = -22 + i * 14;
    b.addBox({ size: [10.5, 6.2, 10.5], pos: [x, 3.1, -98], mat: mats.chokeGrey, parent: vrmGroup });
    b.addCylinder({ radiusTop: 3.6, radiusBottom: 3.6, height: 8.5, segments: 14, pos: [x, 4.25, -110], mat: mats.steel, parent: vrmGroup });
  }

  // AMD Ryzen 3 4300G + Wraith Stealth koeler (vast op Socket AM4)
  addWraithStealthCooler(b, mats, { x: 4, z: -42, pcbTopY: TOP_Y });

  // 2x DDR4 DIMM-slots (DDR4_A1 en DDR4_B1)
  addDdr4Slot(b, mats, { slotId: 'dimm_a1', x: 56, z: -34, pcbTopY: TOP_Y, notchOffsetZ: 4.4 });
  addDdr4Slot(b, mats, { slotId: 'dimm_b1', x: 67, z: -34, pcbTopY: TOP_Y, notchOffsetZ: 4.4 });

  // Vermogens- en ventilatorheaders
  addPowerHeader(b, mats, { portName: 'port_atx12v_8pin', cols: 4, rows: 2, x: -46, z: -112, pcbTopY: TOP_Y });
  addPowerHeader(b, mats, { portName: 'port_atx24', cols: 2, rows: 12, x: 90, z: -40, pcbTopY: TOP_Y });
  addFanHeader(b, mats, { portName: 'port_cpu_fan', x: 43, z: -113, pcbTopY: TOP_Y });
  addFanHeader(b, mats, { portName: 'port_sys_fan1', x: -56, z: 18, pcbTopY: TOP_Y, rotYDeg: 90 });
  addFanHeader(b, mats, { portName: 'port_sys_fan2', x: 72.5, z: 114.5, pcbTopY: TOP_Y });

  // M.2 Socket 3 slot (M2A_CPU) met echte M-key gleuf + 3 metalen montagebusjes (42, 60, 80)
  addM2Slot(b, mats, { name: 'm2a_cpu', x: -23, z: 39, pcbTopY: TOP_Y });
  const m2StandoffsGroup = b.addNode('grp_m2_standoffs', { pos: [0, TOP_Y, 40] });
  for (const mx of [14, 32, 52]) {
    b.addCylinder({
      radiusTop: 2.3,
      radiusBottom: 2.3,
      height: mx === 52 ? 3.2 : 0.7,
      segments: 14,
      pos: [mx, mx === 52 ? 1.6 : 0.35, 0],
      mat: mats.steel,
      parent: m2StandoffsGroup
    });
  }

  // PCI Express slots
  addPcieSlot(b, mats, { name: 'pcie_x1_1', lengthMm: 25, x: -42, z: 41, pcbTopY: TOP_Y });
  addPcieSlot(b, mats, { name: 'pcie_x16', lengthMm: 89, x: -11, z: 62, pcbTopY: TOP_Y, withRetentionClip: true });
  addPcieSlot(b, mats, { name: 'pcie_x1_2', lengthMm: 25, x: -42, z: 99, pcbTopY: TOP_Y });

  // CR2032 knoopcelbatterij (BAT)
  const batTopMat = b.material('mat_cr2032_top', {
    color: [1, 1, 1, 1],
    metallic: 0.78,
    roughness: 0.25,
    pngBuffer: svgToPng(createBatteryTopSvg(), 256)
  });
  const batGroup = b.addNode('grp_cmos_battery', { pos: [-44, TOP_Y, 82] });
  b.addCylinder({ radiusTop: 11.4, radiusBottom: 11.4, height: 4.0, segments: 24, pos: [0, 2.0, 0], mat: mats.blackPlastic, parent: batGroup });
  b.addCylinder({
    name: 'cmos_battery_cr2032',
    radiusTop: 10.0,
    radiusBottom: 10.0,
    height: 3.4,
    segments: 24,
    pos: [0, 3.0, 0],
    mat: mats.steel,
    topMat: batTopMat,
    parent: batGroup
  });

  // M_BIOS: 128 Mbit SPI Flash BIOS/UEFI-chip (SOIC-8, vlak boven GIGABYTE-logo zoals op het schema!)
  addSoicChip(b, mats, {
    name: 'ic_m_bios',
    pinsPerSide: 4,
    lengthMm: 6.4,
    widthMm: 5.4,
    heightMm: 2.2,
    x: -4,
    z: 14,
    pcbTopY: TOP_Y,
    labelLines: ['BIOS', 'MX25U128', 'UEFI']
  });

  // iTE Super I/O chip (QFP met pootjes en opdruk)
  addQfpChip(b, mats, {
    name: 'ic_ite_superio',
    sizeMm: 14.5,
    heightMm: 2.2,
    pinsPerSide: 12,
    x: -3,
    z: 82,
    pcbTopY: TOP_Y,
    labelLines: ['iTE', 'IT8688E', 'Super I/O']
  });

  // Realtek GbE LAN controller + Realtek audio-CODEC + 4 gouden audio-condensatoren
  addQfpChip(b, mats, {
    name: 'ic_realtek_lan',
    sizeMm: 7.5,
    heightMm: 1.6,
    pinsPerSide: 6,
    x: -84,
    z: 69,
    pcbTopY: TOP_Y,
    labelLines: ['RTL', '8111H']
  });
  addQfpChip(b, mats, {
    name: 'ic_audio_codec',
    sizeMm: 8.0,
    heightMm: 1.6,
    pinsPerSide: 7,
    x: -76,
    z: 96,
    pcbTopY: TOP_Y,
    labelLines: ['ALC', '887']
  });
  const audioCapsGroup = b.addNode('grp_audio_caps', { pos: [0, TOP_Y, 0] });
  for (const [cx, cz] of [
    [-93, 99],
    [-86, 99],
    [-93, 107],
    [-86, 107]
  ]) {
    b.addCylinder({
      radiusTop: 2.6,
      radiusBottom: 2.6,
      height: 6.8,
      segments: 14,
      pos: [cx, 3.4, cz],
      mat: mats.gold,
      parent: audioCapsGroup
    });
  }

  // AMD A520 Chipset koelblok (zwart geribd aluminium)
  const hsGroup = b.addNode('chipset_a520_heatsink', { pos: [40, TOP_Y, 84] });
  b.addBox({ size: [34, 3.2, 28], pos: [0, 1.6, 0], mat: mats.blackAnodized, parent: hsGroup });
  for (let i = 0; i < 8; i++) {
    const fx = -14 + i * 4.0;
    b.addBox({ size: [1.8, 12.5, 27], pos: [fx, 7.8, 0], mat: mats.blackAnodized, parent: hsGroup });
  }

  // 4x SATA III poorten (SATA3 3 bovenaan + SATA3 2, 1, 0 gestapeld, conform handleiding p. 4 & 15)
  addSataPort(b, mats, { portName: 'port_sata3_3', x: 89, z: 68, pcbTopY: TOP_Y });
  addSataPort(b, mats, { portName: 'port_sata3_2', x: 89, z: 92, pcbTopY: TOP_Y });
  addSataPort(b, mats, { portName: 'port_sata3_1', x: 89, z: 101, pcbTopY: TOP_Y });
  addSataPort(b, mats, { portName: 'port_sata3_0', x: 89, z: 110, pcbTopY: TOP_Y });

  // Onderzijde: alle interne pinheaders met exacte keying (ontbrekende pinnen) en realistische basiskleuren
  // Bron: Gigabyte A520M S2H handleiding p. 4, 14, 16-18
  addPinHeaderBlock(b, mats, {
    portName: 'port_f_audio',
    cols: 5,
    rows: 2,
    x: -80,
    z: 115,
    pcbTopY: TOP_Y,
    colorMat: mats.whitePlastic,
    missingCoords: [[3, 0]] // Pin 8 ontbreekt (HD Audio keying)
  });
  addPinHeaderBlock(b, mats, {
    portName: 'port_d_led1',
    cols: 4,
    rows: 1,
    x: -65,
    z: 109,
    pcbTopY: TOP_Y,
    colorMat: mats.whitePlastic,
    missingCoords: [[2, 0]] // Pin 3 ontbreekt (5V ARGB keying: [1, 2, _, 4])
  });
  addPinHeaderBlock(b, mats, {
    portName: 'port_led_c',
    cols: 4,
    rows: 1,
    x: -65,
    z: 116,
    pcbTopY: TOP_Y,
    colorMat: mats.whitePlastic
  });
  addPinHeaderBlock(b, mats, {
    portName: 'port_tpm',
    cols: 6,
    rows: 2,
    x: -49,
    z: 115,
    pcbTopY: TOP_Y,
    colorMat: mats.blackPlastic,
    missingCoords: [[1, 0]] // Pin 4 ontbreekt (12-pin SPI TPM keying)
  });
  addPinHeaderBlock(b, mats, {
    portName: 'port_com',
    cols: 5,
    rows: 2,
    x: -32,
    z: 115,
    pcbTopY: TOP_Y,
    colorMat: mats.blackPlastic,
    missingCoords: [[4, 0]] // Pin 10 ontbreekt (seriële COM keying)
  });
  addPinHeaderBlock(b, mats, {
    portName: 'port_f_usb2',
    cols: 5,
    rows: 2,
    x: -16,
    z: 115,
    pcbTopY: TOP_Y,
    colorMat: mats.whitePlastic,
    missingCoords: [[4, 1]] // Pin 9 ontbreekt (USB 2.0 keying)
  });
  addPinHeaderBlock(b, mats, {
    portName: 'port_f_usb1',
    cols: 5,
    rows: 2,
    x: 0,
    z: 115,
    pcbTopY: TOP_Y,
    colorMat: mats.whitePlastic,
    missingCoords: [[4, 1]] // Pin 9 ontbreekt (USB 2.0 keying)
  });
  addPinHeaderBlock(b, mats, {
    portName: 'port_speaker',
    cols: 4,
    rows: 1,
    x: 14,
    z: 104,
    pcbTopY: TOP_Y,
    colorMat: mats.blackPlastic
  });
  addPinHeaderBlock(b, mats, {
    portName: 'port_ci',
    cols: 2,
    rows: 1,
    x: 13.5,
    z: 110.5,
    pcbTopY: TOP_Y,
    colorMat: mats.blackPlastic
  });
  addPinHeaderBlock(b, mats, {
    portName: 'port_clr_cmos',
    cols: 2,
    rows: 1,
    x: 13.5,
    z: 116.5,
    pcbTopY: TOP_Y,
    colorMat: mats.blackPlastic
  });
  const fPanelGroup = addPinHeaderBlock(b, mats, {
    portName: 'port_f_panel',
    cols: 5,
    rows: 2,
    x: 27.5,
    z: 115,
    pcbTopY: TOP_Y,
    colorMat: mats.whitePlastic,
    missingCoords: [[4, 0]] // Pin 10 ontbreekt (No Pin; pin 9 is NC — handleiding p. 16)
  });
  // Subtiele kleurmarkeringen op de F_PANEL-basis + 4 exacte 2-pin jumper-ankers (Gigabyte A520M S2H handleiding p. 16)
  const fpPledMat = b.material('mat_fpanel_pled', { color: [0.16, 0.44, 0.88, 1], roughness: 0.48 });
  const fpPwMat = b.material('mat_fpanel_pw', { color: [0.18, 0.62, 0.34, 1], roughness: 0.48 });
  const fpHddMat = b.material('mat_fpanel_hdd', { color: [0.82, 0.18, 0.2, 1], roughness: 0.48 });
  const fpResMat = b.material('mat_fpanel_res', { color: [0.88, 0.56, 0.12, 1], roughness: 0.48 });
  b.addBox({ size: [4.8, 0.5, 2.3], pos: [-3.81, 2.65, -1.27], mat: fpPledMat, parent: fPanelGroup });
  b.addBox({ size: [4.8, 0.5, 2.3], pos: [1.27, 2.65, -1.27], mat: fpPwMat, parent: fPanelGroup });
  b.addBox({ size: [4.8, 0.5, 2.3], pos: [-3.81, 2.65, 1.27], mat: fpHddMat, parent: fPanelGroup });
  b.addBox({ size: [4.8, 0.5, 2.3], pos: [1.27, 2.65, 1.27], mat: fpResMat, parent: fPanelGroup });
  b.addNode('port_fpanel_pled', { pos: [-3.81, 7.6, -1.27], parent: fPanelGroup }); // Pin 2 (PLED+) & Pin 4 (PLED-)
  b.addNode('port_fpanel_pw', { pos: [1.27, 7.6, -1.27], parent: fPanelGroup });    // Pin 6 (PW+) & Pin 8 (PW-)
  b.addNode('port_fpanel_hdd', { pos: [-3.81, 7.6, 1.27], parent: fPanelGroup });   // Pin 1 (HD+) & Pin 3 (HD-)
  b.addNode('port_fpanel_res', { pos: [1.27, 7.6, 1.27], parent: fPanelGroup });    // Pin 5 (RES-) & Pin 7 (RES+)
  // F_U32: echte holle 19-pin USB 3.2 Gen 1 shrouded header (pin 20 ontbreekt, keying-gleuf bovenaan)
  addShroudedHeader(b, mats, {
    portName: 'port_f_u32',
    cols: 10,
    rows: 2,
    pitchMm: 2.0,
    heightMm: 9.4,
    x: 50.5,
    z: 114.5,
    pcbTopY: TOP_Y,
    notchSide: 'top',
    missingCoords: [[9, 1]] // Pin 20 ontbreekt
  });

  // Inspectie-aandachtspunten & detail-ankers (Verken-modus)
  b.addNode('inspect_rear_usb', { pos: [-102, TOP_Y + 15, -28] });
  b.addNode('inspect_power_fans', { pos: [12, TOP_Y + 10, 6] });
  b.addNode('inspect_vrm', { pos: [-37, TOP_Y + 8, -48] });
  b.addNode('inspect_cpu_socket', { pos: [4, TOP_Y + 12, -42] });
  b.addNode('inspect_model_silkscreen', { pos: [2, TOP_Y + 6, 56] });
  b.addNode('inspect_m2_standoffs', { pos: [32, TOP_Y + 3, 40] });
  b.addNode('inspect_bios_chip', { pos: [-4, TOP_Y + 3, 14] });
  b.addNode('inspect_chips_bios', { pos: [-36, TOP_Y + 5, 74] });
  b.addNode('inspect_dimm_slots', { pos: [61, TOP_Y + 10, -34] });
  b.addNode('inspect_dimm_notch', { pos: [56, TOP_Y + 9, -29.6] });
  b.addNode('inspect_cmos_battery', { pos: [-44, TOP_Y + 5, 82] });
  b.addNode('inspect_a520_chipset', { pos: [40, TOP_Y + 14, 84] });
  b.addNode('inspect_sata_chipset', { pos: [66, TOP_Y + 10, 88] });
  b.addNode('inspect_cpu_fan_header', { pos: [43, TOP_Y + 10, -112] });
  b.addNode('inspect_front_headers', { pos: [-14, TOP_Y + 6, 112] });

  await b.writeGlb(outGlbPath);
}
