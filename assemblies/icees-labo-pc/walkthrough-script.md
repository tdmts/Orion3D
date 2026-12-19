# Draaiboek 3D-Walkthrough: PC Nulmeting, Demontage, Inventaris, Assemblage & Foutopsporing

- **Doel:** Stapsgewijze, rustige handleiding voor de 3D-simulatie van het *Labo Assemblage* en *Opdracht Inventaris* (ICEES, HOGENT) in Orion3D.
- **Koppeling:** Uitvoerbaar als datagedreven, gevalideerde 3D-walkthrough via `assemblies/icees-labo-pc/walkthrough.json` (schema: `schemas/walkthrough.schema.json`, v3.2.0 — 5 fasen, 60 stappen, standaard 2 s startpauze vóór elke animatie, inclusief datagedreven `assignment`-systeem met 7 verplichte labofoto's, onderwerp-gebaseerde verslagtaken en `assignment-summary`).
- **Opstelling:** Volledig afgestemd op de echte labo-PC (`Sharkoon S1000`, `Gigabyte A520M S2H`, `AMD Ryzen 3 4300G + Wraith Stealth`, `G.Skill Aegis 8 GB DDR4`, `Intenso TOP 128 GB 2,5" SATA SSD`, `Sharkoon SHP Bronze 600 W`) op een gewone labotafel.

---

## Didactische granulariteitsregel (*"1 fysieke handelingseenheid per stap"*)

Deze vaste ontwerpregel geldt voor alle Orion3D-walkthroughs (PC's, netwerkswitches, PLC-schakelkasten, embedded boards):

- **✅ Samen in 1 stap (atomische handeling op 1 object):**
  1. **Borging + verplaatsen van éénzelfde onderdeel:** schroeven, duimschroeven (`turn-fastener`), PH2-vijzen (`screwdriver`) of DIMM-klemmen (`set-latch`) horen rechtstreeks bij het plaatsen of uitnemen van datzelfde onderdeel (bv. *Linker zijpaneel: 2 duimschroeven los + paneel afnemen*; *Moederbord: 6× M3 los + uitnemen*; *RAM: klemmen open + recht uitnemen*; *Voeding: 4× #6-32 los + uitnemen*).
  2. **Eén ondeelbare veiligheids- of stekkerhandeling op hetzelfde punt:** bv. *Voedingsschakelaar `1 → 0` + IEC C13 netkabel los* op dezelfde voedingsachterkant, of *ATX 20+4-pin samenklikken (`▶◀`) + direct aansluiten*.
- **✂️ Altijd opsplitsen in aparte stappen:**
  1. **Elk afzonderlijk onderdeel** (linker zijpaneel ≠ rechter zijpaneel).
  2. **Elk afzonderlijk kabeltype / elke interface met eigen sleuteling of leerpunt** (`HDMI` ≠ `USB`; `SATA-data` ≠ `SYS_FAN1`; `F_PANEL` ≠ `F_U32` ≠ `F_AUDIO`; `SATA-voeding` ≠ `SATA-data` ≠ `SSD losvijzen`).
  3. **Elke stap met een eigen kritisch foutenrisico of pinout-controle** (zoals de 4 losse `F_PANEL` jumper-draadjes).
- **3D-aanduidingen & volledige animatiedekking:**
  - Elke in de instructies genoemde mechanische handeling heeft een zichtbare 3D-animatie (incl. `turn-fastener` voor handmatige duimschroeven).
  - Oriëntatie- en herkenningsstappen gebruiken dynamische `highlight`-acties met zwevende 3D-callout-labels (`label` op `WalkthroughHighlightTarget`) zodat studenten exact zien wat bedoeld wordt.
  - Inventarisstappen houden de zijbalk bewust rustig en gefocust op de stapinstructies, de `assignment`-opdrachtkaart (7 verplichte labofoto's + 22 verslagtaken) en gerichte interactieve widgets (`cpu-demo-controls`, `storage-formfactors`, `cable-catalog` en `assignment-summary`).

---

## Architectuur & Onderdelen (Orion3D)

### 1. Onderdelen & rollen (`slot`) in de opstelling
| Rol (`slot`) | Onderdeel in `library/` | Rol in de 3D-walkthrough |
| :--- | :--- | :--- |
| `case` | `pc/sharkoon-s1000` | Basisbehuizing met 6 messing standoffs, PSU-tunnel, 2× 120 mm fans, stoffilters, animeerbare aan/uit-knop + blauwe Power-LED en 4 afzonderlijke `F_PANEL` jumper-uitgangen |
| `panel-left`, `panel-right` | `pc/sharkoon-s1000-panel-left`, `...-right` | Afneembare metalen zijpanelen met elk 2 animeerbare gekartelde duimschroeven (`turn-fastener`) |
| `motherboard` | `pc/gigabyte-a520m-s2h` | Verwijderbaar Micro-ATX moederbord (6× M3) + voorgemonteerde Ryzen 3 4300G & Wraith Stealth + kleurgecodeerde 2×5 `F_PANEL`-header met 4 exacte 2-pin ankers |
| `ram` | `pc/gskill-aegis-ddr4-8gb` | Verwijderbare 8 GB DDR4-module uit `mount_dimm_a1` / `mount_dimm_b1` (2-fase rechte beweging langs `insertAxis`) |
| `storage` | `pc/intenso-top-ssd-128gb` | Verwijderbare 2,5" SATA III SSD (128 GB) op achterste 2,5"-montagebeugel |
| `psu` | `pc/sharkoon-shp-bronze-600w` | Verwijderbare 600 W ATX-voeding (4× asymmetrische #6-32 vijzen, animeerbare I/O-schakelaar, rechte tunnelinbouw vanaf `-Z`, `+12 V: 45 A / 540 W`) |
| `monitor`, `keyboard`, `screwdriver`, `thermal-paste`, `power-outlet` | `peripherals/lab-monitor-24`, `lab-keyboard-azerty`, `phillips-screwdriver-ph2`, `thermal-paste-syringe`, `lab-power-outlet` | Herbruikbare labo-randapparatuur en gereedschap voor de walkthrough |

> **Speciaal (Stap 3.6):** De processor en koeler blijven in het fysieke labo **altijd** gemonteerd (*niet zelf demonteren*). Stap 3.6 toont een veilige, duidelijk gemarkeerde 3D-demonstratie met 5 vrij kiesbare sub-stappen (`Koeler los`, `CPU & AM4-driehoekje`, `Koelpasta aanbrengen`, `Koelpasta verspreid`, `Terugplaatsen`) én de datasheetdetails uit `part.json`.

### 2. Volledige kabellijst (12 interne + 3 externe kabels)
1. **ATX 20+4-pin hoofdvoeding** (`psu` → `port_atx24`) — *split-connector met `▶◀` uitlijnpijltjes en borgklem*.
2. **ATX_12V 4+4-pin CPU-voeding** (`psu` → `port_atx12v_8pin`) — *geborgd met klem; vaakst vergeten bij herassemblage*.
3. **CPU_FAN 4-pin PWM** (`port_cooler_fan_origin` → `port_cpu_fan`) — *blijft op het moederbord bij demontage; nooit op `SYS_FAN1/2`*.
4. **Achterste 120 mm kastventilator** (`case` → `port_sys_fan1` of `port_sys_fan2`).
5. **SATA-voedingskabel 15-pin** (`psu` → `storage:port_sata_power`).
6. **SATA III datakabel 7-pin (rood plat lint)** (`storage:port_sata_data` → `port_sata3_0..3`).
7. **4 afzonderlijke `F_PANEL` jumper-draadjes** (Gigabyte A520M S2H handleiding p. 16, 2×5 header, pin 10 ontbreekt, pin 9 = NC):
   - **`POWER LED +/-`** (`pin 2: PLED+`, `pin 4: PLED-` — *polariteit belangrijk!*)
   - **`POWER SW`** (`pin 6: PW+`, `pin 8: PW-` — *schakelaar*)
   - **`HDD LED +/-`** (`pin 1: HD+`, `pin 3: HD-` — *polariteit belangrijk!*)
   - **`RESET SW`** (`pin 5: RES-`, `pin 7: RES+` — *schakelaar*)
8. **Front USB 3.0 (`F_U32`, 19-pin)** en **Front Audio (`F_AUDIO`, HD Audio)** (`case` → moederbord).
9. **Externe kabels (Demo):** IEC C13 netspanningskabel (`power-outlet` → `psu:port_iec_c14`), HDMI-kabel (`monitor:port_hdmi_in` → `motherboard:port_hdmi`) en USB-toetsenbordkabel (`keyboard` → `motherboard:port_usb2_top`).

---

## Fasen & Stappenoverzicht (`walkthrough.json` v3.2.0 — 5 fasen, 60 stappen)

### Fase 1 — Nulmeting (opstartcontrole) (5 stappen)
- **Stap 1.1 — Overzicht van de opdracht & labotafel:** Uitgeschakelde opstelling (`safetySafe: true`) met 3D-callouts op alle onderdelen op de labotafel (inclusief de losse 230 VAC voedingskabel via `cableId`) + waarom eerst een nulmeting.
- **Stap 1.2 — Beeldscherm aansluiten (HDMI-kabel):** HDMI-kabel aansluiten op het achterpaneel.
- **Stap 1.3 — Toetsenbord aansluiten (USB-kabel):** USB Type-A kabel van het toetsenbord aansluiten.
- **Stap 1.4 — Netspanning aansluiten & voedingsschakelaar aanzetten (`0 → 1`):** IEC C13 insteken en voedingsschakelaar aanzetten (`safetySafe: false`, +5 VSB actief).
- **Stap 1.5 — Nulmeting: PC opstarten & opstartproces bekijken:** Aan/uit-knop indrukken → blauwe Power-LED aan → `AMI UEFI BIOS` POST-zelftest tot *"Reboot and Select proper Boot device"* (referentie voor Fase 5).

### Fase 2 — Demontage (20 stappen)
- **Stap 2.1 — PC uitschakelen via de aan/uit-knop:** Aan/uit-knop indrukken, blauwe Power-LED dooft, scherm gaat uit.
- **Stap 2.2 — Spanningsloos maken: voedingsschakelaar & netkabel:** Voedingsschakelaar `1 → 0` en IEC C13 los (`safetySafe: true`).
- **Stap 2.3 — HDMI-beeldschermkabel loskoppelen:** HDMI-kabel recht losmaken.
- **Stap 2.4 — USB-toetsenbordkabel loskoppelen:** USB-toetsenbordkabel recht losmaken.
- **Stap 2.5 — Linker metalen zijpaneel verwijderen:** 2 gekartelde duimschroeven geanimeerd losdraaien (`turn-fastener`) + linker zijpaneel afnemen; eerst blank metaal aanraken (ESD).
- **Stap 2.6 — Rechter metalen zijpaneel verwijderen:** 2 gekartelde duimschroeven geanimeerd losdraaien (`turn-fastener`) + rechter zijpaneel afnemen.
- **Stap 2.7 — Eerste blik in de kast & aansluitingen documenteren:** Gesynchroniseerde 3D-highlights & zwevende callouts op moederbord, processorkoeler, RAM, hoofdheaders en 2,5"-SSD; verplichte bewijsfoto van de open kast met studentenkaart (`blocksProgress: true` staat actief op alle 7 verplichte labofoto's — `2.7`, `3.1`, `3.3`, `3.4`, `3.6`, `3.12`, `3.13` — en is herbruikbaar op elke foto, verslagtaak of `lector-stop`-widget).
- **Stap 2.8 — Hoofdvoedingskabel (`ATX 24-pin`) loskoppelen.**
- **Stap 2.9 — CPU-voedingskabel (`ATX_12V 8-pin`) loskoppelen.**
- **Stap 2.10 — SATA-datakabel van het moederbord (`SATA3 0`) loskoppelen.**
- **Stap 2.11 — Achterste kastventilator (`SYS_FAN1`) loskoppelen** *(met 3D-callout dat `CPU_FAN` blijft zitten)*.
- **Stap 2.12 — Front-panel jumper-draadjes (`F_PANEL`) loskoppelen:** Eigen stap met 2×5 pinout-schema en één-voor-één losmaken van de 4 losse DuPont-jumpers.
- **Stap 2.13 — Front USB 3.0 kabel (`F_U32`, 19-pin) loskoppelen.**
- **Stap 2.14 — Front Audio kabel (`F_AUDIO`) loskoppelen.**
- **Stap 2.15 — Moederbord losvijzen & uit de kast tillen** *(6× M3 + uitnemen)*.
- **Stap 2.16 — Werkgeheugen (RAM) recht omhoog uitnemen** *(klemmen open + recht uitnemen)*.
- **Stap 2.17 — SATA-voedingskabel (15-pin) loskoppelen van de SSD.**
- **Stap 2.18 — SATA-datakabel (7-pin, rood) loskoppelen van de SSD.**
- **Stap 2.19 — Opslagschijf (SSD) losvijzen & uitnemen** *(beugelvijs + uitnemen)*.
- **Stap 2.20 — Voeding losvijzen & alles uitstallen op de labotafel** *(4× #6-32 + uitstallen voor Fase 3)*.

### Fase 3 — Inventaris & Componentenuitleg (`3. Inventaris`, 15 stappen)
Alle stappen in Fase 3 combineren gerichte 3D-highlights met het datagedreven `assignment`-systeem (foto-opdrachten met `blocksProgress: true` en verslagtaken met datasheetverwijzing), aangevuld met de gespecialiseerde widgets (`cpu-demo-controls`, `storage-formfactors`, `cable-catalog` en `assignment-summary`):
- **Stap 3.1 — Behuizing: buitenzijde, koeling & interieur** *(alle 4 zones / 13 details van `sharkoon-s1000`: Front I/O kabelvrij, voorventilator & stoffilter, 5,25"-bay, Rear I/O-uitsparing, achterventilator, 4× PCIe, PSU-uitsparing & #6-32, 6× M3 standoffs, voedingstunnel, bodemstoffilter, 2,5"-SSD beugel en HDD-kooi)*.
- **Stap 3.2 — Metalen zijpanelen (links & rechts)** *(beide zijpanelen naast elkaar: 120 mm ventilatierooster, duimschroeven en gesloten kabelzijde — 5 details)*.
- **Stap 3.3 — Voeding (PSU): aansluitingen, typeplaatje & spanningsrails** *(alle 4 zones / 8 details van `sharkoon-shp-bronze-600w`: IEC C14, I/O-schakelaar, honingraat & interne hoogspanning, 4× #6-32, typeplaatje 600 W / 80 PLUS Bronze & DC-rails `+3,3 V / +5 V / +12 V / −12 V / +5 VSB`, 120 mm ventilator en vaste kabelbundels; 📷 foto + 📝 verslagtaken)*.
- **Stap 3.4 — Moederbord — Achterpaneel (Rear I/O)** *(alle 10 externe poorten met elk een eigen klikbaar 3D-naamlabel: 2× USB 2.0, PS/2 combo, VGA, DVI-D, HDMI 2.1, 2× USB 3.2 Q-Flash, Q-Flash Plus & QFLED, RJ-45 LAN 1 Gbps, 2× USB 3.2 Gen 1 en 3× 3,5 mm Audio)*.
- **Stap 3.5 — Moederbord — Voeding, VRM & ventilatoren** *(`ATX 24-pin`, `ATX_12V 8-pin`, VRM-spanningsregeling, `CPU_FAN`, `SYS_FAN1`, `SYS_FAN2`)*.
- **Stap 3.6 — [DEMO-STAP — Niet zelf uitvoeren] Moederbord — Processor, koeler & koelpasta** *(5 interactieve sub-stappen + koelpasta-diagram + `cpu-cooler` datasheetdetails)*.
- **Stap 3.7 — Moederbord — DDR4 DIMM-slots & vergrendeling** *(`DDR4_A1`, `DDR4_B1`, vergrendelklemmen en asymmetrisch nokje)*.
- **Stap 3.8 — Moederbord — Uitbreidingsslots (PCIe), GPU & M.2** *(iGPU/APU vs. aparte GPU, `PCIEX16`, `PCIEX1_1`, `PCIEX1_2`, `M2A_CPU` en M.2-busjes `42 / 60 / 80`)*.
- **Stap 3.9 — Moederbord — Chipset & SATA III opslagpoorten** *(`AMD A520 Chipset` en `SATA3 0..3`)*.
- **Stap 3.10 — Moederbord — BIOS, CMOS-batterij & hoofd-IC's** *(`M_BIOS`, `CR2032`, `iTE IT8688E` Super I/O, `Realtek RTL8111H` LAN en `Realtek` HD Audio-codec)*.
- **Stap 3.11 — Moederbord — Interne pinheaders onderaan** *(alle 12 headers: `F_AUDIO`, `D_LED1`, `LED_C`, `TPM`, `COM`, `F_USB2`, `F_USB1`, `SPEAKER`, `CI`, `CLR_CMOS`, `F_PANEL`, `F_U32`)*.
- **Stap 3.12 — Werkgeheugen (RAM): typeplaatje, SPD/XMP & inkeping** *(model & capaciteit, JEDEC SPD vs. XMP, BGA DRAM-chips, 288-pin contactvingers en asymmetrische DDR4-inkeping)*.
- **Stap 3.13 — Opslagschijf (SSD): vormfactoren, SATA III & typeplaatje** *(vormfactoren-vergelijking M.2 / 2,5" SSD / 3,5" HDD + alle 6 details van `intenso-top-ssd-128gb`)*.
- **Stap 3.14 — Alle kabels & aansluitingen (overzicht)** *(interactieve `cable-catalog` met alle 12 interne en 3 externe kabels in de open behuizing, incl. klik-om-in-te-zoomen in 3D)*.
- **Stap 3.15 — Inventarisatie & foto's voor je verslag** *(interactieve `assignment-summary`-widget met `localStorage`-voortgang: 1. Labo-fotocheck vóór herassemblage voor alle 7 verplichte foto's en 2. Verslag- & datasheetchecklist per onderdeel, telkens met directe 3D-sprongknop naar de bijhorende stap)*.

### Fase 4 — Assemblage (`4. Assemblage`, 13 stappen)
- **Stap 4.1 — Voeding (PSU) terugplaatsen in de voedingstunnel** *(inschuiven + 4× #6-32)*.
- **Stap 4.2 — Moederbord terugplaatsen op de afstandsbusjes** *(uitlijnen + 6× M3)*.
- **Stap 4.3 — Opslagschijf (SSD) terugplaatsen** *(plaatsen + beugelvijs)*.
- **Stap 4.4 — Werkgeheugen (RAM) recht omlaag plaatsen in `DDR4_A1`** *(klemmen open → recht plaatsen → dichtklikken)*.
- **Stap 4.5 — Hoofdvoeding (`ATX 20+4-pin`) samenklikken (`▶◀`) & aansluiten.**
- **Stap 4.6 — CPU-voeding (`ATX_12V 8-pin`) aansluiten** *(met 3D-callout)*.
- **Stap 4.7 — SATA-voedingskabel (15-pin) aansluiten op de SSD.**
- **Stap 4.8 — SATA-datakabel (7-pin, rood) aansluiten tussen SSD en `SATA3 0`.**
- **Stap 4.9 — Achterste kastventilator (`SYS_FAN1`) aansluiten & controle `CPU_FAN`** *(met 3D-callout)*.
- **Stap 4.10 — Front-panel jumper-draadjes (`F_PANEL`) één voor één aansluiten:** Eigen stap met het officiële 2×5 pinout-schema (`pinout-diagram` widget) en polariteitswaarschuwing (`+`/`-`).
- **Stap 4.11 — Front USB 3.0 kabel (`F_U32`, 19-pin) aansluiten.**
- **Stap 4.12 — Front Audio kabel (`F_AUDIO`) aansluiten.**
- **Stap 4.13 — STOP — Controle door de lector:** Rode STOP-kaart + 4-punts zelfcheck vóór Fase 5.

### Fase 5 — Opstarttest (POST) & Foutopsporing (7 stappen)
- **Stap 5.1 — Linker metalen zijpaneel terugplaatsen & 2 duimschroeven vastdraaien (`turn-fastener`).**
- **Stap 5.2 — Rechter metalen zijpaneel terugplaatsen & 2 duimschroeven vastdraaien (`turn-fastener`).**
- **Stap 5.3 — Beeldscherm aansluiten (HDMI-kabel).**
- **Stap 5.4 — Toetsenbord aansluiten (USB-kabel).**
- **Stap 5.5 — Netspanning aansluiten & voedingsschakelaar (`0 → 1`).**
- **Stap 5.6 — PC opstarten (aan/uit-knop) & POST-opstarttest** *(terugverwijzing naar nulmeting `Stap 1.5`)*.
- **Stap 5.7 — Foutopsporing: biepcodes & meest voorkomende fouten** *(incl. `POWER SW` jumper op `F_PANEL`)*.
