/**
 * Procedurele glTF 2.0 (.glb) generator voor het afneembare metalen LINKER zijpaneel
 * van de Sharkoon S1000 (moederbordzijde, +Z).
 *
 * Kenmerken (conform ds-s1000-en-02.pdf p. 2 & 7):
 * - Matzwart staalplaat (423 x 382 x 1.6 mm), omgezette boven- en onderranden.
 * - Zijdelings 120 mm ventilatierooster (echte open 3D-honingraat + 4 optionele fan-gaten).
 * - Achterste omgezette flens met 2 zwarte gekartelde duimschroeven (thumbscrew) en verzonken trekgreep.
 */

import { GltfPartBuilder } from '../../_primitives/gltf-builder.mjs';
import { getCommonMaterials } from '../../_primitives/pc-connectors.mjs';
import { addScrew, addThreadedHole } from '../../_primitives/mechanical-parts.mjs';
import { addHoneycombGrille } from '../../_primitives/power-cooling.mjs';

const LEN = 423; // X: -211.5 .. +211.5
const H = 382;   // Y: -191 .. +191
const T = 1.6;   // Z: -0.8 .. +0.8

// Zijdelings 120 mm ventilatierooster (conform Sharkoon S1000 foto p. 2: links-midden boven GPU/CPU-zone)
const VENT_CX = -82;
const VENT_CY = -6;
const VENT_W = 114;
const VENT_H = 114;

export async function build(outGlbPath) {
  const b = new GltfPartBuilder('sharkoon-s1000-panel-left');
  const mats = getCommonMaterials(b);

  const steelBlack = b.material('mat_panel_steel_black', {
    color: [0.095, 0.10, 0.115, 1],
    metallic: 0.56,
    roughness: 0.45
  });
  const innerBlack = b.material('mat_panel_steel_inner', {
    color: [0.075, 0.08, 0.092, 1],
    metallic: 0.48,
    roughness: 0.52
  });

  b.addNode('anchor_sidepanel_left', { pos: [0, 0, 0] });

  const bodyGroup = b.addNode('grp_panel_left_body');

  // Hoofdplaat opgesplitst rond de echte open 114 x 114 mm zijventilatie-opening!
  const vxMin = VENT_CX - VENT_W / 2; // -139
  const vxMax = VENT_CX + VENT_W / 2; // -25
  const vyMin = VENT_CY - VENT_H / 2; // -63
  const vyMax = VENT_CY + VENT_H / 2; // +51

  // Achterste strook (x = -211.5 .. vxMin)
  b.addBox({
    size: [vxMin - (-LEN / 2), H, T],
    pos: [(-LEN / 2 + vxMin) / 2, 0, 0],
    mat: steelBlack,
    parent: bodyGroup
  });
  // Voorste strook (x = vxMax .. +211.5)
  b.addBox({
    size: [LEN / 2 - vxMax, H, T],
    pos: [(vxMax + LEN / 2) / 2, 0, 0],
    mat: steelBlack,
    parent: bodyGroup
  });
  // Bovenstrook boven ventilatierooster (x = vxMin .. vxMax, y = vyMax .. +191)
  b.addBox({
    size: [VENT_W, H / 2 - vyMax, T],
    pos: [VENT_CX, (vyMax + H / 2) / 2, 0],
    mat: steelBlack,
    parent: bodyGroup
  });
  // Onderstrook onder ventilatierooster (x = vxMin .. vxMax, y = -191 .. vyMin)
  b.addBox({
    size: [VENT_W, vyMin - (-H / 2), T],
    pos: [VENT_CX, (-H / 2 + vyMin) / 2, 0],
    mat: steelBlack,
    parent: bodyGroup
  });

  // Omgezette stalen schuifranden bovenaan, onderaan en vooraan (schuiven in het chassis)
  b.addBox({ size: [LEN, 2.2, 8.5], pos: [0, H / 2 - 1.1, -4.2], mat: innerBlack, parent: bodyGroup });
  b.addBox({ size: [LEN, 2.2, 8.5], pos: [0, -(H / 2 - 1.1), -4.2], mat: innerBlack, parent: bodyGroup });
  b.addBox({ size: [2.2, H - 10, 7.5], pos: [LEN / 2 - 1.1, 0, -3.7], mat: innerBlack, parent: bodyGroup });

  // Achterste omgezette bevestigingsflens (-X) + verzonken verticale handgreep
  b.addBox({ size: [2.0, H - 6, 13], pos: [-LEN / 2 + 1.0, 0, -6.5], mat: steelBlack, parent: bodyGroup });
  b.addBox({ size: [12, 92, 5.2], pos: [-LEN / 2 + 18, 0, 2.2], mat: innerBlack, parent: bodyGroup });

  // Echt open 3D-honingraat zijventilatierooster (in XY-vlak via rotDeg [0, 90, 0]) + 4 optionele 120 mm fangaten
  const ventGroup = b.addNode('grp_panel_left_vent');
  addHoneycombGrille(b, mats, {
    name: 'panel_left_honeycomb',
    widthZ: VENT_W,
    heightY: VENT_H,
    thicknessX: 1.6,
    hexRadiusMm: 3.4,
    wallMm: 1.2,
    pos: [VENT_CX, VENT_CY, 0],
    rotDeg: [0, 90, 0],
    mat: steelBlack,
    parent: ventGroup
  });
  for (const dx of [-52.5, 52.5]) {
    for (const dy of [-52.5, 52.5]) {
      addThreadedHole(b, mats, {
        name: `panel_left_fan_hole_${dx}_${dy}`,
        outerRadiusMm: 2.4,
        holeRadiusMm: 1.7,
        depthMm: 1.6,
        pos: [VENT_CX + dx, VENT_CY + dy, T / 2],
        rotDeg: [90, 0, 0],
        ringMat: steelBlack,
        parent: ventGroup
      });
    }
  }

  // 2 zwarte gekartelde duimschroeven (thumbscrews) aan de achterzijde (-X)
  const screwsGroup = b.addNode('grp_panel_left_thumbscrews');
  for (const sy of [-152, 152]) {
    addScrew(b, mats, {
      name: `panel_left_thumbscrew_${sy > 0 ? 'top' : 'bot'}`,
      headRadiusMm: 4.6,
      headHeightMm: 6.2,
      style: 'thumbscrew',
      pos: [-LEN / 2, sy, -7.0],
      rotDeg: [0, 0, 90],
      mat: steelBlack,
      parent: screwsGroup
    });
  }

  // Inspectiepunten
  b.addNode('inspect_panel_left_main', { pos: [0, 0, 4] });
  b.addNode('inspect_panel_left_vent', { pos: [VENT_CX, VENT_CY, 4] });
  b.addNode('inspect_panel_left_screws', { pos: [-LEN / 2 - 4, 152, -7] });

  await b.writeGlb(outGlbPath);
}
