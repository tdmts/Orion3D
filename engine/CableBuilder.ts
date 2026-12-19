import * as THREE from 'three';

/**
 * Herbruikbare 3D-generator voor kabelprofielen (rond & plat lint) en realistische
 * stekkerbehuizingen (SATA III 7-pin met metalen borgclip, 4-pin PWM, ATX 24-pin,
 * ATX_12V 8-pin, SATA-power 15-pin, USB 3.0 19-pin, Front-panel).
 *
 * Lokale stekkerconventie:
 * - Oorsprong [0, 0, 0] = kopse aansluitvlak (schuift op de port_* node).
 * - Stekkerlichaam loopt langs +Z (van z = 0 tot z = +length), kabel vertrekt bij +Z.
 * - Breedte langs X, bovenkant (met borgclip / latch) langs +Y.
 */

export interface ConnectorVisualSpec {
  group: THREE.Group;
  cableExitLocalZ: number;
  splitPartGroup?: THREE.Group;
  setSplitJoined?: (joined: boolean) => void;
}

function tagCableId(obj: THREE.Object3D, cableId: string): void {
  obj.traverse((child) => {
    child.userData.cableId = cableId;
  });
}

/**
 * Bouw een vloeiende platte lintkabel (afgeronde rechthoek / pil-doorsnede) langs een 3D-curve.
 * Gebruikt parallel-transport (Bishop frames) met optionele start- en eind-breedteassen
 * (`startWidthAxis`, `endWidthAxis`), zodat de platte kabel aan beide connectoren altijd
 * exact vlak en parallel (0° afwijking) uit de trekontlasting komt.
 */
