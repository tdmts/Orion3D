/**
 * Procedurele glTF 2.0 (.glb) generator voor een herbruikbare koelpasta-spuit (thermal paste applicator).
 *
 * Lokale oriëntatie (identiek aan phillips-screwdriver-ph2 voor vloeiende demo-animaties):
 * - Oorsprong [0, 0, 0] (`anchor_tip`) = exacte spuitmond-tip!
 * - Spuitmond en cilinder lopen langs +Y van y = 0 tot y = 84 mm.
 * - Beweegbare plunjer (`syringe_plunger`) loopt van y = 84 tot y = 118 mm en schuift omlaag bij het doseren.
 */

import { GltfPartBuilder, svgToPng } from '../../_primitives/gltf-builder.mjs';
import { getCommonMaterials } from '../../_primitives/pc-connectors.mjs';

function createBarrelLabelSvg() {
  const ticks = Array.from({ length: 7 }, (_, i) => {
    const x = 68 + i * 56;
    return `<line x1="${x}" y1="12" x2="${x}" y2="32" stroke="#334155" stroke-width="3"/>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="160" viewBox="0 0 512 160">
    <rect width="512" height="160" fill="#e2e8f0"/>
    <rect x="0" y="38" width="512" height="84" fill="#1e293b"/>
    ${ticks}
    <text x="256" y="78" text-anchor="middle" font-family="Arial" font-weight="900" font-size="34" fill="#f8fafc" letter-spacing="2">THERMAL PASTE</text>
    <text x="256" y="108" text-anchor="middle" font-family="Arial" font-weight="700" font-size="20" fill="#38bdf8" letter-spacing="1.5">NON-CONDUCTIVE • 4 g</text>
    <text x="256" y="148" text-anchor="middle" font-family="Consolas" font-weight="700" font-size="16" fill="#475569">ORION LAB • CPU COMPOUND</text>
  </svg>`;
}

export async function build(outGlbPath) {
  const b = new GltfPartBuilder('thermal-paste-syringe');
  const mats = getCommonMaterials(b);

  const barrelMat = b.material('mat_tp_barrel', {
    color: [0.86, 0.89, 0.93, 1],
    metallic: 0.08,
    roughness: 0.34
  });
  const labelMat = b.material('mat_tp_label', {
    color: [1, 1, 1, 1],
    metallic: 0.06,
    roughness: 0.38,
    pngBuffer: svgToPng(createBarrelLabelSvg(), 512)
  });
  const nozzleMat = b.material('mat_tp_nozzle', {
    color: [0.22, 0.25, 0.30, 1],
    metallic: 0.08,
    roughness: 0.45
  });
  const pasteTipMat = b.material('mat_tp_paste_tip', {
    color: [0.54, 0.58, 0.64, 1],
    metallic: 0.18,
    roughness: 0.35
  });
  const plungerBlue = b.material('mat_tp_plunger', {
    color: [0.11, 0.36, 0.82, 1],
    metallic: 0.05,
    roughness: 0.40
  });

  b.addNode('anchor_tip', { pos: [0, 0, 0] });
  const rootGroup = b.addNode('grp_thermal_paste_syringe');

  // 1. Klein druppeltje koelpasta aan de uiterste spuitmond (y = 0 .. 1.6 mm)
  b.addCylinder({
    radiusTop: 1.0,
    radiusBottom: 0.65,
    height: 1.6,
    segments: 14,
    pos: [0, 0.8, 0],
    mat: pasteTipMat,
    parent: rootGroup
  });

  // 2. Spuitmond & schouder (y = 1.4 .. 22 mm)
  b.addCylinder({
    radiusTop: 1.8,
    radiusBottom: 1.15,
    height: 13.0,
    segments: 16,
    pos: [0, 7.9, 0],
    mat: nozzleMat,
    parent: rootGroup
  });
  b.addCylinder({
    radiusTop: 5.5,
    radiusBottom: 2.0,
    height: 7.5,
    segments: 20,
    pos: [0, 18.1, 0],
    mat: barrelMat,
    parent: rootGroup
  });

  // 3. Cilinderlichaam met label (y = 21.8 .. 84 mm)
  b.addCylinder({
    name: 'syringe_barrel',
    radiusTop: 5.6,
    radiusBottom: 5.6,
    height: 62.0,
    segments: 24,
    pos: [0, 52.8, 0],
    mat: labelMat,
    topMat: barrelMat,
    parent: rootGroup
  });

  // 4. Vingersteun / kraag bovenaan de cilinder (y = 83.8 mm)
  b.addBox({
    size: [24.0, 2.2, 11.2],
    pos: [0, 84.0, 0],
    mat: nozzleMat,
    parent: rootGroup
  });

  // 5. Beweegbare plunjer (schuift langs -Y tijdens het aanbrengen!)
  const plungerGroup = b.addNode('syringe_plunger', { pos: [0, 85.0, 0], parent: rootGroup });
  // Kruisvormige duwstang
  b.addBox({ size: [5.4, 30.0, 1.8], pos: [0, 15.0, 0], mat: plungerBlue, parent: plungerGroup });
  b.addBox({ size: [1.8, 30.0, 5.4], pos: [0, 15.0, 0], mat: plungerBlue, parent: plungerGroup });
  // Ronde duimkop bovenaan
  b.addCylinder({
    radiusTop: 7.6,
    radiusBottom: 7.2,
    height: 3.4,
    segments: 20,
    pos: [0, 31.2, 0],
    mat: plungerBlue,
    parent: plungerGroup
  });
  b.addCylinder({
    radiusTop: 5.6,
    radiusBottom: 5.6,
    height: 1.0,
    segments: 20,
    pos: [0, 33.1, 0],
    mat: mats.lightGreyPlastic,
    parent: plungerGroup
  });

  b.addNode('inspect_thermal_paste', { pos: [0, 56, 0] });

  await b.writeGlb(outGlbPath);
}
