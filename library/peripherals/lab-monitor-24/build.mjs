/**
 * Procedurele glTF 2.0 (.glb) generator voor een herbruikbaar 24" Full HD laboscherm.
 *
 * Afmetingen (B x H x D): 542 mm (X) x 412 mm (Y) x 185 mm (Z)
 * Oriëntatie:
 * - Voorkant scherm kijkt naar +Z (`monitor_screen_surface` met schone 16:9 UV-mapping voor dynamische schermbeelden).
 * - Voet rust op y = 0 mm (`anchor_desk_mount` op [0, 0, 0]).
 * - Achterzijde (-Z) heeft een verzonken aansluitnis met holle HDMI-ingang (`port_hdmi_in`).
 */

import { GltfPartBuilder, svgToPng } from '../../_primitives/gltf-builder.mjs';
import { getCommonMaterials } from '../../_primitives/pc-connectors.mjs';
import { addHdmiPort } from '../../_primitives/rear-io-connectors.mjs';

const PANEL_W = 542;
const PANEL_H = 318;
const PANEL_D = 16;
const SCREEN_W = 524;
const SCREEN_H = 295; // 16:9 (1920x1080)
const PANEL_CENTER_Y = 250; // onderste rand op ~91 mm boven bureau

function createDefaultStandbySvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="576" viewBox="0 0 1024 576">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#0b0e14"/>
        <stop offset="100%" stop-color="#111620"/>
      </linearGradient>
    </defs>
    <rect width="1024" height="576" fill="url(#bg)"/>
    <text x="512" y="294" text-anchor="middle" font-family="Consolas, Arial" font-size="22" fill="#2c3545" letter-spacing="3">NO SIGNAL — STANDBY</text>
  </svg>`;
}

export async function build(outGlbPath) {
  const b = new GltfPartBuilder('lab-monitor-24');
  const mats = getCommonMaterials(b);

  const bezelBlack = b.material('mat_monitor_bezel', {
    color: [0.095, 0.102, 0.118, 1],
    metallic: 0.14,
    roughness: 0.44
  });
  const rearShellMat = b.material('mat_monitor_rear', {
    color: [0.12, 0.13, 0.15, 1],
    metallic: 0.12,
    roughness: 0.56
  });
  const standMetal = b.material('mat_monitor_stand', {
    color: [0.18, 0.20, 0.23, 1],
    metallic: 0.62,
    roughness: 0.36
  });
  const screenMat = b.material('mat_monitor_screen', {
    color: [1, 1, 1, 1],
    metallic: 0.04,
    roughness: 0.26,
    pngBuffer: svgToPng(createDefaultStandbySvg(), 1024)
  });
  const ledOffMat = b.material('mat_monitor_led', {
    color: [0.12, 0.65, 0.35, 1],
    metallic: 0.05,
    roughness: 0.3
  });

  b.addNode('anchor_desk_mount', { pos: [0, 0, 0] });

  // --- 1. Stabiele metalen monitorvoet & staander ---
  const standGroup = b.addNode('grp_monitor_stand');
  // Platte metalen voetplaat (232 x 9 x 182 mm)
  b.addBox({
    name: 'monitor_base_plate',
    size: [232, 9, 182],
    pos: [0, 4.5, -14],
    mat: standMetal,
    parent: standGroup
  });
  // Rubber antislipvoetjes onderaan
  for (const sx of [-102, 102]) {
    for (const sz of [-92, 64]) {
      b.addCylinder({
        radiusTop: 7,
        radiusBottom: 7,
        height: 1.5,
        segments: 12,
        pos: [sx, 0.75, sz],
        mat: mats.blackPlastic,
        parent: standGroup
      });
    }
  }
  // Verticale licht hellende draagkolom
  b.addBox({
    name: 'monitor_neck',
    size: [54, 195, 22],
    pos: [0, 102, -48],
    rotDeg: [-6, 0, 0],
    mat: standMetal,
    parent: standGroup
  });
  // Scharnierkop achter het scherm (VESA 100x100 bevestiging)
  b.addBox({
    name: 'monitor_vesa_mount',
    size: [108, 108, 18],
    pos: [0, PANEL_CENTER_Y - 12, -26],
    mat: bezelBlack,
    parent: standGroup
  });

  // --- 2. Schermbehuizing (dunne randen + kin onderaan + taps achterhuis) ---
  const housingGroup = b.addNode('grp_monitor_housing', { pos: [0, PANEL_CENTER_Y, 0] });
  // Hoofdframe rond het paneel
  b.addBox({
    name: 'monitor_bezel_body',
    size: [PANEL_W, PANEL_H, PANEL_D],
    pos: [0, 0, -PANEL_D / 2],
    mat: bezelBlack,
    parent: housingGroup
  });
  // Iets bredere onderrand (chin) met subtiele power-LED rechtsonder
  b.addBox({
    name: 'monitor_chin',
    size: [PANEL_W, 16, PANEL_D + 1.2],
    pos: [0, -(PANEL_H / 2 - 8), -PANEL_D / 2 + 0.4],
    mat: bezelBlack,
    parent: housingGroup
  });
  b.addBox({
    name: 'monitor_power_led',
    size: [6, 2.2, 1.4],
    pos: [PANEL_W / 2 - 28, -(PANEL_H / 2 - 7.5), 1.0],
    mat: ledOffMat,
    parent: housingGroup
  });
  // Taps achterste elektronicahuis (396 x 208 x 20 mm)
  b.addBox({
    name: 'monitor_rear_pack',
    size: [396, 208, 20],
    pos: [0, -14, -PANEL_D - 9],
    mat: rearShellMat,
    parent: housingGroup
  });

  // --- 3. 16:9 Beeldschermoppervlak (aparte mesh voor dynamische POST/BIOS-textures!) ---
  // Voorkant ligt op z = +0.6 mm (kijkt naar +Z), iets boven het midden wegens de onderrand
  b.addBox({
    name: 'monitor_screen_surface',
    size: [SCREEN_W, SCREEN_H, 0.8],
    pos: [0, 4.5, 0.4],
    mat: bezelBlack,
    faceMats: { front: screenMat },
    parent: housingGroup
  });

  // --- 4. Achterste HDMI-ingang (holle HDMI-poort die naar -Z kijkt) ---
  const ioGroup = b.addNode('grp_monitor_io', { pos: [-78, PANEL_CENTER_Y - 78, -PANEL_D - 19] });
  // Achterste aansluitpaneeltje
  b.addBox({
    size: [72, 24, 3],
    pos: [0, 0, 1.0],
    mat: bezelBlack,
    parent: ioGroup
  });
  // addHdmiPort kijkt lokaal naar -X -> draai -90° rond Y zodat opening naar -Z kijkt!
  const hdmiHolder = b.addNode('monitor_hdmi_holder', { pos: [0, 0, -0.5], rotDeg: [0, -90, 0], parent: ioGroup });
  addHdmiPort(b, mats, { name: 'port_hdmi_in', x: 0, y: 0, z: 0, parent: hdmiHolder });

  // Inspectie-ankers
  b.addNode('inspect_monitor_screen', { pos: [0, PANEL_CENTER_Y + 4, 2] });
  b.addNode('inspect_monitor_rear', { pos: [-78, PANEL_CENTER_Y - 78, -PANEL_D - 22] });

  await b.writeGlb(outGlbPath);
}
