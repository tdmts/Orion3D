/**
 * Procedurele glTF 2.0 (.glb) generator voor een herbruikbaar Belgisch AZERTY labo-toetsenbord (compact TKL).
 *
 * Afmetingen (B x H x D): 362 mm (X) x 24 mm (Y) x 134 mm (Z)
 * Oriëntatie:
 * - Voorkant (spatiebalk) langs +Z, achterzijde (USB-kabeluitgang) langs -Z.
 * - Rust op y = 0 mm (`anchor_desk_mount` op [0, 0, 0]).
 */

import { GltfPartBuilder, svgToPng } from '../../_primitives/gltf-builder.mjs';
import { getCommonMaterials } from '../../_primitives/pc-connectors.mjs';

const W = 362;
const H = 20;
const D = 134;

function createAzertyKeyDeckSvg() {
  // Haarscherp Belgisch AZERTY (TKL) toetsenbord-bovenvlak (1440 x 520 px)
  const keys = [];
  const drawKey = (x, y, w, h, label, sub = '', accent = false) => {
    const fill = accent ? '#253248' : '#20242c';
    const stroke = accent ? '#3b5278' : '#323846';
    keys.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="7" fill="${fill}" stroke="${stroke}" stroke-width="2.5"/>`);
    keys.push(`<rect x="${x + 4}" y="${y + 3}" width="${w - 8}" height="${h - 9}" rx="4" fill="#272c36"/>`);
    if (label) {
      const fs = label.length > 3 ? 13 : label.length > 1 ? 15 : 18;
      keys.push(`<text x="${x + 11}" y="${y + 24}" font-family="Arial, sans-serif" font-weight="700" font-size="${fs}" fill="#e6ecf5">${label}</text>`);
    }
    if (sub) {
      keys.push(`<text x="${x + w - 10}" y="${y + h - 12}" text-anchor="end" font-family="Arial, sans-serif" font-size="13" fill="#94a3b8">${sub}</text>`);
    }
  };

  // Rij 0: Functietoetsen (Esc, F1..F12, PrtSc, Del)
  drawKey(24, 24, 58, 44, 'Esc', '', true);
  for (let i = 0; i < 4; i++) drawKey(108 + i * 62, 24, 54, 44, `F${i + 1}`);
  for (let i = 0; i < 4; i++) drawKey(378 + i * 62, 24, 54, 44, `F${i + 5}`);
  for (let i = 0; i < 4; i++) drawKey(648 + i * 62, 24, 54, 44, `F${i + 9}`);
  drawKey(918, 24, 56, 44, 'Del', 'BIOS', true);
  drawKey(984, 24, 56, 44, 'Home');
  drawKey(1050, 24, 56, 44, 'End');

  // Status-LED's rechtsboven
  const ledRow = `
    <g transform="translate(1158, 36)">
      <circle cx="0" cy="0" r="6" fill="#22c55e"/>
      <text x="0" y="22" text-anchor="middle" font-family="Arial" font-size="11" fill="#94a3b8">NUM</text>
      <circle cx="52" cy="0" r="6" fill="#334155"/>
      <text x="52" y="22" text-anchor="middle" font-family="Arial" font-size="11" fill="#94a3b8">CAPS</text>
      <circle cx="104" cy="0" r="6" fill="#334155"/>
      <text x="104" y="22" text-anchor="middle" font-family="Arial" font-size="11" fill="#94a3b8">SCR</text>
    </g>
    <text x="1398" y="50" text-anchor="end" font-family="Arial" font-weight="800" font-size="17" fill="#64748b" letter-spacing="2">AZERTY BE</text>
  `;

  // Rij 1: Cijferrij Belgisch AZERTY
  const r1 = [
    ['²', '³'], ['1', '&amp;'], ['2', 'é'], ['3', '"'], ['4', "'"], ['5', '('],
    ['6', '§'], ['7', 'è'], ['8', '!'], ['9', 'ç'], ['0', 'à'], ['°', ')'], ['_', '-']
  ];
  r1.forEach(([top, bot], i) => drawKey(24 + i * 64, 92, 58, 56, top, bot));
  drawKey(24 + 13 * 64, 92, 126, 56, '← Backspace');

  // Rij 2: A Z E R T Y
  drawKey(24, 158, 92, 56, 'Tab ↹');
  const r2 = ['A', 'Z', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', '^', '$'];
  r2.forEach((k, i) => drawKey(122 + i * 64, 158, 58, 56, k));
  drawKey(122 + 12 * 64, 158, 92, 122, 'Enter ↵', '', true);

  // Rij 3: Q S D F G H J K L M
  drawKey(24, 224, 108, 56, 'Caps');
  const r3 = ['Q', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'M', 'ù', 'µ'];
  r3.forEach((k, i) => drawKey(138 + i * 64, 224, 58, 56, k));

  // Rij 4: W X C V B N
  drawKey(24, 290, 78, 56, '⇧ Shift');
  const r4 = ['&lt;', 'W', 'X', 'C', 'V', 'B', 'N', '?', '.', '/', '='];
  r4.forEach((k, i) => drawKey(108 + i * 64, 290, 58, 56, k));
  drawKey(108 + 11 * 64, 290, 170, 56, '⇧ Shift');

  // Rij 5: Onderste rij (Ctrl, Win, Alt, Spatie, Alt Gr, Ctrl)
  drawKey(24, 356, 82, 56, 'Ctrl');
  drawKey(112, 356, 70, 56, 'Fn');
  drawKey(188, 356, 76, 56, 'Alt');
  drawKey(270, 356, 408, 56, ''); // Spatiebalk
  drawKey(684, 356, 84, 56, 'Alt Gr');
  drawKey(774, 356, 76, 56, 'Menu');
  drawKey(856, 356, 126, 56, 'Ctrl');

  // Pijltjestoetsen rechts
  drawKey(1148, 290, 62, 56, '↑');
  drawKey(1080, 356, 62, 56, '←');
  drawKey(1148, 356, 62, 56, '↓');
  drawKey(1216, 356, 62, 56, '→');

  // Navigatieblokje boven pijltjes
  drawKey(1080, 158, 62, 56, 'Ins');
  drawKey(1148, 158, 62, 56, 'PgUp');
  drawKey(1216, 158, 62, 56, 'PgDn');
  drawKey(1296, 158, 108, 56, 'F2 / Del', 'UEFI', true);
  drawKey(1296, 224, 108, 56, 'F12', 'Boot', true);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="440" viewBox="0 0 1440 440">
    <rect width="1440" height="440" rx="16" fill="#14171d"/>
    <rect x="12" y="12" width="1416" height="416" rx="12" fill="#181c23" stroke="#282f3c" stroke-width="3"/>
    ${ledRow}
    ${keys.join('\n    ')}
  </svg>`;
}

export async function build(outGlbPath) {
  const b = new GltfPartBuilder('lab-keyboard-azerty');
  const mats = getCommonMaterials(b);

  const bodyMat = b.material('mat_kb_body', {
    color: [0.10, 0.11, 0.13, 1],
    metallic: 0.08,
    roughness: 0.52
  });
  const keyDeckMat = b.material('mat_kb_deck_azerty', {
    color: [1, 1, 1, 1],
    metallic: 0.06,
    roughness: 0.44,
    pngBuffer: svgToPng(createAzertyKeyDeckSvg(), 1280)
  });

  b.addNode('anchor_desk_mount', { pos: [0, 0, 0] });

  const kbGroup = b.addNode('grp_keyboard');
  // Licht hellend toetsenbordchassis (4.5° ergonomische helling richting gebruiker)
  b.addBox({
    name: 'keyboard_chassis',
    size: [W, H - 5, D],
    pos: [0, 10.5, 0],
    rotDeg: [4.2, 0, 0],
    mat: bodyMat,
    parent: kbGroup
  });
  // Achterste verhogingsvoetjes
  for (const sx of [-152, 152]) {
    b.addBox({
      size: [26, 8, 16],
      pos: [sx, 4, -(D / 2 - 14)],
      mat: mats.blackPlastic,
      parent: kbGroup
    });
  }
  // Opstaande toetsmatrix met scherpe Belgische AZERTY-opdruk
  b.addBox({
    name: 'keyboard_key_deck',
    size: [W - 14, 5.2, D - 14],
    pos: [0, 20.2, 0.6],
    rotDeg: [4.2, 0, 0],
    mat: mats.darkGreyPlastic,
    faceMats: { top: keyDeckMat },
    parent: kbGroup
  });

  // Rubber trekontlasting aan de achterzijde (-Z) waar de USB-kabel vertrekt
  b.addCylinder({
    name: 'keyboard_cable_boot',
    radiusTop: 3.4,
    radiusBottom: 4.2,
    height: 14,
    segments: 14,
    pos: [0, 14, -(D / 2 + 5)],
    rotDeg: [90, 0, 0],
    mat: mats.blackPlastic,
    parent: kbGroup
  });
  b.addNode('port_usb_cable_origin', { pos: [0, 14, -(D / 2 + 11.5)], parent: kbGroup });
  b.addNode('inspect_keyboard_top', { pos: [0, 22, 0] });

  await b.writeGlb(outGlbPath);
}
