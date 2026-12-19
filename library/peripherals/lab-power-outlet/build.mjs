/**
 * Procedurele glTF 2.0 (.glb) generator voor een compacte Belgische 230 VAC labo-contactdoos (Type E met aardingspen).
 * Herbruikbaar als netspanningsbron op de werkbank voor PC's, switches en industriële testopstellingen.
 *
 * Afmetingen (B x H x D): 112 mm (X) x 42 mm (Y) x 64 mm (Z)
 */

import { GltfPartBuilder } from '../../_primitives/gltf-builder.mjs';
import { getCommonMaterials } from '../../_primitives/pc-connectors.mjs';

export async function build(outGlbPath) {
  const b = new GltfPartBuilder('lab-power-outlet');
  const mats = getCommonMaterials(b);

  const housingWhite = b.material('mat_outlet_housing', {
    color: [0.88, 0.90, 0.93, 1],
    metallic: 0.04,
    roughness: 0.44
  });
  const wellDark = b.material('mat_outlet_well', {
    color: [0.76, 0.79, 0.83, 1],
    metallic: 0.04,
    roughness: 0.55
  });
  const switchRed = b.material('mat_outlet_switch_red', {
    color: [0.85, 0.16, 0.16, 1],
    metallic: 0.06,
    roughness: 0.32
  });

  b.addNode('anchor_desk_mount', { pos: [0, 0, 0] });

  const grp = b.addNode('grp_power_outlet');
  // Behuizing (112 x 38 x 64 mm)
  b.addBox({
    name: 'outlet_body',
    size: [112, 38, 64],
    pos: [0, 19, 0],
    mat: housingWhite,
    parent: grp
  });
  // Rode schakelaar aan linkerzijde
  b.addBox({
    name: 'outlet_switch',
    size: [20, 6, 14],
    pos: [-36, 39, 0],
    mat: switchRed,
    parent: grp
  });
  // Belgische Type E ronde stopcontact-uitsparing (midden-rechts)
  b.addCylinder({
    radiusTop: 20,
    radiusBottom: 20,
    height: 4,
    segments: 24,
    pos: [16, 38.2, 0],
    mat: wellDark,
    parent: grp
  });
  // Twee contactgaten (L / N) + uitstekende aardingspen (Type E België)
  b.addCylinder({ radiusTop: 2.3, radiusBottom: 2.3, height: 3, segments: 12, pos: [6.5, 39.2, 0], mat: mats.icBlack, parent: grp });
  b.addCylinder({ radiusTop: 2.3, radiusBottom: 2.3, height: 3, segments: 12, pos: [25.5, 39.2, 0], mat: mats.icBlack, parent: grp });
  b.addCylinder({ radiusTop: 2.2, radiusBottom: 2.2, height: 14, segments: 12, pos: [16, 44.5, -10], mat: mats.steel, parent: grp });

  // Kabeluitgang / stekkerpunt bovenop de Type E contactdoos
  b.addNode('port_ac_outlet', { pos: [16, 42, 0], parent: grp });
  b.addNode('inspect_power_outlet', { pos: [0, 38, 0] });

  await b.writeGlb(outGlbPath);
}
