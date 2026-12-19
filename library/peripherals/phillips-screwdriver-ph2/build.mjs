/**
 * Procedurele glTF 2.0 (.glb) generator voor een ergonomische kruiskopschroevendraaier (Phillips #2 / PH2 × 100 mm).
 *
 * Lokale oriëntatie (geoptimaliseerd voor zowel werkbank-plaatsing als schroefanimaties):
 * - Oorsprong [0, 0, 0] (`anchor_tip`) = exacte kruiskoppunt!
 * - Schacht loopt langs +Y van y = 0 tot y = 104 mm.
 * - Ergonomisch blauw/donkergrijs handvat loopt langs +Y van y = 104 tot y = 212 mm.
 */

import { GltfPartBuilder, svgToPng } from '../../_primitives/gltf-builder.mjs';
import { getCommonMaterials } from '../../_primitives/pc-connectors.mjs';

function createHandleLabelSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="160" viewBox="0 0 512 160">
    <rect width="512" height="160" fill="#1d4ed8"/>
    <rect x="0" y="14" width="512" height="132" fill="#1e40af"/>
    <text x="128" y="96" text-anchor="middle" font-family="Arial" font-weight="900" font-size="44" fill="#ffffff" letter-spacing="2">PH2 × 100</text>
    <text x="378" y="96" text-anchor="middle" font-family="Arial" font-weight="800" font-size="34" fill="#dbeafe" letter-spacing="3">ORION LAB</text>
  </svg>`;
}

export async function build(outGlbPath) {
  const b = new GltfPartBuilder('phillips-screwdriver-ph2');
  const mats = getCommonMaterials(b);

  const chromeShaft = b.material('mat_sd_chrome', {
    color: [0.80, 0.83, 0.88, 1],
    metallic: 0.92,
    roughness: 0.18
  });
  const blackTip = b.material('mat_sd_black_tip', {
    color: [0.16, 0.18, 0.21, 1],
    metallic: 0.78,
    roughness: 0.34
  });
  const handleBlue = b.material('mat_sd_blue', {
    color: [0.12, 0.31, 0.82, 1],
    metallic: 0.04,
    roughness: 0.42
  });
  const handleLabelMat = b.material('mat_sd_label', {
    color: [1, 1, 1, 1],
    metallic: 0.04,
    roughness: 0.42,
    pngBuffer: svgToPng(createHandleLabelSvg(), 512)
  });
  const gripRubber = b.material('mat_sd_grip', {
    color: [0.11, 0.13, 0.16, 1],
    metallic: 0.02,
    roughness: 0.78
  });

  b.addNode('anchor_tip', { pos: [0, 0, 0] });

  const sdGroup = b.addNode('grp_screwdriver');

  // --- 1. Zwarte magnetische PH2 kruiskoppunt (y = 0 .. 14 mm) ---
  b.addCylinder({
    radiusTop: 2.7,
    radiusBottom: 0.9,
    height: 10,
    segments: 12,
    pos: [0, 5, 0],
    mat: blackTip,
    parent: sdGroup
  });
  // 4 zichtbare Phillips-vleugels aan de punt
  b.addBox({ size: [5.4, 11, 1.3], pos: [0, 6.2, 0], mat: blackTip, parent: sdGroup });
  b.addBox({ size: [1.3, 11, 5.4], pos: [0, 6.2, 0], mat: blackTip, parent: sdGroup });

  // --- 2. Chroom-vanadium metalen schacht (y = 11 .. 104 mm) ---
  b.addCylinder({
    name: 'screwdriver_shaft',
    radiusTop: 2.8,
    radiusBottom: 2.8,
    height: 94,
    segments: 18,
    pos: [0, 58, 0],
    mat: chromeShaft,
    parent: sdGroup
  });

  // --- 3. Ergonomisch tweekleurig handvat (y = 104 .. 212 mm) ---
  // Zeskantige anti-rolkraag
  b.addCylinder({
    radiusTop: 12.2,
    radiusBottom: 8.4,
    height: 14,
    segments: 6,
    pos: [0, 111, 0],
    mat: gripRubber,
    parent: sdGroup
  });
  // Getailleerde duimzone
  b.addCylinder({
    radiusTop: 11.4,
    radiusBottom: 12.2,
    height: 16,
    segments: 18,
    pos: [0, 126, 0],
    mat: handleBlue,
    parent: sdGroup
  });
  // Hoofdgrip met PH2-opdruk
  b.addCylinder({
    name: 'screwdriver_handle_body',
    radiusTop: 14.8,
    radiusBottom: 13.4,
    height: 56,
    segments: 20,
    pos: [0, 162, 0],
    mat: handleLabelMat,
    parent: sdGroup
  });
  // 6 antislip-rubberribben langs het handvat
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const deg = -(i / 6) * 360;
    b.addBox({
      size: [3.2, 52, 4.4],
      pos: [Math.cos(a) * 14.0, 162, Math.sin(a) * 14.0],
      rotDeg: [0, deg, 0],
      mat: gripRubber,
      parent: sdGroup
    });
  }
  // Afgeronde bolle kop met wit kruiskopsymbool bovenop (y = 190 .. 212 mm)
  b.addCylinder({
    radiusTop: 11.2,
    radiusBottom: 14.8,
    height: 18,
    segments: 20,
    pos: [0, 199, 0],
    mat: gripRubber,
    parent: sdGroup
  });
  b.addCylinder({
    radiusTop: 7.5,
    radiusBottom: 11.2,
    height: 5,
    segments: 18,
    pos: [0, 210, 0],
    mat: handleBlue,
    parent: sdGroup
  });
  b.addBox({ size: [8.5, 0.8, 2.0], pos: [0, 212.6, 0], mat: mats.whitePlastic, parent: sdGroup });
  b.addBox({ size: [2.0, 0.8, 8.5], pos: [0, 212.6, 0], mat: mats.whitePlastic, parent: sdGroup });

  b.addNode('inspect_screwdriver', { pos: [0, 110, 0] });

  await b.writeGlb(outGlbPath);
}
