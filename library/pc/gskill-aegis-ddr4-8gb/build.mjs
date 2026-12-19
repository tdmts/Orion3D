/**
 * Procedurele glTF 2.0 (.glb) generator voor de G.Skill Aegis 8GB DDR4 (F4-3200C16S-8GIS).
 *
 * Bron: ICEES/datasheets/gskill-aegis-8gb.pdf
 * JEDEC DDR4 UDIMM afmetingen: 133.35 mm (Z) x 31.25 mm (Y) x 3.6 mm (X)
 * Asymmetrische inkeping op z = +4.4 mm (exact passend bij DDR4-slot bij 0°).
 * Ankerpunt 'anchor_edge_connector' ligt op [0, 0, 0] (onderzijde midden).
 */

import { GltfPartBuilder, svgToPng } from '../../_primitives/gltf-builder.mjs';
import { getCommonMaterials } from '../../_primitives/pc-connectors.mjs';

const LEN = 133.35; // Z
const HEIGHT = 31.25; // Y
const PCB_T = 1.4; // X
const NOTCH_Z = 4.4; // mm onder het midden (+Z)
const NOTCH_W = 3.2; // mm

function createAegisFrontSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="280" viewBox="0 0 1200 280">
    <!-- Zwarte PCB achtergrond -->
    <rect width="1200" height="280" fill="#121316"/>

    <!-- G.Skill Aegis zwart-rood schild-sticker -->
    <rect x="8" y="8" width="1184" height="218" rx="6" fill="#17191e"/>
    <!-- Donkere diagonale textuurstrepen -->
    <g opacity="0.25" stroke="#30343e" stroke-width="6">
      <line x1="20" y1="220" x2="170" y2="10"/>
      <line x1="80" y1="220" x2="230" y2="10"/>
      <line x1="940" y1="220" x2="1090" y2="10"/>
      <line x1="1010" y1="220" x2="1160" y2="10"/>
    </g>

    <!-- Centrale rode Aegis-schild -->
    <polygon points="340,12 860,12 815,216 385,216" fill="#a8131d"/>
    <polygon points="370,22 830,22 795,204 405,204" fill="#d91e2a"/>
    <polygon points="440,22 760,22 730,204 470,204" fill="#8b0e17"/>
    <polygon points="525,40 675,40 650,188 550,188" fill="#1a1c22"/>
    <polygon points="555,58 645,58 628,170 572,170" fill="#d91e2a"/>
    <line x1="340" y1="12" x2="860" y2="12" stroke="#dce0e6" stroke-width="6"/>

    <!-- Links: G.SKILL logo -->
    <circle cx="135" cy="112" r="54" fill="none" stroke="#e21e2b" stroke-width="10" stroke-dasharray="220 120"/>
    <text x="155" y="138" font-family="Arial" font-weight="900" font-size="38" fill="#e21e2b" letter-spacing="2">G.SKILL</text>

    <!-- Rechts: AEGIS DDR4 -->
    <text x="905" y="128" font-family="Arial" font-weight="900" font-size="56" fill="#e21e2b" letter-spacing="3">AEGIS</text>
    <text x="1032" y="168" font-family="Arial" font-weight="800" font-size="32" fill="#f1f3f7" letter-spacing="2">DDR4</text>

    <!-- Onderste SMD-strook op de zwarte PCB -->
    <g fill="#696e77">
      <rect x="45" y="236" width="12" height="6"/>
      <rect x="75" y="236" width="12" height="6"/>
      <rect x="130" y="236" width="12" height="6"/>
      <rect x="210" y="236" width="12" height="6"/>
      <rect x="340" y="236" width="12" height="6"/>
      <rect x="490" y="236" width="12" height="6"/>
      <rect x="710" y="236" width="12" height="6"/>
      <rect x="850" y="236" width="12" height="6"/>
      <rect x="980" y="236" width="12" height="6"/>
      <rect x="1080" y="236" width="12" height="6"/>
    </g>
  </svg>`;
}

function createAegisBackSvg() {
  // 8 BGA DRAM chips zichtbaar + witte G.Skill specificatiesticker
  const chips = [];
  for (let i = 0; i < 8; i++) {
    const cx = 42 + i * 142;
    chips.push(`<rect x="${cx}" y="62" width="108" height="122" rx="4" fill="#1d2026" stroke="#2c303a" stroke-width="2"/>`);
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="280" viewBox="0 0 1200 280">
    <rect width="1200" height="280" fill="#121316"/>
    ${chips.join('\n')}

    <!-- Witte G.SKILL specificatiesticker (leesbaar voor de inventaris!) -->
    <rect x="355" y="24" width="490" height="182" rx="8" fill="#f4f6f8" stroke="#c7cdd6" stroke-width="3"/>
    <rect x="355" y="24" width="490" height="36" rx="6" fill="#d91e2a"/>
    <text x="378" y="50" font-family="Arial" font-weight="900" font-size="24" fill="#ffffff" letter-spacing="2">G.SKILL AEGIS</text>
    <text x="822" y="49" text-anchor="end" font-family="Arial" font-weight="700" font-size="18" fill="#ffe1e3">DDR4 UDIMM</text>

    <g font-family="Arial" fill="#1a1d22">
      <text x="378" y="92" font-weight="900" font-size="28">F4-3200C16S-8GIS</text>
      <text x="378" y="124" font-weight="700" font-size="21">8GB (1x8GB)  |  DDR4-3200 CL16-18-18-38</text>
      <text x="378" y="152" font-size="19" fill="#3a414d">XMP: 3200 MT/s @ 1.35V   •   SPD: 2133 MT/s @ 1.20V</text>
      <text x="378" y="186" font-family="Consolas" font-size="16" fill="#555e6c">Non-ECC • Unbuffered • Made in Taiwan • RoHS CE</text>
    </g>
  </svg>`;
}

