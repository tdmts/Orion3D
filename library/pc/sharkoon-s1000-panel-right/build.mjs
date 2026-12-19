/**
 * Procedurele glTF 2.0 (.glb) generator voor het afneembare metalen RECHTER zijpaneel
 * van de Sharkoon S1000 (achterzijde moederbordplaat / SSD- & kabelzijde, -Z).
 */

import { GltfPartBuilder } from '../../_primitives/gltf-builder.mjs';
import { getCommonMaterials } from '../../_primitives/pc-connectors.mjs';
import { addScrew } from '../../_primitives/mechanical-parts.mjs';

const LEN = 423; // X: -211.5 .. +211.5
const H = 382;   // Y: -191 .. +191
const T = 1.6;   // Z: -0.8 .. +0.8

export async function build(outGlbPath) {
  const b = new GltfPartBuilder('sharkoon-s1000-panel-right');
  const mats = getCommonMaterials(b);

  const steelBlack = b.material('mat_panel_r_steel_black', {
    color: [0.095, 0.10, 0.115, 1],
    metallic: 0.56,
    roughness: 0.45
  });
  const innerBlack = b.material('mat_panel_r_steel_inner', {
    color: [0.075, 0.08, 0.092, 1],
    metallic: 0.48,
    roughness: 0.52
  });

  b.addNode('anchor_sidepanel_right', { pos: [0, 0, 0] });

  const bodyGroup = b.addNode('grp_panel_right_body');
  // Volledig gesloten matzwarte stalen zijplaat
  b.addBox({
    name: 'panel_right_plate',
    size: [LEN, H, T],
    pos: [0, 0, 0],
    mat: steelBlack,
    parent: bodyGroup
  });

  // Omgezette stalen schuifranden bovenaan, onderaan en vooraan (wijzen naar binnen, +Z)
  b.addBox({ size: [LEN, 2.2, 8.5], pos: [0, H / 2 - 1.1, 4.2], mat: innerBlack, parent: bodyGroup });
  b.addBox({ size: [LEN, 2.2, 8.5], pos: [0, -(H / 2 - 1.1), 4.2], mat: innerBlack, parent: bodyGroup });
  b.addBox({ size: [2.2, H - 10, 7.5], pos: [LEN / 2 - 1.1, 0, 3.7], mat: innerBlack, parent: bodyGroup });

  // Achterste omgezette bevestigingsflens (-X) + verzonken handgreep aan buitenzijde (-Z)
  b.addBox({ size: [2.0, H - 6, 13], pos: [-LEN / 2 + 1.0, 0, 6.5], mat: steelBlack, parent: bodyGroup });
  b.addBox({ size: [12, 92, 5.2], pos: [-LEN / 2 + 18, 0, -2.2], mat: innerBlack, parent: bodyGroup });

  // 2 zwarte gekartelde duimschroeven aan de achterzijde (-X)
  const screwsGroup = b.addNode('grp_panel_right_thumbscrews');
  for (const sy of [-152, 152]) {
    addScrew(b, mats, {
      name: `panel_right_thumbscrew_${sy > 0 ? 'top' : 'bot'}`,
      headRadiusMm: 4.6,
      headHeightMm: 6.2,
      style: 'thumbscrew',
      pos: [-LEN / 2, sy, 7.0],
      rotDeg: [0, 0, 90],
      mat: steelBlack,
      parent: screwsGroup
    });
  }

  // Inspectiepunten
  b.addNode('inspect_panel_right_main', { pos: [0, 0, -4] });
  b.addNode('inspect_panel_right_screws', { pos: [-LEN / 2 - 4, 152, 7] });

  await b.writeGlb(outGlbPath);
}