export function createFlatRibbonGeometry(
  curve: THREE.CatmullRomCurve3,
  tubularSegments: number,
  widthM: number,
  thicknessM: number,
  startWidthAxis?: THREE.Vector3,
  endWidthAxis?: THREE.Vector3,
  preferredUp = new THREE.Vector3(0, 1, 0)
): THREE.BufferGeometry {
  const hw = widthM / 2;
  const ht = thicknessM / 2;
  const r = Math.min(ht * 0.92, hw * 0.45);

  // 2D pil-doorsnede (u langs breedte, v langs dikte) in tegenwijzerzin
  const crossSection: Array<[number, number]> = [];
  const arcSteps = 4;
  for (let i = 0; i <= arcSteps; i++) {
    const a = -Math.PI / 2 + (Math.PI * i) / arcSteps;
    crossSection.push([hw - r + Math.cos(a) * r, Math.sin(a) * r]);
  }
  for (let i = 0; i <= arcSteps; i++) {
    const a = Math.PI / 2 + (Math.PI * i) / arcSteps;
    crossSection.push([-(hw - r) + Math.cos(a) * r, Math.sin(a) * r]);
  }

  const ringLen = crossSection.length;
  const ringPts = ringLen + 1;

  // Stap 1: Bereken parallel-transport frames langs de curve
  const tangents: THREE.Vector3[] = [];
  const widthAxes: THREE.Vector3[] = [];
  const points: THREE.Vector3[] = [];

  const upHint = preferredUp.clone().normalize();
  const t0 = curve.getTangentAt(0).normalize();
  let widthAxis: THREE.Vector3;

  if (startWidthAxis) {
    widthAxis = startWidthAxis.clone().addScaledVector(t0, -startWidthAxis.dot(t0));
    if (widthAxis.lengthSq() < 1e-4) {
      widthAxis = new THREE.Vector3().crossVectors(upHint, t0);
    }
  } else {
    widthAxis = new THREE.Vector3().crossVectors(upHint, t0);
    if (widthAxis.lengthSq() < 1e-4) {
      widthAxis = new THREE.Vector3().crossVectors(new THREE.Vector3(1, 0, 0), t0);
    }
  }
  widthAxis.normalize();

  const quat = new THREE.Quaternion();
  const prevT = t0.clone();

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    const p = curve.getPointAt(t);
    const currT = curve.getTangentAt(t).normalize();

    if (i > 0) {
      const dot = Math.max(-1, Math.min(1, prevT.dot(currT)));
      if (dot < 0.99999) {
        const axis = new THREE.Vector3().crossVectors(prevT, currT);
        if (axis.lengthSq() > 1e-10) {
          axis.normalize();
          quat.setFromAxisAngle(axis, Math.acos(dot));
          widthAxis.applyQuaternion(quat).normalize();
        }
      }
      widthAxis.addScaledVector(currT, -widthAxis.dot(currT)).normalize();
      prevT.copy(currT);
    }

    points.push(p);
    tangents.push(currT);
    widthAxes.push(widthAxis.clone());
  }

  // Stap 2: Verdeel eventueel eind-hoekverschil vloeiend over de kabellengte (max ±90° wegens lintsymmetrie)
  if (endWidthAxis) {
    const tEnd = tangents[tubularSegments];
    const wEnd = widthAxes[tubularSegments];
    const targetEnd = endWidthAxis.clone().addScaledVector(tEnd, -endWidthAxis.dot(tEnd));
    if (targetEnd.lengthSq() > 1e-4) {
      targetEnd.normalize();
      if (wEnd.dot(targetEnd) < 0) {
        targetEnd.negate();
      }
      const cross = new THREE.Vector3().crossVectors(wEnd, targetEnd);
      const sinA = cross.dot(tEnd);
      const cosA = Math.max(-1, Math.min(1, wEnd.dot(targetEnd)));
      const totalTwist = Math.atan2(sinA, cosA);

      if (Math.abs(totalTwist) > 1e-4) {
        for (let i = 1; i <= tubularSegments; i++) {
          const u = i / tubularSegments;
          // Smoothstep zodat de torsie in het midden zit en bij beide stekkers 0° helling heeft
          const s = u * u * (3 - 2 * u);
          quat.setFromAxisAngle(tangents[i], totalTwist * s);
          widthAxes[i].applyQuaternion(quat).normalize();
        }
      }
    }
  }

  // Stap 3: Bouw de mesh-vertices
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const thickAxis = new THREE.Vector3();
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    const p = points[i];
    const wA = widthAxes[i];
    thickAxis.crossVectors(tangents[i], wA).normalize();

    for (let j = 0; j < ringPts; j++) {
      const idx = j % ringLen;
      const [cu, cv] = crossSection[idx];
      v.copy(p).addScaledVector(wA, cu).addScaledVector(thickAxis, cv);
      positions.push(v.x, v.y, v.z);

      const prevC = crossSection[(idx - 1 + ringLen) % ringLen];
      const nextC = crossSection[(idx + 1) % ringLen];
      const du = nextC[0] - prevC[0];
      const dv = nextC[1] - prevC[1];
      n.set(0, 0, 0).addScaledVector(wA, dv).addScaledVector(thickAxis, -du).normalize();
      normals.push(n.x, n.y, n.z);

      uvs.push(t, j / ringLen);
    }
  }

  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < ringLen; j++) {
      const a = i * ringPts + j;
      const b = (i + 1) * ringPts + j;
      const c = (i + 1) * ringPts + j + 1;
      const d = i * ringPts + j + 1;
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Maak een herbruikbare 3D-connectorstekker afgestemd op de interface.
 */
export function createConnectorVisual(interfaceName: string, cableId: string): ConnectorVisualSpec {
  const group = new THREE.Group();
  const blackPlastic = new THREE.MeshStandardMaterial({
    color: 0x16181e,
    roughness: 0.44,
    metalness: 0.1
  });
  const darkGrip = new THREE.MeshStandardMaterial({
    color: 0x22262e,
    roughness: 0.55,
    metalness: 0.08
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xc2c8d2,
    roughness: 0.28,
    metalness: 0.88
  });
  const darkCavity = new THREE.MeshStandardMaterial({
    color: 0x060709,
    roughness: 0.85,
    metalness: 0.05
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xd9b236,
    roughness: 0.25,
    metalness: 0.9
  });

  const addBox = (
    wMm: number,
    hMm: number,
    dMm: number,
    xMm: number,
    yMm: number,
    zMm: number,
    mat: THREE.Material,
    parent: THREE.Object3D = group
  ) => {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(wMm * 0.001, hMm * 0.001, dMm * 0.001),
      mat
    );
    mesh.position.set(xMm * 0.001, yMm * 0.001, zMm * 0.001);
    parent.add(mesh);
    return mesh;
  };

  /**
   * Haarscherpe spierwitte pijl (steel + pijlpunt: ──▶ of ◀──) op een gesplitste connector.
   * `tipXMm` = exacte X-positie van de pijlpunt; `dirX = +1` wijst naar rechts (──▶), `-1` naar links (◀──).
   */
  const addArrowMarker = (
    tipXMm: number,
    yMm: number,
    zMm: number,
    dirX: 1 | -1,
    plane: 'topY' | 'bottomY' | 'backZ',
    parent: THREE.Object3D,
    totalLenMm = 6.6
  ) => {
    const arrowMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffffff,
      emissiveIntensity: 0.45,
      roughness: 0.3,
      metalness: 0.0,
      side: THREE.DoubleSide
    });
    const headLen = totalLenMm * 0.44 * 0.001;
    const shaftLen = totalLenMm * 0.56 * 0.001;
    const headHalfH = 2.0 * 0.001;
    const shaftHalfH = 0.72 * 0.001;
    const d = dirX;

    // Pijlvorm met punt op (0, 0) en steel naar -d
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(-d * headLen, headHalfH);
    shape.lineTo(-d * headLen, shaftHalfH);
    shape.lineTo(-d * (headLen + shaftLen), shaftHalfH);
    shape.lineTo(-d * (headLen + shaftLen), -shaftHalfH);
    shape.lineTo(-d * headLen, -shaftHalfH);
    shape.lineTo(-d * headLen, -headHalfH);
    shape.closePath();

    const geo = new THREE.ShapeGeometry(shape);
    const mesh = new THREE.Mesh(geo, arrowMat);
    mesh.position.set(tipXMm * 0.001, yMm * 0.001, zMm * 0.001);
    if (plane === 'topY') {
      mesh.rotation.x = -Math.PI / 2;
    } else if (plane === 'bottomY') {
      mesh.rotation.x = Math.PI / 2;
    }
    parent.add(mesh);
    return mesh;
  };

  if (interfaceName === 'sata-data') {
    // Echte 7-pin SATA III stekker (14.4 mm breed x 6.0 mm hoog x 19.5 mm lang)
    // 1. Hol voorste insteekdeel (z = 0 .. 6.2 mm) met echte L-sleuf
    const w = 14.4;
    const h = 5.8;
    const frontLen = 6.4;
    // Bovenwand, onderwand, linkerwand, rechterwand
    addBox(w, 1.15, frontLen, 0, h / 2 - 0.575, frontLen / 2, blackPlastic);
    addBox(w, 1.15, frontLen, 0, -(h / 2 - 0.575), frontLen / 2, blackPlastic);
    addBox(1.4, h, frontLen, -(w / 2 - 0.7), 0, frontLen / 2, blackPlastic);
    addBox(1.4, h, frontLen, w / 2 - 0.7, 0, frontLen / 2, blackPlastic);
    // Donkere binnenholte + subtiele 7 gouden contactpuntjes diep in de gleuf
    addBox(w - 2.8, h - 2.3, 1.4, 0, 0, frontLen - 0.8, darkCavity);
    // Asymmetrisch L-keying nokje aan de linkerbinnenkant zodat de L-vorm zichtbaar is
    addBox(1.5, 1.9, frontLen - 0.4, -(w / 2 - 2.1), -0.9, frontLen / 2 + 0.1, darkGrip);
    for (let i = 0; i < 7; i++) {
      addBox(0.65, 0.35, 2.8, -3.9 + i * 1.27, 0.55, frontLen - 2.0, goldMat);
    }

    // 2. Hoofdhuis / greepgedeelte met zijribbels (z = 6.2 .. 15.2 mm)
    addBox(14.8, 6.4, 9.0, 0, 0, 10.7, blackPlastic);
    for (const rz of [8.2, 10.2, 12.2, 14.0]) {
      addBox(15.2, 5.4, 0.75, 0, 0, rz, darkGrip);
    }

    // 3. Karakteristieke zilvermetalen SATA III vergrendelingsclip (locking latch) bovenop (+Y)
    addBox(5.2, 0.65, 9.4, 0, 3.35, 6.8, steelMat);
    // Druklipje met geribbeld uiteinde aan de achterzijde van de metalen clip
    const tab = addBox(5.4, 1.35, 3.6, 0, 3.85, 12.2, steelMat);
    tab.rotation.x = 0.24;
    // Klein metalen vergrendelhaakje vooraan
    addBox(3.4, 0.8, 1.1, 0, 3.05, 2.2, steelMat);

    // 4. Platte taps toelopende trekontlasting (strain relief) voor de platte lintkabel (z = 15.2 .. 20.5 mm)
    addBox(11.8, 4.8, 2.6, 0, 0, 16.5, blackPlastic);
    addBox(9.6, 3.4, 2.8, 0, 0, 19.1, darkGrip);

    tagCableId(group, cableId);
    return { group, cableExitLocalZ: 0.020 };
  }

  if (interfaceName === 'sata-power') {
    // 15-pin SATA voedingsstekker (24.4 mm breed x 6.0 mm hoog x 16.5 mm lang) met holle L-sleuf
    const w = 24.4;
    const h = 6.0;
    const frontLen = 6.2;
    addBox(w, 1.15, frontLen, 0, h / 2 - 0.575, frontLen / 2, blackPlastic);
    addBox(w, 1.15, frontLen, 0, -(h / 2 - 0.575), frontLen / 2, blackPlastic);
    addBox(1.4, h, frontLen, -(w / 2 - 0.7), 0, frontLen / 2, blackPlastic);
    addBox(1.4, h, frontLen, w / 2 - 0.7, 0, frontLen / 2, blackPlastic);
    addBox(w - 2.8, h - 2.3, 1.4, 0, 0, frontLen - 0.7, darkCavity);
    // L-keying nokje aan linkerbinnenzijde + 15 subtiele goudcontactjes
    addBox(1.5, 1.9, frontLen - 0.4, -(w / 2 - 2.1), -0.9, frontLen / 2 + 0.1, darkGrip);
    for (let i = 0; i < 15; i++) {
      addBox(0.62, 0.32, 2.6, -8.9 + i * 1.27, 0.55, frontLen - 2.0, goldMat);
    }
    // Hoofdhuis + geribbelde zijkanten + brede platte trekontlasting
    addBox(24.8, 6.4, 7.6, 0, 0, 10.0, blackPlastic);
    for (const rz of [8.2, 10.2, 12.2]) {
      addBox(25.2, 5.2, 0.7, 0, 0, rz, darkGrip);
    }
    addBox(16.5, 4.2, 2.8, 0, 0, 15.1, darkGrip);
    tagCableId(group, cableId);
    return { group, cableExitLocalZ: 0.0162 };
  }

  if (interfaceName === 'atx-24pin') {
    // 20+4-pin ATX hoofdvoedingsstekker:
    // - 20-pin (2x10) hoofdconnector langs X: x = -25.4 .. +16.6 mm (midden -4.4 mm)
    // - Losse 4-pin (2x2) uitbreidingsconnector die de student fysiek in de 20-pin klikt tot pijltjes ▶◀ tegenover elkaar staan!
    const main20 = new THREE.Group();
    main20.name = 'atx_20pin_main';
    group.add(main20);

    // 20-pin hoofdbehuizing (42.0 x 10.2 x 12.8 mm)
    addBox(42.0, 10.2, 12.8, -4.4, 0, 6.4, blackPlastic, main20);
    // 2x10 zichtbare contactcellen aan het kopse insteekvlak (z = 0.05 mm)
    for (let c = 0; c < 10; c++) {
      const cx = -23.3 + c * 4.2;
      for (const cy of [-2.1, 2.1]) {
        addBox(2.8, 2.8, 0.6, cx, cy, 0.25, darkCavity, main20);
        addBox(1.1, 1.1, 0.8, cx, cy, 0.55, steelMat, main20);
      }
    }
    // Vergrendelklem (locking latch) gecentreerd op het 20-pin deel (x = -4.4 mm, aan -Y kant -> +X op moederbord)
    addBox(9.6, 2.2, 11.4, -4.4, -6.1, 6.4, darkGrip, main20);
    addBox(10.0, 3.0, 2.8, -4.4, -6.8, 10.8, blackPlastic, main20);
    // Schuifgroef/geleiderib op de rechter (+X) koppelzijde van de 20-pin
    addBox(0.9, 6.6, 11.0, 16.8, 0, 6.4, darkGrip, main20);
    // Duidelijke witte uitlijnpijlen (──▶) op alle drie zichtbare zijden (boven +Y, klemzijde -Y, achterkant +Z)
    addArrowMarker(16.1, 5.26, 6.4, 1, 'topY', main20, 6.8);
    addArrowMarker(16.1, -5.26, 6.4, 1, 'bottomY', main20, 6.8);
    addArrowMarker(16.1, 0, 12.96, 1, 'backZ', main20, 6.8);
    // 20-draads trekontlasting achterop de 20-pin
    addBox(28.0, 6.4, 3.2, -4.4, 0, 14.0, darkGrip, main20);

    // Apart los/aan te klikken 4-pin (2x2) blokje
    const aux4 = new THREE.Group();
    aux4.name = 'atx_4pin_aux';
    group.add(aux4);

    // 4-pin behuizing (8.4 x 10.2 x 12.8 mm, gecentreerd op lokaal [0,0,6.4])
    addBox(8.4, 10.2, 12.8, 0, 0, 6.4, darkGrip, aux4);
    // 2x2 zichtbare contactcellen aan het kopse insteekvlak
    for (const cx of [-2.1, 2.1]) {
      for (const cy of [-2.1, 2.1]) {
        addBox(2.8, 2.8, 0.6, cx, cy, 0.25, darkCavity, aux4);
        addBox(1.1, 1.1, 0.8, cx, cy, 0.55, steelMat, aux4);
      }
    }
    // Kenmerkende kleine haaklipjes links (-X) op de 4-pin die in de 20-pin grijpen
    addBox(1.5, 3.2, 2.4, -4.6, 2.6, 3.6, blackPlastic, aux4);
    addBox(1.5, 3.2, 2.4, -4.6, -2.6, 9.4, blackPlastic, aux4);
    // Tegenoverliggende witte uitlijnpijlen (◀──) op alle drie zichtbare zijden — wijzen exact naar ──▶ op de 20-pin!
    addArrowMarker(-3.7, 5.26, 6.4, -1, 'topY', aux4, 6.2);
    addArrowMarker(-3.7, -5.26, 6.4, -1, 'bottomY', aux4, 6.2);
    addArrowMarker(-3.7, 0, 12.96, -1, 'backZ', aux4, 6.2);
    // Eigen 4-draads trekontlasting achterop het 4-pin blokje
    addBox(6.8, 5.4, 2.8, 0, 0, 13.8, blackPlastic, aux4);

    // Korte 4-draads zwarte aftakking die het 4-pin blokje altijd zichtbaar met de 20-pin hoofdbundel verbindt
    const tailMat = new THREE.MeshStandardMaterial({
      color: 0x16181e,
      roughness: 0.52,
      metalness: 0.08
    });
    const tailMesh = new THREE.Mesh(new THREE.BufferGeometry(), tailMat);
    group.add(tailMesh);

    const setSplitJoined = (joined: boolean) => {
      if (joined) {
        // Strak in elkaar geklikt: 0.4 mm fysieke naad, beide pijltjes ▶◀ exact tegenover elkaar!
        aux4.position.set(21.2 * 0.001, 0, 0);
        aux4.rotation.set(0, 0, 0);
      } else {
        // Duidelijk los en licht opzij/gedraaid naast de 20-pin (student moet ze eerst samenklikken!)
        aux4.position.set(31.0 * 0.001, 0.4 * 0.001, 4.5 * 0.001);
        aux4.rotation.set(0, -0.34, 0.08);
      }
      aux4.updateMatrix();
      const tailStart = new THREE.Vector3(0, 0, 0.015).applyMatrix4(aux4.matrix);
      const tailEnd = new THREE.Vector3(0.006, 0, 0.022);
      const tailMid = tailStart.clone().lerp(tailEnd, 0.5);
      tailMid.z += joined ? 0.008 : 0.014;
      const tailCurve = new THREE.CatmullRomCurve3([tailStart, tailMid, tailEnd]);
      tailMesh.geometry.dispose();
      tailMesh.geometry = createFlatRibbonGeometry(tailCurve, 14, 0.0056, 0.0024);
    };
    setSplitJoined(true);

    tagCableId(group, cableId);
    aux4.traverse((child) => {
      child.userData.splitCableId = cableId;
    });
    return {
      group,
      cableExitLocalZ: 0.0155,
      splitPartGroup: aux4,
      setSplitJoined
    };
  }

  if (interfaceName === 'atx-12v-8pin') {
    // 4+4-pin ATX_12V (EPS) CPU-voedingsstekker met zichtbare middenspleet en witte pijltjes
    addBox(8.4, 10.0, 12.2, -4.5, 0, 6.1, blackPlastic);
    addBox(8.4, 10.0, 12.2, 4.5, 0, 6.1, darkGrip);
    addArrowMarker(-0.6, 5.16, 6.1, 1, 'topY', group, 5.6);
    addArrowMarker(0.6, 5.16, 6.1, -1, 'topY', group, 5.6);
    addArrowMarker(-0.6, -5.16, 6.1, 1, 'bottomY', group, 5.6);
    addArrowMarker(0.6, -5.16, 6.1, -1, 'bottomY', group, 5.6);
    // Vergrendelklem aan +Y (wijst naar -Z buitenrand van het moederbord)
    addBox(6.8, 2.1, 10.8, 0, 5.9, 6.2, darkGrip);
    addBox(7.2, 2.8, 2.6, 0, 6.5, 10.5, blackPlastic);
    addBox(14.0, 5.8, 2.8, 0, 0, 13.2, darkGrip);
    tagCableId(group, cableId);
    return { group, cableExitLocalZ: 0.0144 };
  }

  if (interfaceName === 'usb3-19pin') {
    // 19-pin USB 3.2 Gen 1 (F_U32) interne stekker (20.6 x 6.4 x 13.5 mm) met keying-nok en brede trekontlasting
    addBox(20.6, 6.4, 13.0, 0, 0, 6.5, blackPlastic);
    // Karakteristieke centrale keying-nok bovenop (+Y) die in de gleuf van de shrouded F_U32 header schuift
    addBox(4.2, 1.3, 8.8, 0, 3.65, 4.8, darkGrip);
    // Zichtbare 2x10 contactgaatjes vooraan (met pin 20 afgesloten als keying!)
    for (let c = 0; c < 10; c++) {
      for (let r = 0; r < 2; r++) {
        if (c === 9 && r === 1) continue;
        addBox(1.1, 1.1, 0.5, (c - 4.5) * 2.0, (r - 0.5) * 2.0, 0.25, darkCavity);
      }
    }
    // Geribbelde greep + dikke USB 3.0 trekontlasting (twee samengegoten aders)
    addBox(21.0, 5.2, 1.0, 0, 0, 9.5, darkGrip);
    addBox(21.0, 5.2, 1.0, 0, 0, 11.4, darkGrip);
    addBox(14.0, 6.2, 4.6, 0, 0, 15.2, darkGrip);
    tagCableId(group, cableId);
    return { group, cableExitLocalZ: 0.0172 };
  }

  if (interfaceName === 'hd-audio-front') {
    // 2x5-pin HD Audio (F_AUDIO) DuPont stekker met geblokkeerde pin 8
    addBox(12.8, 5.2, 11.8, 0, 0, 5.9, blackPlastic);
    for (let c = 0; c < 5; c++) {
      for (let r = 0; r < 2; r++) {
        if (c === 3 && r === 0) continue; // pin 8 geblokkeerd (HD Audio keying)
        addBox(1.3, 1.3, 0.5, (c - 2) * 2.54, (r - 0.5) * 2.54, 0.25, darkCavity);
      }
    }
    // Zilveren krimpvenstertjes op de zijkant + platte trekontlasting
    for (let c = 0; c < 5; c++) {
      addBox(1.1, 0.5, 2.2, (c - 2) * 2.54, 2.65, 7.2, steelMat);
    }
    addBox(10.8, 3.6, 2.6, 0, 0, 13.0, darkGrip);
    tagCableId(group, cableId);
    return { group, cableExitLocalZ: 0.0142 };
  }

  if (
    interfaceName === 'fpanel-pled' ||
    interfaceName === 'fpanel-pw' ||
    interfaceName === 'fpanel-hdd' ||
    interfaceName === 'fpanel-res'
  ) {
    // Individuele kleine 2-pin DuPont jumper-stekker (4.9 x 2.5 x 12.6 mm) met opdruk + kleuraccent
    const specByKind: Record<string, { text: string; accent: number; plusMinus: boolean }> = {
      'fpanel-pled': { text: 'PLED +-', accent: 0x2563eb, plusMinus: true },
      'fpanel-pw': { text: 'PWR SW', accent: 0x16a34a, plusMinus: false },
      'fpanel-hdd': { text: 'HDD +-', accent: 0xdc2626, plusMinus: true },
      'fpanel-res': { text: 'RST SW', accent: 0xd97706, plusMinus: false }
    };
    const spec = specByKind[interfaceName];
    const accentMat = new THREE.MeshStandardMaterial({ color: spec.accent, roughness: 0.45, metalness: 0.05 });

    // Klein zwart 2-pin DuPont-behuizinkje (2 × 2.54 mm breed, 2.4 mm dik, 12.4 mm lang)
    addBox(4.9, 2.35, 12.4, 0, 0, 6.2, blackPlastic);
    // 2 contactgaatjes vooraan
    addBox(1.15, 1.15, 0.5, -1.27, 0, 0.25, darkCavity);
    addBox(1.15, 1.15, 0.5, 1.27, 0, 0.25, darkCavity);
    // 2 zilveren krimpvensters
    addBox(1.0, 0.4, 2.1, -1.27, 1.22, 6.8, steelMat);
    addBox(1.0, 0.4, 2.1, 1.27, 1.22, 6.8, steelMat);
    // Gekleurde + witte adertjes achteraan (zodat studenten het draadpaar direct herkennen)
    addBox(1.9, 1.7, 2.4, -1.2, 0, 13.4, accentMat);
    addBox(1.9, 1.7, 2.4, 1.2, 0, 13.4, spec.plusMinus ? new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5 }) : darkGrip);

    // Leesbare witte opdruk op de boven- en onderzijde van het DuPont-stekkertje (CanvasTexture)
    if (typeof document !== 'undefined') {
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 96;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#151820';
        ctx.fillRect(0, 0, 256, 96);
        ctx.fillStyle = `#${spec.accent.toString(16).padStart(6, '0')}`;
        ctx.fillRect(0, 0, 256, 14);
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 42px Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(spec.text, 128, 56);
        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        const labelMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45 });
        const labelPlateTop = new THREE.Mesh(new THREE.PlaneGeometry(0.0112, 0.0044), labelMat);
        labelPlateTop.position.set(0, 0.00122, 0.0062);
        labelPlateTop.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
        group.add(labelPlateTop);
        const labelPlateSide = new THREE.Mesh(new THREE.PlaneGeometry(0.0112, 0.0044), labelMat);
        labelPlateSide.position.set(0, -0.00122, 0.0062);
        labelPlateSide.rotation.set(Math.PI / 2, 0, -Math.PI / 2);
        group.add(labelPlateSide);
      }
    }

    tagCableId(group, cableId);
    return { group, cableExitLocalZ: 0.0146 };
  }

  if (interfaceName === 'front-panel') {
    // F_PANEL front-panel stekkerbundel (POWER SW, RESET SW, POWER LED, HDD LED — 4 gebundelde DuPont blokjes)
    const ledBlueAccent = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.45, metalness: 0.05 });
    const ledRedAccent = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45, metalness: 0.05 });
    const pwrAccent = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45, metalness: 0.05 });
    // 4 afzonderlijke 2-pin zwarte DuPont behuizingen strak naast elkaar in 2x4 patroon (pin 9 = NC, pin 10 ontbreekt)
    addBox(4.8, 2.4, 12.2, -3.81, 1.3, 6.1, blackPlastic);  // POWER LED (+ / -)
    addBox(4.8, 2.4, 12.2, 1.27, 1.3, 6.1, darkGrip);       // POWER SW
    addBox(4.8, 2.4, 12.2, -3.81, -1.3, 6.1, darkGrip);     // HDD LED (+ / -)
    addBox(4.8, 2.4, 12.2, 1.27, -1.3, 6.1, blackPlastic);  // RESET SW
    // Subtiele kleuraccenten achterop de 4 DuPont-aderparen zodat studenten de 4 functies herkennen
    addBox(4.2, 1.6, 2.2, -3.81, 1.3, 13.2, ledBlueAccent);
    addBox(4.2, 1.6, 2.2, 1.27, 1.3, 13.2, pwrAccent);
    addBox(4.2, 1.6, 2.2, -3.81, -1.3, 13.2, ledRedAccent);
    addBox(4.2, 1.6, 2.2, 1.27, -1.3, 13.2, darkGrip);
    // Krimpcontacten zichtbaar
    for (let c = 0; c < 4; c++) {
      addBox(1.1, 0.45, 2.0, -5.08 + c * 2.54, 2.55, 7.6, steelMat);
    }
    tagCableId(group, cableId);
    return { group, cableExitLocalZ: 0.0144 };
  }

  if (interfaceName === 'iec-c14-ac') {
    // Realistische IEC 60320 C13 netspanningsstekker (afgeschuinde bovenhoeken, 3 contactopeningen, dikke ronde trekontlasting)
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xd4ad42,
      roughness: 0.3,
      metalness: 0.85
    });
    // Hoofdhuis met afgeschuinde bovenzijde (23.5 mm breed x 15.8 mm hoog x 36 mm lang)
    addBox(23.5, 11.4, 34.0, 0, -2.0, 17.0, blackPlastic);
    addBox(14.8, 5.2, 34.0, 0, 5.2, 17.0, blackPlastic);
    // Afgeschuinde zijkanten bovenaan (45°)
    const bevelL = addBox(6.4, 4.4, 33.8, -8.5, 4.2, 17.0, blackPlastic);
    bevelL.rotation.z = 0.78;
    const bevelR = addBox(6.4, 4.4, 33.8, 8.5, 4.2, 17.0, blackPlastic);
    bevelR.rotation.z = -0.78;
    // 3 holle koper/messing contactopeningen op het kopse vlak (PE middenboven, L/N onderaan)
    addBox(2.4, 4.6, 1.4, 0, 3.6, 0.4, darkCavity);
    addBox(1.4, 3.6, 1.0, 0, 3.6, 0.7, brassMat);
    addBox(2.4, 4.6, 1.4, -7.0, -2.6, 0.4, darkCavity);
    addBox(1.4, 3.6, 1.0, -7.0, -2.6, 0.7, brassMat);
    addBox(2.4, 4.6, 1.4, 7.0, -2.6, 0.4, darkCavity);
    addBox(1.4, 3.6, 1.0, 7.0, -2.6, 0.7, brassMat);
    // Antislip greepribbels langs de behuizing
    for (const rz of [14, 18, 22, 26, 30]) {
      addBox(24.3, 9.6, 1.1, 0, -1.6, rz, darkGrip);
    }
    // Taps toelopende geribbelde trekontlasting (z = 34 .. 54 mm)
    addBox(14.5, 11.2, 6.0, 0, 0, 36.8, darkGrip);
    const bootGeo = new THREE.CylinderGeometry(0.0044, 0.0062, 0.017, 14);
    const boot = new THREE.Mesh(bootGeo, darkGrip);
    boot.rotation.x = Math.PI / 2;
    boot.position.set(0, 0, 0.047);
    group.add(boot);
    tagCableId(group, cableId);
    return { group, cableExitLocalZ: 0.055 };
  }

  if (interfaceName === 'hdmi') {
    // Realistische HDMI Type-A stekker (metalen afgeschuinde mantel + zwarte gegoten behuizing + trekontlasting)
    // Metalen insteeklip (13.9 x 4.5 x 9.5 mm)
    addBox(13.9, 3.2, 9.5, 0, 0.65, 4.75, steelMat);
    addBox(10.8, 1.6, 9.5, 0, -1.45, 4.75, steelMat);
    addBox(11.6, 2.2, 1.2, 0, 0.3, 0.4, darkCavity);
    addBox(10.4, 0.6, 1.6, 0, 0.3, 1.1, goldMat);
    // Zwarte gegoten stekkerbehuizing (19.6 x 10.2 x 22 mm)
    addBox(19.6, 10.2, 21.0, 0, 0, 19.8, blackPlastic);
    for (const rz of [14, 18, 22, 26]) {
      addBox(20.2, 8.6, 1.0, 0, 0, rz, darkGrip);
    }
    // Ronde trekontlasting
    const bootGeo = new THREE.CylinderGeometry(0.0036, 0.005, 0.012, 12);
    const boot = new THREE.Mesh(bootGeo, darkGrip);
    boot.rotation.x = Math.PI / 2;
    boot.position.set(0, 0, 0.036);
    group.add(boot);
    tagCableId(group, cableId);
    return { group, cableExitLocalZ: 0.042 };
  }

  if (interfaceName === 'usb-a') {
    // Realistische USB Type-A stekker (metalen huls met twee venstertjes + gegoten handvat + trekontlasting)
    addBox(12.0, 4.5, 11.2, 0, 0, 5.6, steelMat);
    addBox(10.6, 3.2, 1.2, 0, 0, 0.4, darkCavity);
    // Twee kenmerkende vierkante borgvenstertjes op de USB-A mantel
    addBox(2.4, 4.7, 2.4, -3.1, 0, 5.2, darkCavity);
    addBox(2.4, 4.7, 2.4, 3.1, 0, 5.2, darkCavity);
    // Zwarte gegoten behuizing
    addBox(15.6, 7.8, 20.0, 0, 0, 21.0, blackPlastic);
    for (const rz of [16, 20, 24]) {
      addBox(16.1, 6.6, 1.0, 0, 0, rz, darkGrip);
    }
    const bootGeo = new THREE.CylinderGeometry(0.0024, 0.0036, 0.011, 12);
    const boot = new THREE.Mesh(bootGeo, darkGrip);
    boot.rotation.x = Math.PI / 2;
    boot.position.set(0, 0, 0.036);
    group.add(boot);
    tagCableId(group, cableId);
    return { group, cableExitLocalZ: 0.041 };
  }

  // Standaard: 4-pin PWM ventilatorstekker (of compacte pinheader-stekker)
  addBox(10.8, 5.2, 8.6, 0, 0, 4.3, blackPlastic);
  // Twee karakteristieke geleideribbels op de zijkant van een 4-pin PWM connector
  addBox(0.9, 1.1, 7.6, -2.54, 2.8, 4.2, darkGrip);
  addBox(0.9, 1.1, 7.6, 2.54, 2.8, 4.2, darkGrip);
  // 4 zichtbare krimpcontact-openingen op de bovenkant
  for (let i = 0; i < 4; i++) {
    addBox(1.1, 0.5, 2.2, (i - 1.5) * 2.54, 2.65, 5.8, steelMat);
  }
  tagCableId(group, cableId);
  return { group, cableExitLocalZ: 0.0085 };
}
