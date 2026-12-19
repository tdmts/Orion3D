/**
 * Herbruikbare mechanische & elektromechanische bouwblokken (in millimeters):
 * schroefgaten met draadaccent (M3 / #6-32), schroeven, duimschroeven en afstandsbusjes.
 * Gedeeld tussen SSD's, voedingen, behuizingen, netwerkswitches en schakelkasten.
 */

/**
 * Verzonken metalen schroefgat (bv. M3 op 2,5" SSD of #6-32 op ATX-voeding/behuizing).
 * Standaard georiënteerd op een oppervlak met uitwaartse normaal langs +Y;
 * gebruik `rotDeg` om op andere vlakken te plaatsen (bv. `[180,0,0]` voor ondervlak -Y,
 * `[0,0,90]` voor linkerzijwand -X, `[0,0,-90]` voor rechterzijwand +X, `[90,0,0]` voor +Z).
 */
export function addThreadedHole(
  b,
  mats,
  {
    name,
    outerRadiusMm = 2.3,
    holeRadiusMm = 1.45,
    depthMm = 1.2,
    pos = [0, 0, 0],
    rotDeg = [0, 0, 0],
    ringMat = null,
    parent = b.root
  }
) {
  const group = b.addNode(name || 'threaded_hole', { pos, rotDeg, parent });
  const darkHoleMat = b.material('mat_screw_hole_cavity', {
    color: [0.05, 0.055, 0.065, 1],
    metallic: 0.25,
    roughness: 0.8
  });
  const threadMat = b.material('mat_screw_thread_brass', {
    color: [0.64, 0.66, 0.70, 1],
    metallic: 0.85,
    roughness: 0.35
  });

  // Afgeschuinde buitenkraag / metalen bus op het oppervlak
  b.addCylinder({
    radiusTop: outerRadiusMm,
    radiusBottom: outerRadiusMm + 0.15,
    height: 0.22,
    segments: 16,
    pos: [0, 0.06, 0],
    mat: ringMat || mats.steel,
    parent: group
  });
  // Zichtbare metalen schroefdraadring net binnen de rand
  b.addCylinder({
    radiusTop: holeRadiusMm + 0.28,
    radiusBottom: holeRadiusMm + 0.28,
    height: 0.26,
    segments: 16,
    pos: [0, 0.09, 0],
    mat: threadMat,
    parent: group
  });
  // Donkere holte in het midden
  b.addCylinder({
    radiusTop: holeRadiusMm,
    radiusBottom: holeRadiusMm,
    height: Math.max(0.32, depthMm * 0.25),
    segments: 14,
    pos: [0, 0.12, 0],
    mat: darkHoleMat,
    parent: group
  });

  return group;
}

/**
 * Herbruikbare kruiskopschroef (Phillips M3 / #6-32) of gekartelde duimschroef (thumbscrew).
 * Kop steekt uit richting +Y vanaf het montagevlak op y = 0.
 */
