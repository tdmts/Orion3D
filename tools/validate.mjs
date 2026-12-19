/**
 * Valideert alle part.json en assembly.json bestanden tegen de JSON Schema's
 * EN controleert dat elke vermelde node (mount_*, port_*, latch_*, anchor_*, inspect_*)
 * effectief aanwezig is in het bijhorende .glb (glTF 2.0) bestand.
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { NodeIO } from '@gltf-transform/core';

const ROOT = path.resolve(import.meta.dirname, '..');

async function readJson(filePath) {
  return JSON.parse(await fs.readFile(filePath, 'utf8'));
}

async function findFiles(dir, fileName) {
  const results = [];
  const entries = await fs.readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name.startsWith('_')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...(await findFiles(full, fileName)));
    } else if (entry.isFile() && entry.name === fileName) {
      results.push(full);
    }
  }
  return results;
}

const ajv = new Ajv2020({ allErrors: true });
addFormats(ajv);

const partSchema = await readJson(path.join(ROOT, 'schemas', 'part.schema.json'));
const assemblySchema = await readJson(path.join(ROOT, 'schemas', 'assembly.schema.json'));
const walkthroughSchema = await readJson(path.join(ROOT, 'schemas', 'walkthrough.schema.json'));
const glossarySchema = await readJson(path.join(ROOT, 'schemas', 'glossary.schema.json'));
const validatePart = ajv.compile(partSchema);
const validateAssembly = ajv.compile(assemblySchema);
const validateWalkthrough = ajv.compile(walkthroughSchema);
const validateGlossary = ajv.compile(glossarySchema);

const io = new NodeIO();
let errors = 0;

function fail(msg) {
  console.error(`  FOUT: ${msg}`);
  errors++;
}

// 1. Valideer alle parts
const partFiles = await findFiles(path.join(ROOT, 'library'), 'part.json');
const partCache = new Map();

console.log(`Valideren van ${partFiles.length} onderdeel(en)...`);
for (const partFile of partFiles) {
  const rel = path.relative(ROOT, partFile);
  const partData = await readJson(partFile);
  if (!validatePart(partData)) {
    fail(`${rel} voldoet niet aan part.schema.json: ${JSON.stringify(validatePart.errors, null, 2)}`);
    continue;
  }

  const partDir = path.dirname(partFile);
  const glbPath = path.join(partDir, partData.model);
  let nodeNames;
  try {
    const doc = await io.read(glbPath);
    nodeNames = new Set(doc.getRoot().listNodes().map((n) => n.getName()));
  } catch (err) {
    fail(`${rel}: kan ${partData.model} niet lezen (${err.message})`);
    continue;
  }

  // Controleer dat alle genoemde nodes bestaan in het .glb-bestand
  for (const p of partData.provides || []) {
    if (!nodeNames.has(p.node)) {
      fail(`${rel}: node '${p.node}' ontbreekt in ${partData.model}`);
    }
    for (const ln of p.latchNodes || []) {
      if (!nodeNames.has(ln)) {
        fail(`${rel}: latchNode '${ln}' ontbreekt in ${partData.model}`);
      }
    }
  }
  if (partData.plugsInto && !nodeNames.has(partData.plugsInto.anchorNode)) {
    fail(`${rel}: anchorNode '${partData.plugsInto.anchorNode}' ontbreekt in ${partData.model}`);
  }
  for (const ip of partData.inspectPoints || []) {
    if (!nodeNames.has(ip.node)) {
      fail(`${rel}: inspect-node '${ip.node}' ontbreekt in ${partData.model}`);
    }
    for (const det of ip.details || []) {
      if (!nodeNames.has(det.node)) {
        fail(`${rel}: detail-node '${det.node}' (onder '${ip.id}') ontbreekt in ${partData.model}`);
      }
      for (const hn of det.hitNodes || []) {
        if (!nodeNames.has(hn)) {
          fail(`${rel}: hitNode '${hn}' (onder '${ip.id}/${det.id}') ontbreekt in ${partData.model}`);
        }
      }
    }
  }

  const partKey = path.relative(path.join(ROOT, 'library'), partDir).replace(/\\/g, '/');
  partCache.set(partKey, { data: partData, nodeNames });
  console.log(`  OK  ${rel} (${nodeNames.size} glTF nodes)`);
}

// 2. Valideer alle assemblies
const assemblyFiles = await findFiles(path.join(ROOT, 'assemblies'), 'assembly.json');
console.log(`Valideren van ${assemblyFiles.length} opstelling(en)...`);

for (const asmFile of assemblyFiles) {
  const rel = path.relative(ROOT, asmFile);
  const asm = await readJson(asmFile);
  if (!validateAssembly(asm)) {
    fail(`${rel} voldoet niet aan assembly.schema.json: ${JSON.stringify(validateAssembly.errors, null, 2)}`);
    continue;
  }

  const instanceMap = new Map();
  for (const inst of asm.instances) {
    if (!partCache.has(inst.part)) {
      fail(`${rel}: instantie '${inst.id}' verwijst naar onbekend onderdeel '${inst.part}'`);
      continue;
    }
    instanceMap.set(inst.id, { inst, part: partCache.get(inst.part) });
  }

  for (const inst of asm.instances) {
    for (const m of inst.allowedMounts || []) {
      const target = instanceMap.get(m.instanceId);
      if (!target) {
        fail(`${rel}: mount van '${inst.id}' verwijst naar onbekende instantie '${m.instanceId}'`);
      } else if (!target.part.nodeNames.has(m.node)) {
        fail(`${rel}: mount-node '${m.node}' bestaat niet op '${m.instanceId}'`);
      }
    }
  }

  for (const cable of asm.cables || []) {
    for (const side of ['from', 'to']) {
      const ref = cable[side];
      const target = instanceMap.get(ref.instanceId);
      if (!target) {
        fail(`${rel}: kabel '${cable.id}' (${side}) verwijst naar onbekende instantie '${ref.instanceId}'`);
      } else if (!target.part.nodeNames.has(ref.node)) {
        fail(`${rel}: kabel '${cable.id}' (${side}) verwijst naar onbekende node '${ref.node}' op '${ref.instanceId}'`);
      }
    }
  }

  console.log(`  OK  ${rel} (${asm.instances.length} instanties, ${(asm.cables || []).length} kabels)`);

  // 3. Valideer gekoppelde walkthrough.json (indien aanwezig)
  if (asm.walkthrough) {
    const wtPath = path.join(path.dirname(asmFile), asm.walkthrough);
    const wtRel = path.relative(ROOT, wtPath);
    let wt;
    try {
      wt = await readJson(wtPath);
    } catch (err) {
      fail(`${rel}: kan walkthrough '${asm.walkthrough}' niet lezen (${err.message})`);
      continue;
    }

    if (!validateWalkthrough(wt)) {
      fail(`${wtRel} voldoet niet aan walkthrough.schema.json: ${JSON.stringify(validateWalkthrough.errors, null, 2)}`);
      continue;
    }

    if (wt.assemblyId !== asm.id) {
      fail(`${wtRel}: assemblyId '${wt.assemblyId}' komt niet overeen met '${asm.id}'`);
    }

    // Bouw slot -> instance lookup + cable lookup
    const slotMap = new Map();
    for (const inst of asm.instances) {
      const slotKey = inst.slot || inst.id;
      if (slotMap.has(slotKey)) {
        fail(`${rel}: dubbele slotnaam '${slotKey}'`);
      }
      slotMap.set(slotKey, instanceMap.get(inst.id));
    }
    const cableIds = new Set((asm.cables || []).map((c) => c.id));
    const allowedPlaceholderFields = new Set(['name', 'shortName', 'summary', 'category', 'dimensions', 'datasheet']);

    const checkSlot = (slot, ctx) => {
      if (!slot) return null;
      const entry = slotMap.get(slot);
      if (!entry) {
        fail(`${wtRel} (${ctx}): onbekende rol/slot '${slot}'`);
        return null;
      }
      return entry;
    };

    const checkInspectRef = (slot, inspectPointId, detailId, ctx) => {
      const entry = checkSlot(slot, ctx);
      if (!entry || !inspectPointId) return;
      const pts = entry.part.data.inspectPoints || [];
      const pt = pts.find((p) => p.id === inspectPointId);
      if (!pt) {
        fail(`${wtRel} (${ctx}): inspectPointId '${inspectPointId}' ontbreekt op slot '${slot}'`);
        return;
      }
      if (detailId) {
        const det = (pt.details || []).find((d) => d.id === detailId);
        if (!det) {
          fail(`${wtRel} (${ctx}): detailId '${detailId}' ontbreekt onder '${inspectPointId}' op slot '${slot}'`);
        }
      }
    };

    const checkPlaceholders = (text, ctx) => {
      if (typeof text !== 'string') return;
      const re = /\{\{part\.([a-z0-9-]+)\.([a-zA-Z0-9]+)\}\}/g;
      let m;
      while ((m = re.exec(text)) !== null) {
        const [, slot, field] = m;
        checkSlot(slot, `${ctx} placeholder`);
        if (!allowedPlaceholderFields.has(field)) {
          fail(`${wtRel} (${ctx}): onbekend placeholder-veld '${field}' in '${m[0]}'`);
        }
      }
    };

    const checkStateDelta = (delta, ctx) => {
      if (!delta) return;
      for (const [slot, ps] of Object.entries(delta.parts || {})) {
        checkSlot(slot, `${ctx}.parts`);
        if (ps.mountSlot) {
          const target = checkSlot(ps.mountSlot, `${ctx}.parts.${slot}.mountSlot`);
          if (target && ps.mountNode && !target.part.nodeNames.has(ps.mountNode)) {
            fail(`${wtRel} (${ctx}): mountNode '${ps.mountNode}' ontbreekt op slot '${ps.mountSlot}'`);
          }
        }
      }
      for (const cableId of Object.keys(delta.cables || {})) {
        if (!cableIds.has(cableId)) {
          fail(`${wtRel} (${ctx}.cables): onbekende kabel '${cableId}'`);
        }
      }
      for (const key of Object.keys(delta.latches || {})) {
        const [slot, node] = key.split(':');
        const target = checkSlot(slot, `${ctx}.latches`);
        if (target && node && !target.part.nodeNames.has(node)) {
          fail(`${wtRel} (${ctx}.latches): node '${node}' ontbreekt op slot '${slot}'`);
        }
      }
      for (const key of Object.keys(delta.switches || {})) {
        const [slot, node] = key.split(':');
        const target = checkSlot(slot, `${ctx}.switches`);
        if (target && node && !target.part.nodeNames.has(node)) {
          fail(`${wtRel} (${ctx}.switches): node '${node}' ontbreekt op slot '${slot}'`);
        }
      }
      for (const key of Object.keys(delta.leds || {})) {
        const [slot, node] = key.split(':');
        const target = checkSlot(slot, `${ctx}.leds`);
        if (target && node && !target.part.nodeNames.has(node)) {
          fail(`${wtRel} (${ctx}.leds): node '${node}' ontbreekt op slot '${slot}'`);
        }
      }
      for (const slot of Object.keys(delta.screens || {})) {
        checkSlot(slot, `${ctx}.screens`);
      }
      if (delta.isolatedSlot) checkSlot(delta.isolatedSlot, `${ctx}.isolatedSlot`);
      for (const hl of delta.highlights || []) {
        checkInspectRef(hl.slot, hl.inspectPointId, hl.detailId, `${ctx}.highlights`);
        if (hl.cableId && !cableIds.has(hl.cableId)) {
          fail(`${wtRel} (${ctx}.highlights): onbekende kabel '${hl.cableId}'`);
        }
      }
    };

    checkStateDelta(wt.initialState, 'initialState');
    let totalSteps = 0;
    const seenStepIds = new Set();
    const seenPhotoIds = new Set();
    const seenTaskIds = new Set();

    for (const phase of wt.phases) {
      checkPlaceholders(phase.title, `phase ${phase.id}`);
      for (const step of phase.steps) {
        totalSteps++;
        const ctx = `step ${step.id}`;
        if (seenStepIds.has(step.id)) {
          fail(`${wtRel}: dubbele step.id '${step.id}'`);
        }
        seenStepIds.add(step.id);

        checkPlaceholders(step.title, ctx);
        checkPlaceholders(step.summary, ctx);
        for (const p of step.body) checkPlaceholders(p, ctx);
        for (const instText of step.instructions || []) checkPlaceholders(instText, ctx);
        for (const b of step.bullets || []) checkPlaceholders(b, ctx);
        checkPlaceholders(step.tip, ctx);
        if (step.banner) {
          checkPlaceholders(step.banner.title, `${ctx}.banner`);
          checkPlaceholders(step.banner.text, `${ctx}.banner`);
        }
        if (step.camera?.focusSlot) {
          checkInspectRef(step.camera.focusSlot, step.camera.inspectPointId, step.camera.detailId, `${ctx}.camera`);
        }
        if (step.prepState) checkStateDelta(step.prepState, `${ctx}.prepState`);
        checkStateDelta(step.state, ctx);
        for (const act of step.actions || []) {
          const actTarget = act.slot ? checkSlot(act.slot, `${ctx}.action(${act.type})`) : null;
          if (act.mountSlot) checkSlot(act.mountSlot, `${ctx}.action(${act.type}).mountSlot`);
          if (act.toolSlot) checkSlot(act.toolSlot, `${ctx}.action(${act.type}).toolSlot`);
          if (actTarget && act.node && !actTarget.part.nodeNames.has(act.node)) {
            fail(`${wtRel} (${ctx}.action(${act.type})): node '${act.node}' ontbreekt op slot '${act.slot}'`);
          }
          if (actTarget && act.ledNode && !actTarget.part.nodeNames.has(act.ledNode)) {
            fail(`${wtRel} (${ctx}.action(${act.type})): ledNode '${act.ledNode}' ontbreekt op slot '${act.slot}'`);
          }
          if (act.cableId && !cableIds.has(act.cableId)) {
            fail(`${wtRel} (${ctx}.action(${act.type})): onbekende kabel '${act.cableId}'`);
          }
          for (const cid of act.cableIds || []) {
            if (!cableIds.has(cid)) {
              fail(`${wtRel} (${ctx}.action(${act.type})): onbekende kabel '${cid}'`);
            }
          }
          if (act.camera?.focusSlot) {
            checkInspectRef(act.camera.focusSlot, act.camera.inspectPointId, act.camera.detailId, `${ctx}.action.camera`);
          }
        }
        for (const foc of step.inspectFocus || []) {
          checkInspectRef(foc.slot, foc.inspectPointId, foc.detailId, `${ctx}.inspectFocus`);
        }
        if (step.assignment) {
          checkPlaceholders(step.assignment.section, `${ctx}.assignment.section`);
          for (const ph of step.assignment.photos || []) {
            if (seenPhotoIds.has(ph.id)) {
              fail(`${wtRel} (${ctx}.assignment.photos): dubbele photo.id '${ph.id}'`);
            }
            seenPhotoIds.add(ph.id);
            checkPlaceholders(ph.title, `${ctx}.assignment.photo(${ph.id})`);
            checkPlaceholders(ph.criteria, `${ctx}.assignment.photo(${ph.id})`);
          }
          for (const tk of step.assignment.tasks || []) {
            if (seenTaskIds.has(tk.id)) {
              fail(`${wtRel} (${ctx}.assignment.tasks): dubbele task.id '${tk.id}'`);
            }
            seenTaskIds.add(tk.id);
            checkPlaceholders(tk.topic, `${ctx}.assignment.task(${tk.id})`);
            checkPlaceholders(tk.hint, `${ctx}.assignment.task(${tk.id})`);
            checkPlaceholders(tk.datasheet, `${ctx}.assignment.task(${tk.id})`);
          }
        }
        const stepWidgets = [
          ...(step.widget ? [step.widget] : []),
          ...(step.widgets || [])
        ];
        for (const w of stepWidgets) {
          checkPlaceholders(w.title, `${ctx}.widget.title`);
          checkPlaceholders(w.note, `${ctx}.widget.note`);
          checkPlaceholders(w.photoHeading, `${ctx}.widget.photoHeading`);
          checkPlaceholders(w.taskHeading, `${ctx}.widget.taskHeading`);
          for (const sl of w.slots || []) checkSlot(sl, `${ctx}.widget.slots`);
          for (const item of w.checklist || []) checkPlaceholders(item, `${ctx}.widget.checklist`);
          for (const flt of w.faults || []) {
            checkInspectRef(flt.focusSlot, flt.inspectPointId, flt.detailId, `${ctx}.widget.fault(${flt.id})`);
          }
          for (const z of w.zones || []) {
            checkInspectRef(z.slot, z.inspectPointId, undefined, `${ctx}.widget.zones`);
          }
          for (const grp of w.groups || []) {
            checkPlaceholders(grp.title, `${ctx}.widget.groups`);
            for (const item of grp.items || []) {
              if (!cableIds.has(item.cableId)) {
                fail(`${wtRel} (${ctx}.widget.groups): onbekende kabel '${item.cableId}'`);
              }
              checkPlaceholders(item.summary, `${ctx}.widget.groups(${item.cableId})`);
            }
          }
        }
      }
    }

    const assignmentInfo =
      seenPhotoIds.size > 0 || seenTaskIds.size > 0
        ? `, ${seenPhotoIds.size} foto-opdrachten, ${seenTaskIds.size} verslagtaken`
        : '';
    console.log(`  OK  ${wtRel} (${wt.phases.length} fasen, ${totalSteps} stappen${assignmentInfo})`);
  }

  // 4. Valideer gekoppelde glossary.json (indien aanwezig)
  if (asm.glossary) {
    const glPath = path.join(path.dirname(asmFile), asm.glossary);
    const glRel = path.relative(ROOT, glPath);
    try {
      const gl = await readJson(glPath);
      if (!validateGlossary(gl)) {
        fail(`${glRel} voldoet niet aan glossary.schema.json: ${JSON.stringify(validateGlossary.errors, null, 2)}`);
      } else {
        console.log(`  OK  ${glRel} (${gl.entries.length} begrippen)`);
      }
    } catch (err) {
      fail(`${rel}: kan glossary '${asm.glossary}' niet lezen (${err.message})`);
    }
  }
}

if (errors > 0) {
  console.error(`\nValidatie mislukt met ${errors} fout(en).`);
  process.exit(1);
}
console.log('\nAlle schema- en glTF-controles zijn geslaagd.');