export async function build(outGlbPath) {
  const b = new GltfPartBuilder('gskill-aegis-ddr4-8gb');
  const mats = getCommonMaterials(b);

  const pcbDark = b.material('mat_ram_pcb', { color: [0.08, 0.085, 0.095, 1], metallic: 0.05, roughness: 0.55 });
  const frontMat = b.material('mat_aegis_front', {
    color: [1, 1, 1, 1],
    metallic: 0.12,
    roughness: 0.42,
    pngBuffer: svgToPng(createAegisFrontSvg(), 1024)
  });
  const backMat = b.material('mat_aegis_back', {
    color: [1, 1, 1, 1],
    metallic: 0.06,
    roughness: 0.55,
    pngBuffer: svgToPng(createAegisBackSvg(), 1024)
  });

  // Ankerpunt aan de onderkant van de contactstrip (klikt exact in mount_dimm_a1 / b1)
  b.addNode('anchor_edge_connector', { pos: [0, 0, 0] });

  // Bovenste hoofdlichaam van de PCB (boven de contactstrip en inkeping)
  const mainH = HEIGHT - 5.2;
  b.addBox({
    name: 'ram_pcb_body',
    size: [PCB_T + 1.8, mainH, LEN],
    pos: [0, 5.2 + mainH / 2, 0],
    mat: pcbDark,
    faceMats: {
      right: frontMat,
      left: backMat
    }
  });

  // Contactstrip onderaan, opgesplitst in TWEE delen rondom de asymmetrische DDR4-inkeping!
  // Links (-Z) kant: van -LEN/2 tot (NOTCH_Z - NOTCH_W/2)
  const zMin = -LEN / 2;
  const zMax = LEN / 2;
  const notchStart = NOTCH_Z - NOTCH_W / 2;
  const notchEnd = NOTCH_Z + NOTCH_W / 2;

  const seg1Len = notchStart - zMin;
  const seg1Center = (zMin + notchStart) / 2;
  const seg2Len = zMax - notchEnd;
  const seg2Center = (notchEnd + zMax) / 2;

  // Onderste PCB + vergulde contactvingers (segment 1)
  b.addBox({
    name: 'ram_edge_seg1_pcb',
    size: [PCB_T, 5.2, seg1Len],
    pos: [0, 2.6, seg1Center],
    mat: pcbDark
  });
  b.addBox({
    name: 'ram_edge_seg1_gold',
    size: [PCB_T + 0.35, 3.6, seg1Len - 2.4],
    pos: [0, 1.9, seg1Center],
    mat: mats.gold
  });

  // Onderste PCB + vergulde contactvingers (segment 2)
  b.addBox({
    name: 'ram_edge_seg2_pcb',
    size: [PCB_T, 5.2, seg2Len],
    pos: [0, 2.6, seg2Center],
    mat: pcbDark
  });
  b.addBox({
    name: 'ram_edge_seg2_gold',
    size: [PCB_T + 0.35, 3.6, seg2Len - 2.4],
    pos: [0, 1.9, seg2Center],
    mat: mats.gold
  });

  // Subtiele 3D BGA DRAM-chips zichtbaar links en rechts naast de specificatiesticker (klikbaar in Verkennen)
  const dramGroup = b.addNode('grp_ram_dram', { pos: [-(PCB_T + 1.8) / 2 - 0.15, 0, 0] });
  for (const cz of [-55, -39, 39, 55]) {
    b.addBox({
      size: [0.35, 11.5, 11.2],
      pos: [0, 17.5, cz],
      mat: mats.icBlack,
      parent: dramGroup
    });
  }

  // Kleine afgeschuinde binnenrand bovenin de DDR4-inkeping (zodat je ook recht op de inkeping kan klikken)
  b.addBox({
    name: 'ram_notch_bridge',
    size: [PCB_T, 1.0, NOTCH_W],
    pos: [0, 4.9, NOTCH_Z],
    mat: pcbDark
  });

  // Inspectie-aandachtspunten & detail-ankers voor Verken-modus (buiten de stickertekst)
  b.addNode('inspect_ram_sticker', { pos: [-2.0, 18, 0] });
  b.addNode('inspect_ram_label_model', { pos: [-2.0, 31.5, -10] });
  b.addNode('inspect_ram_label_speed', { pos: [-2.0, 6.2, 12] });
  b.addNode('inspect_ram_dram', { pos: [-2.0, 17, -50] });
  b.addNode('inspect_ram_notch', { pos: [0, 1.5, NOTCH_Z] });
  b.addNode('inspect_ram_contacts', { pos: [0, 2.2, -32] });

  await b.writeGlb(outGlbPath);
}
