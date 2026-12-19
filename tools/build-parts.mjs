/**
 * Bouwt alle procedurele .glb-onderdelen in library/ op basis van hun build.mjs script.
 * Gebruik: npm run build:parts
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(import.meta.dirname, '..');
const LIBRARY_DIR = path.join(ROOT, 'library');

async function findBuildScripts(dir) {
  const results = [];
  const entries = await fs.readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name.startsWith('_')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...(await findBuildScripts(full)));
    } else if (entry.isFile() && entry.name === 'build.mjs') {
      results.push(full);
    }
  }
  return results;
}

const scripts = await findBuildScripts(LIBRARY_DIR);
if (scripts.length === 0) {
  console.log('Geen build.mjs scripts gevonden in library/.');
  process.exit(0);
}

console.log(`Orion3D: ${scripts.length} procedurele onderdeel(en) bouwen...`);
for (const scriptPath of scripts) {
  const rel = path.relative(ROOT, scriptPath);
  const partDir = path.dirname(scriptPath);
  const outGlb = path.join(partDir, 'model.glb');
  const mod = await import(pathToFileURL(scriptPath).href);
  if (typeof mod.build !== 'function') {
    throw new Error(`${rel} exporteert geen build(outPath) functie.`);
  }
  const t0 = performance.now();
  await mod.build(outGlb);
  const stat = await fs.stat(outGlb);
  const kb = (stat.size / 1024).toFixed(1);
  console.log(`  OK  ${path.relative(ROOT, outGlb)} (${kb} KB, ${Math.round(performance.now() - t0)} ms)`);
}

// Kopieer library/ en assemblies/ naar public/ zodat Vite ze als statische assets serveert en bundelt
const PUBLIC_DIR = path.join(ROOT, 'public');
await fs.rm(path.join(PUBLIC_DIR, 'library'), { recursive: true, force: true });
await fs.rm(path.join(PUBLIC_DIR, 'assemblies'), { recursive: true, force: true });

async function copyStaticAssets(srcDir, dstDir) {
  await fs.mkdir(dstDir, { recursive: true });
  const entries = await fs.readdir(srcDir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name.startsWith('_')) continue;
    const src = path.join(srcDir, entry.name);
    const dst = path.join(dstDir, entry.name);
    if (entry.isDirectory()) {
      await copyStaticAssets(src, dst);
    } else if (entry.name.endsWith('.glb') || entry.name.endsWith('.json')) {
      await fs.copyFile(src, dst);
    }
  }
}

await copyStaticAssets(LIBRARY_DIR, path.join(PUBLIC_DIR, 'library'));
await copyStaticAssets(path.join(ROOT, 'assemblies'), path.join(PUBLIC_DIR, 'assemblies'));
console.log('Statische .glb en .json assets gesynchroniseerd naar public/.');
