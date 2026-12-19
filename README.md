# Orion3D

Herbruikbare, op open standaarden gebaseerde 3D-inspectie- en assemblageomgeving voor de opleiding elektromechanica.

## Open standaarden
- **3D-formaat**: glTF 2.0 (`.glb`), eenheden in meters (`1 unit = 1 m`), Y-as omhoog.
- **Ankerpunten in het 3D-model**: benoemde lege nodes (`mount_*`, `port_*`, `latch_*`, `anchor_*`, `inspect_*`).
- **Configuratie**: JSON-bestanden gevalideerd tegen JSON Schema Draft 2020-12 (`schemas/`).
- **Web-engine**: Three.js + Vite (100% statische output in `dist/`, zonder backend).

## Commando's

```powershell
# Installeer afhankelijkheden (eenmalig)
npm install

# Bouw alle procedurele .glb-onderdelen uit library/
npm run build:parts

# Valideer alle part.json, assembly.json en glTF-nodes
npm run validate

# Start lokale ontwikkelserver
npm run dev

# Volledige productie-build (parts + validatie + TypeScript + statische dist/)
npm run build
```

## Mappenstructuur
- `schemas/` — JSON Schema's voor onderdelen en opstellingen
- `library/` — herbruikbare 3D-onderdelen (`_primitives/` + per onderdeel `build.mjs`, `part.json`, `model.glb`)
- `assemblies/` — opstellingen (`assembly.json`), te starten met `icees-labo-pc`
- `engine/` — domein-onafhankelijke Three.js engine en UI
- `tools/` — CLI-scripts voor procedurele build en validatie
- `dist/` — zelfstandige statische web-bundle (klaar om later in Orion/Brightspace te plaatsen)