export function addScrew(
  b,
  mats,
  {
    name,
    headRadiusMm = 3.1,
    headHeightMm = 2.0,
    style = 'phillips', // 'phillips' | 'hex-flange' | 'thumbscrew'
    pos = [0, 0, 0],
    rotDeg = [0, 0, 0],
    mat = null,
    parent = b.root
  }
) {
  const group = b.addNode(name || 'screw', { pos, rotDeg, parent });
  const bodyMat = mat || mats.blackAnodized;
  const slotMat = b.material('mat_screw_slot_dark', {
    color: [0.04, 0.045, 0.055, 1],
    metallic: 0.35,
    roughness: 0.75
  });

  if (style === 'thumbscrew') {
    // Brede flens + gekartelde cilinderkop + kruiskopsleuf bovenop
    b.addCylinder({
      radiusTop: headRadiusMm * 1.15,
      radiusBottom: headRadiusMm * 1.15,
      height: 1.4,
      segments: 20,
      pos: [0, 0.7, 0],
      mat: bodyMat,
      parent: group
    });
    b.addCylinder({
      radiusTop: headRadiusMm,
      radiusBottom: headRadiusMm,
      height: headHeightMm,
      segments: 20,
      pos: [0, 1.4 + headHeightMm / 2, 0],
      mat: bodyMat,
      parent: group
    });
    // Kartelribben rondom de duimschroef
    const ribs = 16;
    for (let i = 0; i < ribs; i++) {
      const a = (i / ribs) * Math.PI * 2;
      b.addBox({
        size: [0.65, headHeightMm - 0.6, 0.9],
        pos: [Math.cos(a) * headRadiusMm, 1.4 + headHeightMm / 2, Math.sin(a) * headRadiusMm],
        rotDeg: [0, -(i / ribs) * 360, 0],
        mat: mats.darkGreyPlastic,
        parent: group
      });
    }
    const topY = 1.4 + headHeightMm;
    b.addBox({ size: [headRadiusMm * 1.15, 0.35, 0.9], pos: [0, topY, 0], mat: slotMat, parent: group });
    b.addBox({ size: [0.9, 0.35, headRadiusMm * 1.15], pos: [0, topY, 0], mat: slotMat, parent: group });
    return group;
  }

  if (style === 'hex-flange') {
    // Typische #6-32 ATX voeding/behuizing zeskant-flensschroef met kruiskop
    b.addCylinder({
      radiusTop: headRadiusMm * 1.12,
      radiusBottom: headRadiusMm * 1.12,
      height: 0.75,
      segments: 18,
      pos: [0, 0.375, 0],
      mat: bodyMat,
      parent: group
    });
    b.addCylinder({
      radiusTop: headRadiusMm * 0.88,
      radiusBottom: headRadiusMm * 0.88,
      height: headHeightMm,
      segments: 6,
      pos: [0, 0.75 + headHeightMm / 2, 0],
      mat: bodyMat,
      parent: group
    });
    const topY = 0.75 + headHeightMm;
    b.addBox({ size: [headRadiusMm * 1.05, 0.3, 0.8], pos: [0, topY, 0], mat: slotMat, parent: group });
    b.addBox({ size: [0.8, 0.3, headRadiusMm * 1.05], pos: [0, topY, 0], mat: slotMat, parent: group });
    return group;
  }

  // Standaard bolkop kruiskopschroef (Phillips)
  b.addCylinder({
    radiusTop: headRadiusMm * 0.92,
    radiusBottom: headRadiusMm,
    height: headHeightMm,
    segments: 18,
    pos: [0, headHeightMm / 2, 0],
    mat: bodyMat,
    parent: group
  });
  b.addBox({ size: [headRadiusMm * 1.2, 0.3, 0.75], pos: [0, headHeightMm, 0], mat: slotMat, parent: group });
  b.addBox({ size: [0.75, 0.3, headRadiusMm * 1.2], pos: [0, headHeightMm, 0], mat: slotMat, parent: group });
  return group;
}

/**
 * Herbruikbaar messing/zwart moederbord-afstandsbusje (M3 standoff, standaard 6.5 mm hoog).
 */
export function addStandoff(
  b,
  mats,
  { name, heightMm = 6.5, radiusMm = 2.6, pos = [0, 0, 0], rotDeg = [0, 0, 0], mat = null, parent = b.root }
) {
  const group = b.addNode(name || 'standoff', { pos, rotDeg, parent });
  const brassMat =
    mat ||
    b.material('mat_standoff_brass', {
      color: [0.78, 0.62, 0.24, 1],
      metallic: 0.88,
      roughness: 0.32
    });
  b.addCylinder({
    radiusTop: radiusMm,
    radiusBottom: radiusMm,
    height: heightMm,
    segments: 6,
    pos: [0, heightMm / 2, 0],
    mat: brassMat,
    parent: group
  });
  addThreadedHole(b, mats, {
    name: `${name || 'standoff'}_hole`,
    outerRadiusMm: radiusMm * 0.82,
    holeRadiusMm: 1.35,
    depthMm: 1.2,
    pos: [0, heightMm, 0],
    ringMat: brassMat,
    parent: group
  });
  return group;
}
