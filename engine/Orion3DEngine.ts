import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { createConnectorVisual, createFlatRibbonGeometry } from './CableBuilder';
import { MonitorScreenRenderer } from './MonitorScreenRenderer';
import { WalkthroughPlayer, type WalkthroughHost } from './WalkthroughPlayer';
import type {
  AppMode,
  AssemblyDefinition,
  AssemblyInstanceDef,
  CableDef,
  CameraPresetDef,
  CpuDemoPose,
  EngineSnapshot,
  FeedbackLevel,
  FeedbackMessage,
  GlossaryDefinition,
  GlossaryEntry,
  LayoutMode,
  MonitorScreenState,
  MountRef,
  PartDefinition,
  PartInspectDetail,
  PartInspectPoint,
  PostCheckItem,
  ResolvedWalkthroughState,
  WalkthroughAction,
  WalkthroughCameraTarget,
  WalkthroughDefinition,
  WalkthroughFaultItem,
  WalkthroughHighlightTarget
} from './types';

interface InstanceRuntime {
  def: AssemblyInstanceDef;
  partDef: PartDefinition;
  root: THREE.Group;
  nodesByName: Map<string, THREE.Object3D>;
  localSize: THREE.Vector3;
  state: 'installed' | 'tray';
  mountedOn: MountRef | null;
  mountedRotationDeg: number;
}

interface LatchRuntime {
  key: string;
  instanceId: string;
  mountNode: string;
  label: string;
  latchObjects: THREE.Object3D[];
  isOpen: boolean;
  currentAngle: number;
  targetAngle: number;
}

interface CableRuntime {
  def: CableDef;
  group: THREE.Group;
  tubeMesh: THREE.Mesh;
  fromPlugGroup: THREE.Group | null;
  fromPlugExitZ: number;
  toPlugGroup: THREE.Group;
  toPlugExitZ: number;
  splitPartGroup: THREE.Group | null;
  setSplitJoined: ((joined: boolean) => void) | null;
  splitJoined: boolean;
  fromConnected: boolean;
  toConnected: boolean;
  connected: boolean;
  connectedInstanceId: string | null;
  connectedNode: string | null;
  fromPlugOverridePos?: THREE.Vector3 | null;
  fromPlugOverrideQuat?: THREE.Quaternion | null;
  toPlugOverridePos?: THREE.Vector3 | null;
  toPlugOverrideQuat?: THREE.Quaternion | null;
}

interface InspectTargetRuntime {
  key: string;
  instanceId: string;
  point: PartInspectPoint;
  detail: PartInspectDetail;
  meshes: THREE.Mesh[];
}

interface ActiveTween {
  object: THREE.Object3D;
  startPos: THREE.Vector3;
  endPos: THREE.Vector3;
  startQuat: THREE.Quaternion;
  endQuat: THREE.Quaternion;
  elapsed: number;
  duration: number;
  onUpdate?: (t: number) => void;
  onComplete?: () => void;
}

interface CameraTween {
  startPos: THREE.Vector3;
  endPos: THREE.Vector3;
  startTarget: THREE.Vector3;
  endTarget: THREE.Vector3;
  elapsed: number;
  duration: number;
  isZoom?: boolean;
}

export interface ProjectedOverlay {
  id: string;
  kind: 'inspect' | 'inspect-detail' | 'mount-target' | 'port-target' | 'demo-callout';
  label: string;
  index?: number;
  color?: string;
  x: number;
  y: number;
  visible: boolean;
  active?: boolean;
  onClick: () => void;
}

type SnapshotListener = (snapshot: EngineSnapshot) => void;
type OverlayListener = (overlays: ProjectedOverlay[]) => void;

export class Orion3DEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private loader = new GLTFLoader();
  private raycaster = new THREE.Raycaster();
  private pointerDownPos = new THREE.Vector2();
  private clock = new THREE.Clock();

  private assembly!: AssemblyDefinition;
  private instances = new Map<string, InstanceRuntime>();
  private slotToInstanceId = new Map<string, string>();
  private latches = new Map<string, LatchRuntime>();
  private cables = new Map<string, CableRuntime>();
  private safetyStates = new Map<string, boolean>();
  private inspectTargets = new Map<string, InspectTargetRuntime>();
  private meshToInspectTargetKey = new Map<THREE.Mesh, string>();
  private hoveredDetailKey: string | null = null;
  private activeHighlightOriginals = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
  private activeHighlightClones: THREE.Material[] = [];

  private screenRenderer = new MonitorScreenRenderer();
  private walkthroughPlayer: WalkthroughPlayer | null = null;
  private glossaryEntries: GlossaryEntry[] = [];
  private userMovedCameraInStep = false;
  private demoActiveHighlights: WalkthroughHighlightTarget[] = [];
  private demoHighlightedCableId: string | null = null;
  private touchedFasteners = new Map<
    string,
    { slot: string; node: string; axis: [number, number, number]; distance: number }
  >();
  private currentCpuDemoPose: CpuDemoPose = 'assembled';
  private activePressPulse: THREE.Mesh | null = null;

  private mode: AppMode = 'inspect';
  private inspectLayout: LayoutMode = 'workbench';
  private practiceScenario: LayoutMode = 'workbench';
  private inspectHiddenPanels = new Set<string>();
  private isolatedInstanceId: string | null = null;
  private showHotspots = false;
  private activeInspectKey: string | null = null;
  private activeDetailId: string | null = null;

  private selectedPartId: string | null = null;
  private selectedCableId: string | null = null;
  private heldRotationDeg = 0;
  private hoveredMountKey: string | null = null;

  private ghostGroup: THREE.Group | null = null;
  private targetRingsGroup = new THREE.Group();
  private workbenchGroup = new THREE.Group();
  private tweens: ActiveTween[] = [];
  private cameraTween: CameraTween | null = null;
  private continuousZoomDir: -1 | 0 | 1 = 0;

  private lastFeedback: FeedbackMessage | null = null;
  private postResult: { ok: boolean; items: PostCheckItem[] } | null = null;

  private snapshotListeners = new Set<SnapshotListener>();
  private overlayListeners = new Set<OverlayListener>();
  private rafId = 0;
  private resizeObserver: ResizeObserver;

  constructor(container: HTMLElement) {
    this.container = container;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xeef2f7);

    const w = Math.max(container.clientWidth, 320);
    const h = Math.max(container.clientHeight, 240);
    this.camera = new THREE.PerspectiveCamera(42, w / h, 0.005, 14);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.maxPolarAngle = Math.PI * 0.96;
    this.controls.addEventListener('start', () => {
      // Zodra de gebruiker zelf draait of zoomt, krijgt die altijd voorrang op lopende cameratweens
      this.continuousZoomDir = 0;
      if (this.cameraTween) {
        this.cameraTween = null;
      }
      if (this.mode === 'demo') {
        this.userMovedCameraInStep = true;
      }
    });

    this.setupLightingAndWorkbench();
    this.scene.add(this.targetRingsGroup);

    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDown);
    this.renderer.domElement.addEventListener('pointerup', this.onPointerUp);
    this.renderer.domElement.addEventListener('pointermove', this.onPointerMove);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.animate();
  }

  private setupLightingAndWorkbench(): void {
    const hemi = new THREE.HemisphereLight(0xffffff, 0x8ea0b5, 1.38);
    hemi.position.set(0, 1, 0);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfffcf5, 1.75);
    key.position.set(0.65, 1.15, 0.75);
    this.scene.add(key);

    const fill = new THREE.DirectionalLight(0xd9e8ff, 0.9);
    fill.position.set(-0.75, 0.65, -0.55);
    this.scene.add(fill);

    const rim = new THREE.DirectionalLight(0xffffff, 0.55);
    rim.position.set(0.15, -0.35, -0.75);
    this.scene.add(rim);

    // Ruime labotafel onder de opstelling (ook breed genoeg voor monitor + toetsenbord in Demo-modus)
    const matGeo = new THREE.PlaneGeometry(2.60, 1.44);
    const matMaterial = new THREE.MeshStandardMaterial({
      color: 0xd9e1ec,
      roughness: 0.92,
      metalness: 0.02
    });
    const bench = new THREE.Mesh(matGeo, matMaterial);
    bench.rotation.x = -Math.PI / 2;
    bench.position.set(-0.24, -0.0025, 0.02);
    bench.name = '__workbench';
    this.workbenchGroup.add(bench);

    const grid = new THREE.GridHelper(2.50, 52, 0xb8c5d6, 0xcbd5e2);
    grid.position.set(-0.24, -0.002, 0.02);
    grid.scale.set(1, 1, 0.58);
    this.workbenchGroup.add(grid);
    this.scene.add(this.workbenchGroup);
  }

  public onSnapshot(listener: SnapshotListener): () => void {
    this.snapshotListeners.add(listener);
    if (this.assembly) listener(this.getSnapshot());
    return () => this.snapshotListeners.delete(listener);
  }

  public onOverlays(listener: OverlayListener): () => void {
    this.overlayListeners.add(listener);
    return () => this.overlayListeners.delete(listener);
  }

  private getActiveLayout(): LayoutMode {
    if (this.mode === 'demo') return 'case';
    return this.mode === 'inspect' ? this.inspectLayout : this.practiceScenario;
  }

  private isInstanceAllowedInMode(def: AssemblyInstanceDef, mode: AppMode = this.mode): boolean {
    if (!def.modes || def.modes.length === 0) return true;
    return def.modes.includes(mode);
  }

  private isCableAllowedInMode(def: CableDef, mode: AppMode = this.mode): boolean {
    if (!def.modes || def.modes.length === 0) return true;
    return def.modes.includes(mode);
  }

  private getInstanceBySlot(slot: string): InstanceRuntime | undefined {
    const id = this.slotToInstanceId.get(slot) || slot;
    return this.instances.get(id);
  }

  private getActiveCameraPreset(): CameraPresetDef {
    const layout = this.getActiveLayout();
    if (layout === 'workbench' && this.assembly.workbenchCamera) {
      return this.assembly.workbenchCamera;
    }
    return this.assembly.camera;
  }

  private isInstanceRemovableInCurrentMode(rt: InstanceRuntime): boolean {
    if (rt.def.role !== 'removable') return false;
    if (this.mode === 'practice' && this.practiceScenario === 'workbench') {
      return rt.def.workbenchRole === 'removable';
    }
    return true;
  }

  private getBlockingLabels(blockedBy?: string[]): string[] {
    if (!blockedBy || blockedBy.length === 0) return [];
    if (this.getActiveLayout() !== 'case') return [];
    const labels: string[] = [];
    for (const blockerId of blockedBy) {
      const b = this.instances.get(blockerId);
      if (b && b.state === 'installed' && b.root.visible) {
        labels.push(b.def.label || b.partDef.shortName || b.partDef.name);
      }
    }
    return labels;
  }

  private isCableAvailable(rt: CableRuntime): boolean {
    if (!this.isCableAllowedInMode(rt.def)) return false;
    const layout = this.getActiveLayout();
    if (this.mode === 'demo') return true;
    if (this.mode === 'inspect') {
      if (layout === 'workbench') {
        return rt.def.from.instanceId === rt.def.to.instanceId;
      }
      return true;
    }
    if (layout === 'workbench') return true;
    // In Volledige PC-kast oefenmodus: vaste bronkabels zijn pas beschikbaar zodra het brononderdeel gemonteerd is
    const fromInst = this.instances.get(rt.def.from.instanceId);
    const toInst = this.instances.get(rt.def.to.instanceId);
    if (rt.def.from.fixed) {
      return Boolean(fromInst && fromInst.state === 'installed');
    }
    // Losse tweezijdige kabel (bv. SATA III data): beschikbaar zodra minstens één uiteinde gemonteerd is
    return Boolean((fromInst && fromInst.state === 'installed') || (toInst && toInst.state === 'installed'));
  }

  public async loadAssembly(assemblyUrl: string): Promise<void> {
    const resp = await fetch(assemblyUrl);
    if (!resp.ok) throw new Error(`Kan opstelling niet laden: ${assemblyUrl} (${resp.status})`);
    this.assembly = (await resp.json()) as AssemblyDefinition;

    for (const sc of this.assembly.safetyChecks || []) {
      this.safetyStates.set(sc.id, sc.initialSafe);
    }

    // Laad alle instanties
    for (const instDef of this.assembly.instances) {
      const partBase = `./library/${instDef.part}`;
      const partResp = await fetch(`${partBase}/part.json`);
      if (!partResp.ok) throw new Error(`Kan onderdeel niet laden: ${partBase}/part.json`);
      const partDef = (await partResp.json()) as PartDefinition;

      const gltf = await this.loader.loadAsync(`${partBase}/${partDef.model}`);
      const root = new THREE.Group();
      root.name = `instance_${instDef.id}`;
      root.add(gltf.scene);

      const localBox = new THREE.Box3().setFromObject(gltf.scene);
      const localSize = localBox.getSize(new THREE.Vector3());

      const nodesByName = new Map<string, THREE.Object3D>();
      root.traverse((obj) => {
        if (obj.name) nodesByName.set(obj.name, obj);
        obj.userData.instanceId = instDef.id;
      });

      const rt: InstanceRuntime = {
        def: instDef,
        partDef,
        root,
        nodesByName,
        localSize,
        state: instDef.initialState,
        mountedOn: instDef.initialMount || null,
        mountedRotationDeg: 0
      };
      this.instances.set(instDef.id, rt);
      this.slotToInstanceId.set(instDef.slot || instDef.id, instDef.id);
      this.scene.add(root);

      // Registreer vergrendelklemmen (latches)
      for (const prov of partDef.provides || []) {
        if (prov.kind === 'mount' && prov.latchNodes && prov.latchNodes.length > 0) {
          const latchObjects = prov.latchNodes
            .map((name) => nodesByName.get(name))
            .filter((o): o is THREE.Object3D => Boolean(o));
          const key = `${instDef.id}:${prov.node}`;
          for (const lo of latchObjects) {
            lo.traverse((child) => {
              child.userData.latchKey = key;
            });
          }
          this.latches.set(key, {
            key,
            instanceId: instDef.id,
            mountNode: prov.node,
            label: prov.label,
            latchObjects,
            isOpen: false,
            currentAngle: 0,
            targetAngle: 0
          });
        }
      }
    }

    // Bouw kabels (worden gepositioneerd door applyActiveModeAndLayout)
    for (const cableDef of this.assembly.cables || []) {
      const cableRt = this.createCableRuntime(cableDef);
      this.cables.set(cableDef.id, cableRt);
      this.scene.add(cableRt.group);
    }

    // Registreer alle directe 3D-klikdoelen
    this.buildInspectHitTargets();

    // Laad optionele walkthrough.json voor Demo-modus en glossary.json voor begrippenlijst
    const baseDir = assemblyUrl.slice(0, assemblyUrl.lastIndexOf('/') + 1);
    if (this.assembly.walkthrough) {
      const wtResp = await fetch(`${baseDir}${this.assembly.walkthrough}`);
      if (wtResp.ok) {
        const wtDef = (await wtResp.json()) as WalkthroughDefinition;
        this.walkthroughPlayer = new WalkthroughPlayer(wtDef, this.createWalkthroughHost());
      }
    }
    if (this.assembly.glossary) {
      const glResp = await fetch(`${baseDir}${this.assembly.glossary}`);
      if (glResp.ok) {
        const glDef = (await glResp.json()) as GlossaryDefinition;
        this.glossaryEntries = glDef.entries || [];
      }
    }

    // Start rechtstreeks in de begeleide 3D-walkthrough wanneer een walkthrough.json aanwezig is
    this.inspectLayout = this.assembly.workbenchCamera ? 'workbench' : 'case';
    this.practiceScenario = this.assembly.workbenchCamera ? 'workbench' : 'case';

    if (this.walkthroughPlayer) {
      this.mode = 'demo';
      this.controls.minDistance = 0.05;
      this.controls.maxDistance = 3.2;
      this.walkthroughPlayer.start(0);
      this.emitSnapshot();
      return;
    }

    // Fallback voor opstellingen zonder walkthrough.json
    this.mode = 'inspect';
    this.applyActiveModeAndLayout(true);

    const cam = this.getActiveCameraPreset();
    this.controls.minDistance = cam.minDistance ?? 0.06;
    this.controls.maxDistance = cam.maxDistance ?? 2.4;
    this.camera.position.set(...cam.position);
    this.controls.target.set(...cam.target);
    this.controls.update();

    this.setFeedback(
      'info',
      'Welkom in Orion3D',
      'Klik op een component of aansluiting voor een close-up en technische uitleg.'
    );
    this.emitSnapshot();
  }

  private applyPose(root: THREE.Object3D, pos?: [number, number, number], rotDeg?: [number, number, number]): void {
    const p = pos || [0, 0, 0];
    const r = rotDeg || [0, 0, 0];
    root.position.set(p[0], p[1], p[2]);
    root.rotation.set(
      THREE.MathUtils.degToRad(r[0]),
      THREE.MathUtils.degToRad(r[1]),
      THREE.MathUtils.degToRad(r[2])
    );
  }

  private applyActiveModeAndLayout(resetCableStates = true): void {
    this.tweens = [];
    this.clearSelection();
    this.postResult = null;
    this.isolatedInstanceId = null;
    this.demoActiveHighlights = [];
    this.applyCpuDemoPoseImmediate('assembled');
    this.setSwitchState('psu', 'io_switch_paddle', this.safetyStates.get('mains-power') ? 'off' : 'on', true);
    this.setLedState('case', 'case_front_io_power_led', this.safetyStates.get('mains-power') ? 'off' : 'on');
    this.clearPressPulse();

    const layout = this.getActiveLayout();

    // Reset klemmen dicht
    for (const latch of this.latches.values()) {
      latch.isOpen = false;
      latch.targetAngle = 0;
      latch.currentAngle = 0;
      for (const obj of latch.latchObjects) {
        obj.rotation.x = 0;
      }
    }

    if (layout === 'workbench') {
      // Alle componenten naast elkaar op de werkbank (in Verkennen ook RAM zichtbaar; in Oefenen RAM op werktafel/tray)
      for (const rt of this.instances.values()) {
        if (!this.isInstanceAllowedInMode(rt.def)) {
          rt.state = 'tray';
          rt.mountedOn = null;
          rt.root.visible = false;
          continue;
        }
        if (this.mode === 'practice' && rt.def.workbenchRole === 'removable') {
          rt.state = 'tray';
          rt.mountedOn = null;
          rt.mountedRotationDeg = 0;
          rt.root.visible = false;
        } else {
          rt.state = 'installed';
          rt.mountedOn = null;
          rt.mountedRotationDeg = 0;
          if (rt.def.workbenchPose) {
            this.applyPose(rt.root, rt.def.workbenchPose.position, rt.def.workbenchPose.rotationDeg);
          } else {
            this.applyPose(rt.root, rt.def.position, rt.def.rotationDeg);
          }
          rt.root.visible = true;
        }
      }
    } else {
      // Volledige PC-kast layout: basis + gemonteerde onderdelen in volgorde (eerst base, dan mounts op base, dan sub-mounts)
      for (const rt of this.instances.values()) {
        if (!this.isInstanceAllowedInMode(rt.def)) {
          rt.state = 'tray';
          rt.mountedOn = null;
          rt.root.visible = false;
          continue;
        }
        if (rt.def.role === 'base') {
          rt.state = 'installed';
          rt.mountedOn = null;
          rt.mountedRotationDeg = 0;
          this.applyPose(rt.root, rt.def.position, rt.def.rotationDeg);
          rt.root.visible = true;
        } else if (this.mode === 'inspect') {
          // In Verkennen (Gemonteerd in kast): alles netjes gemonteerd in de kast; zijpanelen optioneel open/dicht
          const mount = rt.def.initialMount || rt.def.allowedMounts?.[0] || null;
          rt.mountedOn = mount;
          rt.mountedRotationDeg = 0;
          const hiddenPanel = this.inspectHiddenPanels.has(rt.def.id);
          rt.state = hiddenPanel ? 'tray' : 'installed';
          rt.root.visible = !hiddenPanel;
        } else {
          // In Oefenen (Volledige PC-kast): gebruik initialState & initialMount
          rt.state = rt.def.initialState;
          rt.mountedOn = rt.def.initialState === 'installed' ? rt.def.initialMount || rt.def.allowedMounts?.[0] || null : null;
          rt.mountedRotationDeg = 0;
          rt.root.visible = rt.state === 'installed';
        }
      }

      // Snap alle gemonteerde instanties in 2 passen (zodat RAM op moederbord correct meebeweegt!)
      for (let pass = 0; pass < 2; pass++) {
        this.scene.updateMatrixWorld(true);
        for (const rt of this.instances.values()) {
          if (rt.def.role !== 'base' && rt.state === 'installed' && rt.mountedOn) {
            const parent = this.instances.get(rt.mountedOn.instanceId);
            if (parent && parent.state === 'installed') {
              this.snapInstanceImmediate(rt, rt.mountedOn, rt.mountedRotationDeg);
            }
          }
        }
      }
    }

    this.scene.updateMatrixWorld(true);

    // Kabels bijwerken voor de actieve modus en layout
    for (const cable of this.cables.values()) {
      cable.fromPlugOverridePos = null;
      cable.fromPlugOverrideQuat = null;
      cable.toPlugOverridePos = null;
      cable.toPlugOverrideQuat = null;
      if (resetCableStates) {
        if (this.mode === 'inspect') {
          const connectInInspect = layout === 'case' || cable.def.from.instanceId === cable.def.to.instanceId;
          cable.fromConnected = connectInInspect;
          cable.toConnected = connectInInspect;
          cable.connected = connectInInspect;
          cable.connectedInstanceId = connectInInspect ? cable.def.to.instanceId : null;
          cable.connectedNode = connectInInspect ? cable.def.to.node : null;
          cable.splitJoined = true;
        } else {
          cable.fromConnected = cable.def.from.fixed ? true : cable.def.initialConnected;
          cable.toConnected = cable.def.initialConnected;
          cable.connected = cable.fromConnected && cable.toConnected;
          cable.connectedInstanceId = cable.toConnected ? cable.def.to.instanceId : null;
          cable.connectedNode = cable.toConnected ? cable.def.to.node : null;
          cable.splitJoined = cable.def.splitConnector ? cable.def.splitConnector.initialJoined : true;
        }
        cable.setSplitJoined?.(cable.splitJoined);
      }
      cable.group.visible = this.isCableAvailable(cable);
      if (cable.group.visible) {
        this.rebuildCableGeometry(cable);
      }
    }

    const cam = this.getActiveCameraPreset();
    this.controls.minDistance = cam.minDistance ?? 0.06;
    this.controls.maxDistance = cam.maxDistance ?? 2.4;
  }

  private buildInspectHitTargets(): void {
    this.inspectTargets.clear();
    this.meshToInspectTargetKey.clear();

    const collectMeshes = (obj: THREE.Object3D): THREE.Mesh[] => {
      const list: THREE.Mesh[] = [];
      obj.traverse((child) => {
        if (child instanceof THREE.Mesh) list.push(child);
      });
      return list;
    };

    const wrapperPrefixRe = /^(hdr|slot|io|grp|ic|chipset|led|cpu)_/;
    const pending: Array<{
      key: string;
      instanceId: string;
      point: PartInspectPoint;
      detail: PartInspectDetail;
      candidateMeshes: THREE.Mesh[];
    }> = [];

    for (const [instId, rt] of this.instances.entries()) {
      for (const point of rt.partDef.inspectPoints || []) {
        for (const detail of point.details || []) {
          const meshSet = new Set<THREE.Mesh>();

          if (detail.hitNodes && detail.hitNodes.length > 0) {
            for (const hn of detail.hitNodes) {
              const obj = rt.nodesByName.get(hn);
              if (obj) {
                for (const m of collectMeshes(obj)) meshSet.add(m);
              }
            }
          } else {
            const nodeObj = rt.nodesByName.get(detail.node);
            if (nodeObj) {
              const directMeshes = collectMeshes(nodeObj);
              if (directMeshes.length > 0) {
                for (const m of directMeshes) meshSet.add(m);
              } else if (nodeObj.parent && wrapperPrefixRe.test(nodeObj.parent.name)) {
                for (const m of collectMeshes(nodeObj.parent)) meshSet.add(m);
              }
            }
          }

          for (const cable of this.cables.values()) {
            if (cable.def.from.fixed && cable.def.from.instanceId === instId && cable.def.from.node === detail.node) {
              meshSet.add(cable.tubeMesh);
              for (const m of collectMeshes(cable.toPlugGroup)) meshSet.add(m);
            }
          }

          pending.push({
            key: `${instId}:${point.id}:${detail.id}`,
            instanceId: instId,
            point,
            detail,
            candidateMeshes: [...meshSet]
          });
        }
      }
    }

    pending.sort((a, b) => b.candidateMeshes.length - a.candidateMeshes.length);

    for (const item of pending) {
      for (const m of item.candidateMeshes) {
        this.meshToInspectTargetKey.set(m, item.key);
      }
      this.inspectTargets.set(item.key, {
        key: item.key,
        instanceId: item.instanceId,
        point: item.point,
        detail: item.detail,
        meshes: []
      });
    }

    for (const [mesh, key] of this.meshToInspectTargetKey.entries()) {
      this.inspectTargets.get(key)?.meshes.push(mesh);
    }
  }

  private clearInspectHighlights(): void {
    for (const [mesh, origMat] of this.activeHighlightOriginals.entries()) {
      mesh.material = origMat;
    }
    this.activeHighlightOriginals.clear();
    for (const clone of this.activeHighlightClones) {
      clone.dispose();
    }
    this.activeHighlightClones = [];
  }

  private updateInspectHighlights(): void {
    this.clearInspectHighlights();

    const applyMeshes = (meshes: THREE.Mesh[], hexColor: number, intensity: number) => {
      const cloneMat = (mat: THREE.Material): THREE.Material => {
        const c = mat.clone();
        if (c instanceof THREE.MeshStandardMaterial) {
          c.emissive = new THREE.Color(hexColor);
          c.emissiveIntensity = intensity;
        }
        this.activeHighlightClones.push(c);
        return c;
      };

      for (const mesh of meshes) {
        if (this.activeHighlightOriginals.has(mesh)) continue;
        this.activeHighlightOriginals.set(mesh, mesh.material);
        mesh.material = Array.isArray(mesh.material)
          ? mesh.material.map(cloneMat)
          : cloneMat(mesh.material);
      }
    };

    if (this.mode === 'demo') {
      for (const hl of this.demoActiveHighlights) {
        const hex = hl.color ? new THREE.Color(hl.color).getHex() : 0x2563eb;
        if (hl.cableId) {
          const cable = this.cables.get(hl.cableId);
          if (!cable || !cable.group.visible) continue;
          const meshes: THREE.Mesh[] = [];
          cable.group.traverse((child) => {
            if (child instanceof THREE.Mesh) meshes.push(child);
          });
          applyMeshes(meshes, hex, 0.45);
          continue;
        }
        const inst = this.getInstanceBySlot(hl.slot);
        if (!inst || !inst.root.visible) continue;
        if (hl.inspectPointId && hl.detailId) {
          const target = this.inspectTargets.get(`${inst.def.id}:${hl.inspectPointId}:${hl.detailId}`);
          if (target) applyMeshes(target.meshes, hex, 0.52);
        } else if (hl.inspectPointId) {
          const meshes: THREE.Mesh[] = [];
          const ip = inst.partDef.inspectPoints?.find((p) => p.id === hl.inspectPointId);
          if (ip?.details) {
            for (const d of ip.details) {
              const target = this.inspectTargets.get(`${inst.def.id}:${hl.inspectPointId}:${d.id}`);
              if (target) meshes.push(...target.meshes);
            }
          }
          if (meshes.length > 0) {
            applyMeshes(meshes, hex, 0.44);
          } else {
            const nodeObj = ip ? inst.nodesByName.get(ip.node) : undefined;
            nodeObj?.traverse((child) => {
              if (child instanceof THREE.Mesh) meshes.push(child);
            });
            if (meshes.length > 0) applyMeshes(meshes, hex, 0.44);
          }
        } else if (hl.nodes && hl.nodes.length > 0) {
          const meshes: THREE.Mesh[] = [];
          for (const n of hl.nodes) {
            const obj = inst.nodesByName.get(n);
            obj?.traverse((child) => {
              if (child instanceof THREE.Mesh) meshes.push(child);
            });
          }
          applyMeshes(meshes, hex, 0.55);
        } else {
          // Hele onderdeel oplichten (bv. RAM, SSD, scherm, toetsenbord, voeding)
          const meshes: THREE.Mesh[] = [];
          inst.root.traverse((child) => {
            if (child instanceof THREE.Mesh) meshes.push(child);
          });
          applyMeshes(meshes, hex, 0.34);
        }
      }
      if (this.demoHighlightedCableId) {
        const cable = this.cables.get(this.demoHighlightedCableId);
        if (cable && cable.group.visible) {
          const cableMeshes: THREE.Mesh[] = [];
          cable.group.traverse((child) => {
            if (child instanceof THREE.Mesh) cableMeshes.push(child);
          });
          applyMeshes(cableMeshes, 0x2563eb, 0.58);
        }
      }
      if (this.hoveredDetailKey) {
        const hoverTarget = this.inspectTargets.get(this.hoveredDetailKey);
        if (hoverTarget) {
          applyMeshes(hoverTarget.meshes, 0x38bdf8, 0.36);
        }
      }
      return;
    }

    if (this.mode !== 'inspect') return;

    const activeKey =
      this.activeInspectKey && this.activeDetailId ? `${this.activeInspectKey}:${this.activeDetailId}` : null;

    const applyToKey = (key: string | null, hexColor: number, intensity: number) => {
      if (!key) return;
      const target = this.inspectTargets.get(key);
      if (!target) return;
      applyMeshes(target.meshes, hexColor, intensity);
    };

    applyToKey(activeKey, 0x2563eb, 0.48);
    if (this.hoveredDetailKey && this.hoveredDetailKey !== activeKey) {
      applyToKey(this.hoveredDetailKey, 0x38bdf8, 0.36);
    }
  }

  private createCableRuntime(def: CableDef): CableRuntime {
    const group = new THREE.Group();
    group.name = `cable_${def.id}`;

    const tubeMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(def.color),
      roughness: def.profile === 'flat' ? 0.52 : 0.65,
      metalness: 0.06
    });
    const tubeMesh = new THREE.Mesh(new THREE.BufferGeometry(), tubeMat);
    tubeMesh.userData.cableId = def.id;
    group.add(tubeMesh);

    const toSpec = createConnectorVisual(def.interface, def.id);
    group.add(toSpec.group);

    let fromPlugGroup: THREE.Group | null = null;
    let fromPlugExitZ = 0;
    if (!def.from.fixed) {
      const fromSpec = createConnectorVisual(def.interface, def.id);
      fromPlugGroup = fromSpec.group;
      fromPlugExitZ = fromSpec.cableExitLocalZ;
      group.add(fromPlugGroup);
    }

    const fromConnected = def.from.fixed ? true : def.initialConnected;
    const toConnected = def.initialConnected;
    const splitJoined = def.splitConnector ? def.splitConnector.initialJoined : true;
    toSpec.setSplitJoined?.(splitJoined);

    return {
      def,
      group,
      tubeMesh,
      fromPlugGroup,
      fromPlugExitZ,
      toPlugGroup: toSpec.group,
      toPlugExitZ: toSpec.cableExitLocalZ,
      splitPartGroup: toSpec.splitPartGroup || null,
      setSplitJoined: toSpec.setSplitJoined || null,
      splitJoined,
      fromConnected,
      toConnected,
      connected: fromConnected && toConnected,
      connectedInstanceId: toConnected ? def.to.instanceId : null,
      connectedNode: toConnected ? def.to.node : null
    };
  }

  private getNodeWorldPosition(instanceId: string, nodeName: string): THREE.Vector3 {
    const inst = this.instances.get(instanceId);
    const node = inst?.nodesByName.get(nodeName);
    const pos = new THREE.Vector3();
    if (node) {
      node.updateWorldMatrix(true, false);
      node.getWorldPosition(pos);
    }
    return pos;
  }

  private getInstanceWorldQuaternion(instanceId: string): THREE.Quaternion {
    const inst = this.instances.get(instanceId);
    const q = new THREE.Quaternion();
    if (inst) {
      inst.root.updateWorldMatrix(true, false);
      inst.root.getWorldQuaternion(q);
    }
    return q;
  }

  /**
   * Transformeert een lokale stekkerrotatie (t.o.v. de doelinstantie) naar wereldcoördinaten.
   * Zo blijft elke stekker automatisch exact haaks/vlak op zowel een plat moederbord/SSD (werkbank)
   * als een verticaal gemonteerd moederbord/SSD (in de Sharkoon S1000 kast)!
   */
  private applyPlugTransform(
    plug: THREE.Group,
    instanceId: string,
    pos: THREE.Vector3,
    localRotDeg?: [number, number, number]
  ): void {
    plug.position.copy(pos);
    const r = localRotDeg || [-90, 0, 0];
    const localQuat = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(
        THREE.MathUtils.degToRad(r[0]),
        THREE.MathUtils.degToRad(r[1]),
        THREE.MathUtils.degToRad(r[2]),
        'XYZ'
      )
    );
    const instQuat = this.getInstanceWorldQuaternion(instanceId);
    plug.quaternion.copy(instQuat).multiply(localQuat);
  }

  private getWorldLeadOffset(instanceId: string, localOffset?: [number, number, number]): THREE.Vector3 | null {
    if (!localOffset) return null;
    const instQuat = this.getInstanceWorldQuaternion(instanceId);
    return new THREE.Vector3(...localOffset).applyQuaternion(instQuat);
  }

  private getPlugCableExitWorld(plug: THREE.Group, exitLocalZ: number): THREE.Vector3 {
    plug.updateMatrixWorld(true);
    return new THREE.Vector3(0, 0, exitLocalZ).applyMatrix4(plug.matrixWorld);
  }

  private getPlugWidthAxisWorld(plug: THREE.Group): THREE.Vector3 {
    plug.updateMatrixWorld(true);
    return new THREE.Vector3(1, 0, 0)
      .applyQuaternion(plug.getWorldQuaternion(new THREE.Quaternion()))
      .normalize();
  }

  private rebuildCableGeometry(rt: CableRuntime): void {
    const points: THREE.Vector3[] = [];
    const { from, to } = rt.def;
    const layout = this.getActiveLayout();
    const isIntraPart = from.instanceId === to.instanceId;
    const route = layout === 'workbench' && rt.def.workbenchRoute ? rt.def.workbenchRoute : rt.def;

    // 1. Bepaal positie & oriëntatie van het 'from'-uiteinde
    let startExit: THREE.Vector3;
    let startLead: THREE.Vector3 | null = null;

    if (from.fixed) {
      startExit = this.getNodeWorldPosition(from.instanceId, from.node);
      const off = this.getWorldLeadOffset(from.instanceId, from.leadOffset);
      if (off) startLead = startExit.clone().add(off);
    } else if (rt.fromPlugOverridePos && rt.fromPlugOverrideQuat && rt.fromPlugGroup) {
      rt.fromPlugGroup.position.copy(rt.fromPlugOverridePos);
      rt.fromPlugGroup.quaternion.copy(rt.fromPlugOverrideQuat);
      startExit = this.getPlugCableExitWorld(rt.fromPlugGroup, rt.fromPlugExitZ);
    } else if (rt.fromConnected && rt.fromPlugGroup) {
      const fromPortPos = this.getNodeWorldPosition(from.instanceId, from.node);
      this.applyPlugTransform(rt.fromPlugGroup, from.instanceId, fromPortPos, from.plugRotationDeg || [0, 0, 0]);
      startExit = this.getPlugCableExitWorld(rt.fromPlugGroup, rt.fromPlugExitZ);
      const off = this.getWorldLeadOffset(from.instanceId, from.leadOffset);
      if (off) startLead = fromPortPos.clone().add(off);
    } else {
      const detStart = route.detachedStart
        ? new THREE.Vector3(...route.detachedStart)
        : this.getNodeWorldPosition(from.instanceId, from.node).add(new THREE.Vector3(0.05, 0.004, 0));
      const detAim =
        rt.toConnected && rt.connectedInstanceId && rt.connectedNode
          ? this.getNodeWorldPosition(rt.connectedInstanceId, rt.connectedNode)
          : route.detachedEnd
            ? new THREE.Vector3(...route.detachedEnd)
            : detStart.clone().add(new THREE.Vector3(0, 0, 0.09));
      const yaw = Math.atan2(detAim.x - detStart.x, detAim.z - detStart.z);
      if (rt.fromPlugGroup) {
        rt.fromPlugGroup.position.copy(detStart);
        rt.fromPlugGroup.rotation.set(0, yaw, 0);
        startExit = this.getPlugCableExitWorld(rt.fromPlugGroup, rt.fromPlugExitZ);
      } else {
        startExit = detStart.clone();
      }
    }

    // 2. Bepaal positie & oriëntatie van het 'to'-uiteinde
    let endExit: THREE.Vector3;
    let endLead: THREE.Vector3 | null = null;

    if (rt.toPlugOverridePos && rt.toPlugOverrideQuat) {
      rt.toPlugGroup.position.copy(rt.toPlugOverridePos);
      rt.toPlugGroup.quaternion.copy(rt.toPlugOverrideQuat);
      endExit = this.getPlugCableExitWorld(rt.toPlugGroup, rt.toPlugExitZ);
    } else if (rt.toConnected && rt.connectedInstanceId && rt.connectedNode) {
      const toPortPos = this.getNodeWorldPosition(rt.connectedInstanceId, rt.connectedNode);
      this.applyPlugTransform(rt.toPlugGroup, rt.connectedInstanceId, toPortPos, to.plugRotationDeg || [-90, 0, 0]);
      endExit = this.getPlugCableExitWorld(rt.toPlugGroup, rt.toPlugExitZ);
      const off = this.getWorldLeadOffset(rt.connectedInstanceId, to.leadOffset);
      if (off) endLead = toPortPos.clone().add(off);
    } else {
      let detEnd: THREE.Vector3;
      const isIsolatedFixed =
        Boolean(this.isolatedInstanceId) && this.isolatedInstanceId === from.instanceId && from.fixed;
      if (isIsolatedFixed) {
        // Laat bij geïsoleerde voeding de echte vaste kabelbundels netjes vooraan uit de kabeldoorvoer lopen
        const offByCable: Record<string, [number, number, number]> = {
          'cable-psu-atx24': [0.115, 0.012, 0.036],
          'cable-psu-atx12v': [0.12, 0.024, -0.014],
          'cable-psu-sata-power': [0.11, -0.018, 0.016]
        };
        const off = offByCable[rt.def.id] || [0.11, 0.0, 0.02];
        detEnd = startExit.clone().add(new THREE.Vector3(...off));
      } else if (isIntraPart && rt.def.detachedEnd) {
        const inst = this.instances.get(from.instanceId);
        inst?.root.updateWorldMatrix(true, false);
        detEnd = new THREE.Vector3(...rt.def.detachedEnd).applyMatrix4(inst ? inst.root.matrixWorld : new THREE.Matrix4());
      } else if (!from.fixed && rt.fromConnected && startLead) {
        const toTargetPos = this.getNodeWorldPosition(to.instanceId, to.node);
        const dirToTarget = toTargetPos.clone().sub(startLead);
        if (layout === 'workbench') dirToTarget.y = 0;
        if (dirToTarget.lengthSq() > 1e-6) dirToTarget.normalize();
        detEnd = startLead.clone().addScaledVector(dirToTarget, 0.045);
        if (layout === 'workbench') detEnd.y = Math.max(0.004, startExit.y);
      } else {
        detEnd = route.detachedEnd
          ? new THREE.Vector3(...route.detachedEnd)
          : startExit.clone().add(new THREE.Vector3(0.015, 0.008, 0.045));
      }
      const aimFrom = startLead || startExit;
      const yaw = Math.atan2(aimFrom.x - detEnd.x, aimFrom.z - detEnd.z);
      rt.toPlugGroup.position.copy(detEnd);
      rt.toPlugGroup.rotation.set(0, yaw, 0);
      endExit = this.getPlugCableExitWorld(rt.toPlugGroup, rt.toPlugExitZ);
    }

    // 3. Bouw de 3D-route op tussen startExit en endExit
    points.push(startExit);
    if (startLead) points.push(startLead);

    if (rt.fromConnected && rt.toConnected) {
      if (isIntraPart && rt.def.waypoints?.length) {
        // Lokale waypoints van een intra-part kabel (zoals CPU_FAN) transformeren mee met het moederbord!
        const inst = this.instances.get(from.instanceId);
        inst?.root.updateWorldMatrix(true, false);
        const mat = inst ? inst.root.matrixWorld : new THREE.Matrix4();
        for (const wp of rt.def.waypoints) {
          points.push(new THREE.Vector3(...wp).applyMatrix4(mat));
        }
      } else if (rt.connectedNode === rt.def.to.node && route.waypoints?.length) {
        for (const wp of route.waypoints) {
          points.push(new THREE.Vector3(...wp));
        }
      } else if (route.waypoints?.length && rt.def.allowedToNodes?.includes(rt.connectedNode || '')) {
        // Alternatieve geldige poort (bv. SATA3 1/2/3 of SYS_FAN2): gebruik alle waypoints behalve laatste nabij-poort punt
        const useCount = Math.max(1, route.waypoints.length - 1);
        for (let i = 0; i < useCount; i++) {
          points.push(new THREE.Vector3(...route.waypoints[i]));
        }
      } else {
        const a = startLead || startExit;
        const b = endLead || endExit;
        const mid = a.clone().lerp(b, 0.5);
        mid.y = Math.max(a.y, b.y) + 0.024;
        points.push(mid);
      }
    } else if (!rt.fromConnected && !rt.toConnected) {
      const span = endExit.clone().sub(startExit);
      const len = span.length();
      if (len > 1e-4) {
        const dir = span.clone().normalize();
        const perp = new THREE.Vector3(-span.z, 0, span.x);
        if (perp.lengthSq() < 1e-6) perp.set(1, 0, 0);
        perp.normalize();
        const straight = Math.min(0.009, len * 0.14);
        const sway = Math.min(0.013, len * 0.14);
        const sLead = startExit.clone().addScaledVector(dir, straight);
        const p1 = startExit.clone().lerp(endExit, 0.35).addScaledVector(perp, sway);
        const p2 = startExit.clone().lerp(endExit, 0.65).addScaledVector(perp, -sway);
        const eLead = endExit.clone().addScaledVector(dir, -straight);
        p1.y = Math.max(startExit.y, endExit.y) + 0.0015;
        p2.y = Math.max(startExit.y, endExit.y) + 0.0015;
        points.push(sLead, p1, p2, eLead);
      }
    } else if (
      !this.isolatedInstanceId &&
      layout === 'case' &&
      from.fixed &&
      rt.fromConnected &&
      !rt.toConnected &&
      route.waypoints &&
      route.waypoints.length >= 2
    ) {
      // Houd losgekoppelde vaste kabels in de kast achter de moederbordplaat langs de kabeldoorvoer (nooit dwars door de PSU-tunnel!)
      const keepCount = Math.max(1, route.waypoints.length - 1);
      for (let i = 0; i < keepCount; i++) {
        points.push(new THREE.Vector3(...route.waypoints[i]));
      }
    } else {
      const a = startLead || startExit;
      const b = endLead || endExit;
      const mid = a.clone().lerp(b, 0.5);
      mid.y = Math.max(a.y, b.y) + 0.014;
      points.push(mid);
    }

    if (endLead) points.push(endLead);
    points.push(endExit);

    const curve = new THREE.CatmullRomCurve3(points);
    let newGeo: THREE.BufferGeometry;
    if (rt.def.profile === 'flat') {
      const wM = (rt.def.flatWidthMm ?? 7.8) * 0.001;
      const tM = (rt.def.flatThicknessMm ?? 2.0) * 0.001;
      const startW = rt.fromPlugGroup ? this.getPlugWidthAxisWorld(rt.fromPlugGroup) : undefined;
      const endW = this.getPlugWidthAxisWorld(rt.toPlugGroup);
      newGeo = createFlatRibbonGeometry(curve, 48, wM, tM, startW, endW);
    } else {
      const radius = rt.def.radiusMm * 0.001;
      newGeo = new THREE.TubeGeometry(curve, 32, radius, 10, false);
    }
    rt.tubeMesh.geometry.dispose();
    rt.tubeMesh.geometry = newGeo;
  }

  private refreshAllVisibleCables(): void {
    this.scene.updateMatrixWorld(true);
    for (const c of this.cables.values()) {
      c.group.visible = this.isCableAvailable(c);
      if (c.group.visible) {
        this.rebuildCableGeometry(c);
      }
    }
  }

  // --- Publieke acties voor UI en 3D-interactie ---

  public setMode(mode: AppMode): void {
    if (this.mode === mode) return;
    if (mode === 'demo' && !this.walkthroughPlayer) return;

    this.walkthroughPlayer?.stop();
    this.demoActiveHighlights = [];
    this.mode = mode;
    this.activeInspectKey = null;
    this.activeDetailId = null;
    this.hoveredDetailKey = null;
    this.updateInspectHighlights();

    if (mode === 'demo') {
      this.clearSelection();
      this.postResult = null;
      this.isolatedInstanceId = null;
      this.controls.minDistance = 0.05;
      this.controls.maxDistance = 3.2;
      this.walkthroughPlayer!.start(this.walkthroughPlayer!.getCurrentStepIndex());
      this.emitSnapshot();
      return;
    }

    if (mode === 'practice') {
      for (const sc of this.assembly.safetyChecks || []) {
        this.safetyStates.set(sc.id, sc.initialSafe);
      }
      this.applyActiveModeAndLayout(true);
      this.resetCamera();
      this.setFeedback(
        'info',
        this.practiceScenario === 'workbench' ? 'Oefenen — Werkbank (kabels & RAM)' : 'Oefenen — Volledige PC-kast',
        this.practiceScenario === 'workbench'
          ? 'Koppel eerst de netspanning los, plaats de DDR4-module (open eerst de klemmen!) en sluit alle voedings-, SATA- en front-panel kabels aan.'
          : 'Koppel eerst de netspanning los, verwijder beide zijpanelen, bouw voeding, moederbord, SSD en RAM in en sluit alle interne kabels aan.'
      );
    } else {
      this.applyActiveModeAndLayout(true);
      this.resetCamera();
      this.setFeedback(
        'info',
        'Verken-modus actief',
        'Beweeg over een component of aansluiting en klik om in te zoomen en de uitleg te bekijken.'
      );
    }
    this.emitSnapshot();
  }

  public setInspectLayout(layout: LayoutMode): void {
    if (this.mode !== 'inspect') this.mode = 'inspect';
    if (this.inspectLayout === layout && !this.isolatedInstanceId) return;
    this.inspectLayout = layout;
    this.activeInspectKey = null;
    this.activeDetailId = null;
    this.hoveredDetailKey = null;
    this.updateInspectHighlights();
    this.applyActiveModeAndLayout(true);
    this.resetCamera();
    this.emitSnapshot();
  }

  public toggleInspectSidePanel(panelId: string): void {
    if (this.mode !== 'inspect' || this.inspectLayout !== 'case') return;
    if (this.inspectHiddenPanels.has(panelId)) {
      this.inspectHiddenPanels.delete(panelId);
    } else {
      this.inspectHiddenPanels.add(panelId);
    }
    this.applyActiveModeAndLayout(false);
    this.emitSnapshot();
  }

  public setPracticeScenario(scenario: LayoutMode): void {
    if (this.mode !== 'practice') this.mode = 'practice';
    if (this.practiceScenario === scenario) return;
    this.practiceScenario = scenario;
    for (const sc of this.assembly.safetyChecks || []) {
      this.safetyStates.set(sc.id, sc.initialSafe);
    }
    this.applyActiveModeAndLayout(true);
    this.resetCamera();
    this.setFeedback(
      'info',
      scenario === 'workbench' ? 'Scenario: Werkbank (kabels & RAM)' : 'Scenario: Volledige PC-kast (inbouwen + bekabelen)',
      scenario === 'workbench'
        ? 'Alle hoofdonderdelen liggen overzichtelijk klaar. Koppel de netspanning los, monteer het RAM-geheugen en sluit alle kabels correct aan.'
        : 'Begin veilig: schakel de netspanning uit, haal eerst het linker en rechter zijpaneel los, monteer alle onderdelen in de Sharkoon S1000 en sluit alle kabels aan.'
    );
    this.emitSnapshot();
  }

  public toggleHotspots(): void {
    this.showHotspots = !this.showHotspots;
    this.emitSnapshot();
  }

  public toggleSafetyCheck(id: string): void {
    const current = this.safetyStates.get(id) ?? false;
    const nextSafe = !current;
    this.safetyStates.set(id, nextSafe);
    if (id === 'mains-power') {
      this.setSwitchState('psu', 'io_switch_paddle', nextSafe ? 'off' : 'on', false);
    }
    const def = this.assembly.safetyChecks?.find((s) => s.id === id);
    if (def) {
      if (nextSafe) {
        this.setFeedback('success', def.safeLabel, 'Je kan nu veilig aan onderdelen en kabels werken.');
      } else {
        this.setFeedback('warning', def.unsafeLabel, 'Let op: schakel de netspanning weer uit voor je onderdelen aanraakt.');
      }
    }
    this.emitSnapshot();
  }

  private ensureSafeToWork(): boolean {
    for (const sc of this.assembly.safetyChecks || []) {
      if (!this.safetyStates.get(sc.id)) {
        this.setFeedback('error', 'Veiligheidswaarschuwing', sc.warning);
        this.emitSnapshot();
        return false;
      }
    }
    return true;
  }

  private computeFitDistance(size: THREE.Vector3, margin = 1.38): number {
    const sphereRadius = Math.max(size.length() * 0.5, 0.06);
    const vFovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const aspect = Math.max(0.5, this.camera.aspect || 1);
    const hFovRad = 2 * Math.atan(Math.tan(vFovRad / 2) * aspect);
    const limitingHalfFov = Math.min(vFovRad, hFovRad) * 0.5;
    return (sphereRadius / Math.sin(limitingHalfFov)) * margin;
  }

  private autoOpenPanelsForInspect(instanceId: string, pointId?: string): void {
    if (this.mode !== 'inspect' || this.getActiveLayout() !== 'case' || this.isolatedInstanceId) return;
    const inst = this.instances.get(instanceId);
    if (!inst) return;
    const panelsToOpen = new Set<string>(inst.def.blockedBy || []);
    if (inst.def.slot === 'case') {
      if (pointId === 'case-interior') panelsToOpen.add('panel-left');
      if (pointId === 'case-backside') panelsToOpen.add('panel-right');
    }
    let changed = false;
    for (const panelId of panelsToOpen) {
      const panelInst = this.instances.get(panelId);
      if (panelInst && panelInst.root.visible) {
        this.inspectHiddenPanels.add(panelId);
        panelInst.root.visible = false;
        changed = true;
      }
    }
    if (changed) {
      this.scene.updateMatrixWorld(true);
    }
  }

  public setIsolatedInstance(instanceId: string | null, silent = false): void {
    this.isolatedInstanceId = instanceId;
    if (!silent) {
      this.activeInspectKey = null;
      this.activeDetailId = null;
      this.hoveredDetailKey = null;
      this.updateInspectHighlights();
    }

    if (!instanceId) {
      this.applyActiveModeAndLayout(false);
      if (!silent) this.resetCamera();
    } else {
      for (const [id, rt] of this.instances.entries()) {
        const isTarget = id === instanceId;
        rt.root.visible = isTarget;
        if (isTarget) {
          // Plaats geïsoleerd onderdeel gecentreerd op oorsprong (plat/rechtop volgens zijn eigen glTF-oriëntatie)
          const hLift = rt.partDef.category === 'ram' ? 0.032 : rt.partDef.category === 'case' && rt.def.role === 'removable' ? 0.21 : 0.002;
          rt.root.position.set(0, hLift, 0);
          rt.root.rotation.set(0, 0, 0);
        }
      }
      this.scene.updateMatrixWorld(true);
      const targetRtForCables = this.instances.get(instanceId);
      for (const c of this.cables.values()) {
        const showInternal = c.def.from.instanceId === instanceId && c.def.to.instanceId === instanceId;
        const showFixedBundle =
          targetRtForCables?.partDef.category === 'psu' &&
          c.def.from.instanceId === instanceId &&
          c.def.from.fixed &&
          (!c.def.modes || c.def.modes.includes(this.mode));
        c.group.visible = showInternal || showFixedBundle;
        if (showInternal) {
          this.rebuildCableGeometry(c);
        } else if (showFixedBundle) {
          c.fromConnected = true;
          c.toConnected = false;
          c.connected = false;
          this.rebuildCableGeometry(c);
        }
      }
      if (!silent) {
        const targetRt = this.instances.get(instanceId);
        if (targetRt) {
          targetRt.root.updateWorldMatrix(true, true);
          const box = new THREE.Box3().setFromObject(targetRt.root);
          const center = box.getCenter(new THREE.Vector3());
          const size = box.getSize(new THREE.Vector3());
          const dist = this.computeFitDistance(size, 1.32);
          if (targetRt.partDef.category === 'ram') {
            this.tweenCamera(
              center.clone().add(new THREE.Vector3(-dist * 0.62, dist * 0.28, dist * 0.72)),
              center
            );
          } else {
            const dir = new THREE.Vector3(0.52, 0.56, 0.86).normalize();
            this.tweenCamera(center.clone().addScaledVector(dir, dist), center);
          }
        } else {
          this.resetCamera();
        }
      }
    }
    if (!silent) this.emitSnapshot();
  }

  public focusInspectPoint(instanceId: string, point: PartInspectPoint): void {
    const inst = this.instances.get(instanceId);
    if (!inst) return;

    if (!inst.root.visible && this.isolatedInstanceId !== instanceId) {
      this.setIsolatedInstance(instanceId, true);
    } else if (this.isolatedInstanceId && this.isolatedInstanceId !== instanceId) {
      this.setIsolatedInstance(null, true);
    }
    this.autoOpenPanelsForInspect(instanceId, point.id);

    this.scene.updateMatrixWorld(true);
    const targetPos = this.getNodeWorldPosition(instanceId, point.node);
    const localOffset = point.cameraOffset
      ? new THREE.Vector3(...point.cameraOffset)
      : new THREE.Vector3(0.08, 0.1, 0.08);
    // Transformeer cameraOffset met wereldrotatie van het onderdeel (werkt zowel plat als verticaal in de kast!)
    const worldOffset = localOffset.applyQuaternion(this.getInstanceWorldQuaternion(instanceId));
    this.tweenCamera(targetPos.clone().add(worldOffset), targetPos);

    this.activeInspectKey = `${instanceId}:${point.id}`;
    this.activeDetailId = null;
    this.updateInspectHighlights();
    this.setFeedback('info', point.title, point.hint);
    this.emitSnapshot();
  }

  public focusInspectDetail(instanceId: string, point: PartInspectPoint, detail: PartInspectDetail): void {
    const inst = this.instances.get(instanceId);
    if (!inst) return;

    if (!inst.root.visible && this.isolatedInstanceId !== instanceId) {
      this.setIsolatedInstance(instanceId, true);
    } else if (this.isolatedInstanceId && this.isolatedInstanceId !== instanceId) {
      this.setIsolatedInstance(null, true);
    }
    this.autoOpenPanelsForInspect(instanceId, point.id);

    this.scene.updateMatrixWorld(true);
    const targetPos = this.getNodeWorldPosition(instanceId, detail.node);
    const localOffset = detail.cameraOffset
      ? new THREE.Vector3(...detail.cameraOffset)
      : point.cameraOffset
        ? new THREE.Vector3(...point.cameraOffset).multiplyScalar(0.55)
        : new THREE.Vector3(-0.085, 0.015, 0.008);
    const worldOffset = localOffset.applyQuaternion(this.getInstanceWorldQuaternion(instanceId));
    this.tweenCamera(targetPos.clone().add(worldOffset), targetPos, 0.45);

    this.activeInspectKey = `${instanceId}:${point.id}`;
    this.activeDetailId = detail.id;
    this.updateInspectHighlights();
    const title = detail.badge ? `${detail.label} (${detail.badge})` : detail.label;
    this.setFeedback('info', title, detail.description);
    this.emitSnapshot();
  }

  public resetCamera(clearInspect = false): void {
    this.continuousZoomDir = 0;
    if (this.mode === 'demo' && this.walkthroughPlayer) {
      this.userMovedCameraInStep = false;
      void this.walkthroughPlayer.goToStep(this.walkthroughPlayer.getCurrentStepIndex(), false);
      return;
    }
    if (clearInspect) {
      this.activeInspectKey = null;
      this.activeDetailId = null;
      this.hoveredDetailKey = null;
      this.updateInspectHighlights();
      this.emitSnapshot();
    }
    const cam = this.getActiveCameraPreset();
    this.tweenCamera(new THREE.Vector3(...cam.position), new THREE.Vector3(...cam.target));
  }

  public zoomStep(direction: 'in' | 'out', stepScale = 0.78): void {
    this.continuousZoomDir = 0;
    const isStackingZoom = Boolean(this.cameraTween?.isZoom);
    const target =
      isStackingZoom && this.cameraTween
        ? this.cameraTween.endTarget.clone()
        : this.controls.target.clone();
    const basePos =
      isStackingZoom && this.cameraTween
        ? this.cameraTween.endPos.clone()
        : this.camera.position.clone();

    const offset = basePos.sub(target);
    const currentDist = offset.length();
    if (currentDist < 1e-5) {
      offset.set(0, 0, 1);
    }

    const factor = direction === 'in' ? stepScale : 1 / stepScale;
    const minD = Math.max(this.controls.minDistance, 0.02);
    const maxD = Math.max(this.controls.maxDistance, minD);
    const nextDist = THREE.MathUtils.clamp(currentDist * factor, minD, maxD);
    const endPos = target.clone().add(offset.normalize().multiplyScalar(nextDist));

    if (this.mode === 'demo') {
      this.userMovedCameraInStep = true;
    }

    this.cameraTween = {
      startPos: this.camera.position.clone(),
      endPos,
      startTarget: this.controls.target.clone(),
      endTarget: target,
      elapsed: 0,
      duration: 0.22,
      isZoom: true
    };
  }

  public setContinuousZoom(direction: -1 | 0 | 1): void {
    this.continuousZoomDir = direction;
    if (direction !== 0) {
      this.cameraTween = null;
      if (this.mode === 'demo') {
        this.userMovedCameraInStep = true;
      }
    }
  }

  public toggleLatch(latchKey: string): void {
    if (this.mode !== 'practice') {
      this.setMode('practice');
    }
    if (!this.ensureSafeToWork()) return;

    const latch = this.latches.get(latchKey);
    if (!latch) return;

    const ownerInst = this.instances.get(latch.instanceId);
    if (ownerInst) {
      if (ownerInst.state !== 'installed') {
        this.setFeedback('warning', 'Moederbord nog niet gemonteerd', 'Plaats eerst het moederbord in de behuizing voor je de DIMM-klemmen opent.');
        this.emitSnapshot();
        return;
      }
      const blockers = this.getBlockingLabels(ownerInst.def.blockedBy);
      if (blockers.length > 0) {
        this.setFeedback(
          'warning',
          'Toegang geblokkeerd door zijpaneel',
          `Verwijder eerst ${blockers.join(' en ')} om aan de geheugenslots te kunnen.`
        );
        this.emitSnapshot();
        return;
      }
    }

    latch.isOpen = !latch.isOpen;
    latch.targetAngle = latch.isOpen ? 0.52 : 0;

    this.setFeedback(
      'info',
      latch.isOpen ? `Klemmen geopend (${latch.label})` : `Klemmen gesloten (${latch.label})`,
      latch.isOpen
        ? 'Je kan nu een geheugenmodule in dit slot plaatsen of eruit halen.'
        : 'De vergrendelklemmen van dit slot staan dicht.'
    );
    this.emitSnapshot();
  }

  public selectPartFromTray(instanceId: string): void {
    if (this.mode !== 'practice') this.setMode('practice');
    if (!this.ensureSafeToWork()) return;

    const rt = this.instances.get(instanceId);
    if (!rt || !this.isInstanceRemovableInCurrentMode(rt)) return;

    if (rt.state === 'installed') {
      this.tryRemovePart(instanceId);
      return;
    }

    const blockers = this.getBlockingLabels(rt.def.blockedBy);
    if (blockers.length > 0) {
      this.setFeedback(
        'warning',
        'Toegang geblokkeerd',
        `Verwijder eerst ${blockers.join(' en ')} voordat je ${rt.def.label || rt.partDef.name} kan monteren.`
      );
      this.emitSnapshot();
      return;
    }

    // Controleer of minstens één doel-onderdeel (bv. moederbord voor RAM) al gemonteerd is
    const availableMounts = (rt.def.allowedMounts || []).filter((m) => {
      const parentRt = this.instances.get(m.instanceId);
      return parentRt && parentRt.state === 'installed';
    });
    if (availableMounts.length === 0) {
      const neededId = rt.def.allowedMounts?.[0]?.instanceId;
      const neededInst = neededId ? this.instances.get(neededId) : null;
      const neededLbl = neededInst?.def.label || neededInst?.partDef.name || 'het draagonderdeel';
      this.setFeedback(
        'warning',
        `Plaats eerst ${neededLbl}`,
        `Je kan ${rt.def.label || rt.partDef.name} pas monteren zodra ${neededLbl} in de behuizing zit.`
      );
      this.emitSnapshot();
      return;
    }

    if (this.selectedPartId === instanceId) {
      this.clearSelection();
      this.emitSnapshot();
      return;
    }

    this.clearSelection();
    this.selectedPartId = instanceId;
    this.heldRotationDeg = 0;
    this.createGhostPreview(rt);
    this.rebuildTargetMarkers();

    const hint =
      rt.partDef.category === 'ram'
        ? 'Klik op een gemarkeerd DIMM-slot (DDR4_A1 of DDR4_B1). Gebruik "Draai 180°" (toets R) om de inkeping te vergelijken.'
        : 'Klik op de blauwe doelmarkering in 3D om dit onderdeel op zijn montagepositie te plaatsen.';
    this.setFeedback('info', `${rt.def.label || rt.partDef.name} vastgenomen`, hint);
    this.emitSnapshot();
  }

  public rotateHeldPart(): void {
    if (!this.selectedPartId) return;
    this.heldRotationDeg = (this.heldRotationDeg + 180) % 360;
    this.updateGhostTransform();
    this.setFeedback(
      'info',
      `Onderdeel gedraaid (${this.heldRotationDeg}°)`,
      'Controleer of de oriëntatie en eventuele inkeping overeenkomen met de montagepositie.'
    );
    this.emitSnapshot();
  }

  public selectCable(cableId: string): void {
    if (this.mode !== 'practice') this.setMode('practice');
    if (!this.ensureSafeToWork()) return;

    const cable = this.cables.get(cableId);
    if (!cable) return;

    if (!this.isCableAvailable(cable)) {
      this.setFeedback(
        'warning',
        'Onderdeel nog niet gemonteerd',
        'Monteer eerst het bijhorende onderdeel in de behuizing voordat je deze kabel aansluit.'
      );
      this.emitSnapshot();
      return;
    }

    const blockers = this.getBlockingLabels(cable.def.blockedBy);
    if (blockers.length > 0) {
      this.setFeedback(
        'warning',
        'Kabel geblokkeerd door zijpaneel',
        `Verwijder eerst ${blockers.join(' en ')} om aan ${cable.def.label} te kunnen.`
      );
      this.emitSnapshot();
      return;
    }

    if (cable.connected) {
      cable.fromConnected = cable.def.from.fixed ? true : false;
      cable.toConnected = false;
      cable.connected = false;
      cable.connectedInstanceId = null;
      cable.connectedNode = null;
      this.rebuildCableGeometry(cable);
      this.postResult = null;
      this.setFeedback(
        'info',
        `${cable.def.label} losgekoppeld`,
        'De kabel ligt nu los. Selecteer de kabel opnieuw om hem aan te sluiten.'
      );
      this.emitSnapshot();
      return;
    }

    if (this.selectedCableId === cableId) {
      this.clearSelection();
      this.emitSnapshot();
      return;
    }

    this.clearSelection();
    this.selectedCableId = cableId;
    this.rebuildTargetMarkers();
    const pendingMsg =
      cable.def.splitConnector && !cable.splitJoined
        ? 'Klik eerst het losse 4-pin blokje in de 20-pin stekker (tot de pijltjes ▶◀ tegenover elkaar staan) en sluit hem daarna aan op het moederbord.'
        : !cable.def.from.fixed && !cable.fromConnected && !cable.toConnected
          ? 'Klik in 3D op beide uiteinden (bv. eerst op de SSD en daarna op het moederbord) om deze losse kabel aan te sluiten.'
          : 'Klik op een passende aansluiting in 3D om deze kabel aan te sluiten.';
    this.setFeedback('info', `${cable.def.label} geselecteerd`, pendingMsg);
    this.emitSnapshot();
  }

  public toggleCableSplitJoin(cableId: string): void {
    if (this.mode !== 'practice') this.setMode('practice');
    if (!this.ensureSafeToWork()) return;

    const cable = this.cables.get(cableId);
    if (!cable || !cable.def.splitConnector || !cable.setSplitJoined) return;
    if (cable.toConnected) return;

    cable.splitJoined = !cable.splitJoined;
    cable.setSplitJoined(cable.splitJoined);
    this.rebuildCableGeometry(cable);
    this.postResult = null;

    if (cable.splitJoined) {
      this.setFeedback(
        'success',
        '20+4-pin samengeklikt (▶◀)',
        cable.def.splitConnector.joinedFeedback ||
          'Beide pijltjes wijzen nu naar elkaar: de 20-pin en 4-pin vormen één stevige 24-pins connector. Klik nu op ATX 24-pin op het moederbord.'
      );
    } else {
      this.setFeedback(
        'info',
        '20+4-pin weer losgemaakt',
        'Het 4-pin blokje zit weer los naast de 20-pin connector.'
      );
    }
    this.emitSnapshot();
  }

  private getMountWorldInsertAxis(targetInstanceId: string, mountNode: string, fallbackAxis?: [number, number, number]): THREE.Vector3 {
    const parentRt = this.instances.get(targetInstanceId);
    const node = parentRt?.nodesByName.get(mountNode);
    const localAxis = fallbackAxis ? new THREE.Vector3(...fallbackAxis).normalize() : new THREE.Vector3(0, 1, 0);
    if (node) {
      node.updateWorldMatrix(true, false);
      const q = new THREE.Quaternion();
      node.getWorldQuaternion(q);
      return localAxis.applyQuaternion(q).normalize();
    }
    return localAxis;
  }

  public tryMountSelectedPart(targetInstanceId: string, mountNode: string): void {
    if (!this.selectedPartId) return;
    if (!this.ensureSafeToWork()) return;

    const rt = this.instances.get(this.selectedPartId);
    const parentRt = this.instances.get(targetInstanceId);
    if (!rt || !parentRt) return;

    const blockers = this.getBlockingLabels(rt.def.blockedBy);
    if (blockers.length > 0) {
      this.setFeedback(
        'warning',
        'Toegang geblokkeerd',
        `Verwijder eerst ${blockers.join(' en ')} voordat je ${rt.def.label || rt.partDef.name} kan plaatsen.`
      );
      this.emitSnapshot();
      return;
    }

    const provide = parentRt.partDef.provides?.find((p) => p.node === mountNode);
    if (!provide) return;

    // 1. Controleer of slot/positie al bezet is
    for (const other of this.instances.values()) {
      if (other.state === 'installed' && other.mountedOn?.instanceId === targetInstanceId && other.mountedOn.node === mountNode) {
        this.setFeedback('warning', 'Positie is al bezet', `Op ${provide.label} zit al een onderdeel.`);
        this.emitSnapshot();
        return;
      }
    }

    // 2. Controleer vergrendelklemmen
    const latchKey = `${targetInstanceId}:${mountNode}`;
    const latch = this.latches.get(latchKey);
    if (latch && !latch.isOpen) {
      this.setFeedback(
        'warning',
        `Open eerst de klemmen van ${provide.label}`,
        `Klik op de grijze vergrendelklemmen aan de uiteinden van ${provide.label} (of gebruik de knop in het zijpaneel) om het slot te openen.`
      );
      this.emitSnapshot();
      return;
    }

    // 3. Controleer interface-compatibiliteit
    if (rt.partDef.plugsInto && rt.partDef.plugsInto.interface !== provide.interface) {
      this.setFeedback(
        'error',
        'Onverenigbare aansluiting',
        `Dit onderdeel vereist ${rt.partDef.plugsInto.interface}, geen ${provide.interface}.`
      );
      this.emitSnapshot();
      return;
    }

    // 4. Controleer oriëntatie / inkeping
    const allowed = provide.allowedOrientations || [0];
    if (!allowed.includes(this.heldRotationDeg)) {
      this.playBounceRejectAnimation(targetInstanceId, mountNode);
      this.setFeedback(
        'error',
        'Verkeerde richting (inkeping past niet!)',
        rt.partDef.plugsInto?.keyingHint ||
          'De oriëntatie klopt niet met de sleutel/inkeping. Draai het onderdeel 180° en probeer opnieuw.'
      );
      this.emitSnapshot();
      return;
    }

    // Alles klopt! Schuif het onderdeel langs de wereld-invoeras van de mount-node op zijn plaats
    const { targetPos, targetQuat } = this.computeMountWorldTransform(rt, targetInstanceId, mountNode, this.heldRotationDeg);
    const worldAxis = this.getMountWorldInsertAxis(targetInstanceId, mountNode, provide.insertAxis);
    const dist = provide.insertDistance ?? 0.055;
    const startPos = targetPos.clone().addScaledVector(worldAxis, dist);

    rt.root.visible = true;
    rt.root.position.copy(startPos);
    rt.root.quaternion.copy(targetQuat);
    rt.state = 'installed';
    rt.mountedOn = { instanceId: targetInstanceId, node: mountNode };
    rt.mountedRotationDeg = this.heldRotationDeg;

    this.clearSelection();
    this.postResult = null;

    this.tweens.push({
      object: rt.root,
      startPos,
      endPos: targetPos,
      startQuat: targetQuat.clone(),
      endQuat: targetQuat.clone(),
      elapsed: 0,
      duration: 0.36,
      onComplete: () => {
        if (latch) {
          latch.isOpen = false;
          latch.targetAngle = 0;
        }
        this.refreshAllVisibleCables();
        this.emitSnapshot();
      }
    });

    const preferredNote =
      provide.preferred === false
        ? ' Tip: het werkt hier, maar bij één module is DDR4_A1 het eerste slot.'
        : '';
    const okMsg =
      rt.partDef.category === 'ram'
        ? `De DDR4-inkeping zat juist en de vergrendelklemmen klikken automatisch dicht.${preferredNote}`
        : `${rt.def.label || rt.partDef.name} zit nu stevig op zijn montagepositie (${provide.label}).`;
    this.setFeedback('success', `${rt.def.label || rt.partDef.name} gemonteerd`, okMsg);
    this.emitSnapshot();
  }

  public tryRemovePart(instanceId: string): void {
    if (!this.ensureSafeToWork()) return;
    const rt = this.instances.get(instanceId);
    if (!rt || rt.state !== 'installed' || !this.isInstanceRemovableInCurrentMode(rt)) return;

    // 1. Controleer blockedBy (bv. zijpaneel nog dicht!)
    const blockers = this.getBlockingLabels(rt.def.blockedBy);
    if (blockers.length > 0) {
      this.setFeedback(
        'warning',
        'Toegang geblokkeerd',
        `Verwijder eerst ${blockers.join(' en ')} voordat je ${rt.def.label || rt.partDef.name} uit de behuizing kan halen.`
      );
      this.emitSnapshot();
      return;
    }

    // 2. Controleer of er nog een kind-onderdeel op gemonteerd zit (bv. RAM op moederbord)
    for (const other of this.instances.values()) {
      if (other.state === 'installed' && other.mountedOn?.instanceId === instanceId) {
        this.setFeedback(
          'warning',
          'Verwijder eerst gemonteerd onderdeel',
          `Haal eerst ${other.def.label || other.partDef.name} uit ${rt.def.label || rt.partDef.name} voordat je het verwijdert.`
        );
        this.emitSnapshot();
        return;
      }
    }

    // 3. Controleer of er nog externe kabels aangesloten zitten op dit onderdeel
    const connectedExternalCables: string[] = [];
    for (const c of this.cables.values()) {
      if (c.def.from.instanceId === c.def.to.instanceId) continue; // interne kabel (bv. CPU_FAN) mag op moederbord blijven
      const attachedTo = c.toConnected && c.connectedInstanceId === instanceId;
      const attachedFromLoose = !c.def.from.fixed && c.fromConnected && c.def.from.instanceId === instanceId;
      const attachedFromFixed = c.def.from.fixed && c.def.from.instanceId === instanceId && c.toConnected;
      if (attachedTo || attachedFromLoose || attachedFromFixed) {
        connectedExternalCables.push(c.def.label);
      }
    }
    if (connectedExternalCables.length > 0) {
      this.setFeedback(
        'warning',
        'Koppel eerst de kabels los',
        `Er zitten nog kabels vast aan ${rt.def.label || rt.partDef.name}: ${connectedExternalCables.slice(0, 3).join(', ')}${connectedExternalCables.length > 3 ? '…' : ''}.`
      );
      this.emitSnapshot();
      return;
    }

    // 4. Controleer vergrendelklemmen (bv. DIMM-slot)
    if (rt.mountedOn) {
      const latchKey = `${rt.mountedOn.instanceId}:${rt.mountedOn.node}`;
      const latch = this.latches.get(latchKey);
      if (latch && !latch.isOpen) {
        this.setFeedback(
          'warning',
          'Klemmen zitten nog dicht',
          `Duw eerst de vergrendelklemmen van ${latch.label} open voordat je de module recht uit het slot tilt.`
        );
        this.emitSnapshot();
        return;
      }
    }

    const parentRt = rt.mountedOn ? this.instances.get(rt.mountedOn.instanceId) : null;
    const provide = parentRt?.partDef.provides?.find((p) => p.node === rt.mountedOn?.node);
    const worldAxis = rt.mountedOn
      ? this.getMountWorldInsertAxis(rt.mountedOn.instanceId, rt.mountedOn.node, provide?.insertAxis)
      : new THREE.Vector3(0, 1, 0);
    const dist = provide?.insertDistance ?? 0.06;

    const startPos = rt.root.position.clone();
    const endPos = startPos.clone().addScaledVector(worldAxis, dist);
    const q = rt.root.quaternion.clone();

    rt.state = 'tray';
    rt.mountedOn = null;
    this.postResult = null;
    this.refreshAllVisibleCables();

    this.tweens.push({
      object: rt.root,
      startPos,
      endPos,
      startQuat: q,
      endQuat: q,
      elapsed: 0,
      duration: 0.34,
      onComplete: () => {
        rt.root.visible = false;
        this.refreshAllVisibleCables();
        this.emitSnapshot();
      }
    });

    this.setFeedback(
      'info',
      `${rt.def.label || rt.partDef.name} verwijderd`,
      'Het onderdeel ligt nu apart op de werktafel.'
    );
    this.emitSnapshot();
  }

  public tryConnectSelectedCable(targetInstanceId: string, portNode: string): void {
    if (!this.selectedCableId) return;
    if (!this.ensureSafeToWork()) return;

    const cable = this.cables.get(this.selectedCableId);
    const targetRt = this.instances.get(targetInstanceId);
    if (!cable || !targetRt) return;

    const blockers = this.getBlockingLabels(cable.def.blockedBy);
    if (blockers.length > 0) {
      this.setFeedback(
        'warning',
        'Toegang geblokkeerd',
        `Verwijder eerst ${blockers.join(' en ')} om deze kabel aan te sluiten.`
      );
      this.emitSnapshot();
      return;
    }

    const provide = targetRt.partDef.provides?.find((p) => p.node === portNode);
    if (!provide) return;

    if (provide.interface !== cable.def.interface) {
      this.setFeedback(
        'error',
        'Connector past niet',
        `Een ${cable.def.connectorLabel || cable.def.interface}-connector past niet op ${provide.label}.`
      );
      this.emitSnapshot();
      return;
    }

    // 1. Los 'from'-uiteinde (bv. schijfzijde van SATA-datakabel)
    const isFromPort =
      !cable.def.from.fixed &&
      targetInstanceId === cable.def.from.instanceId &&
      portNode === cable.def.from.node;

    if (isFromPort) {
      if (cable.fromConnected) return;
      cable.fromConnected = true;
      cable.connected = cable.fromConnected && cable.toConnected;
      this.rebuildCableGeometry(cable);
      this.postResult = null;

      if (cable.connected) {
        this.clearSelection();
        this.setFeedback(
          'success',
          `${cable.def.label} volledig aangesloten`,
          cable.def.connectedFeedback || `Beide uiteinden van ${cable.def.label} zijn correct aangesloten.`
        );
      } else {
        this.rebuildTargetMarkers();
        this.setFeedback(
          'info',
          `1e uiteinde aangesloten op ${provide.label}`,
          'Sluit nu ook het andere uiteinde van de kabel aan op het moederbord.'
        );
      }
      this.emitSnapshot();
      return;
    }

    // 2. Doelzijde ('to', bv. moederbord)
    const validNodes = cable.def.allowedToNodes?.length ? cable.def.allowedToNodes : [cable.def.to.node];
    if (targetInstanceId !== cable.def.to.instanceId || !validNodes.includes(portNode)) {
      this.setFeedback(
        'error',
        `Verkeerde aansluiting (${provide.label})`,
        cable.def.wrongPortHint || `${provide.label} is niet de juiste poort voor ${cable.def.label}.`
      );
      this.emitSnapshot();
      return;
    }

    if (cable.def.splitConnector && !cable.splitJoined) {
      this.setFeedback(
        'error',
        '20+4-pin connector is nog niet samengeklikt!',
        cable.def.splitConnector.unjoinedWarning ||
          'Klik eerst de 20-pin en 4-pin delen in elkaar tot de twee pijltjes (▶◀) naar elkaar wijzen, en sluit de stekker daarna aan.'
      );
      this.emitSnapshot();
      return;
    }

    cable.toConnected = true;
    cable.connectedInstanceId = targetInstanceId;
    cable.connectedNode = portNode;
    cable.connected = cable.fromConnected && cable.toConnected;
    this.rebuildCableGeometry(cable);
    this.postResult = null;

    if (cable.connected) {
      this.clearSelection();
      this.setFeedback(
        'success',
        `${cable.def.label} aangesloten op ${provide.label}`,
        cable.def.connectedFeedback || `De kabel is correct verbonden met ${provide.label}.`
      );
    } else {
      this.rebuildTargetMarkers();
      this.setFeedback(
        'info',
        `1e uiteinde aangesloten op ${provide.label}`,
        'Sluit nu ook het andere uiteinde van de kabel aan op de SSD.'
      );
    }
    this.emitSnapshot();
  }

  public runPostCheck(): void {
    const items: PostCheckItem[] = [];

    for (const sc of this.assembly.safetyChecks || []) {
      const safe = this.safetyStates.get(sc.id) ?? false;
      items.push({
        ok: safe,
        label: sc.label,
        detail: safe
          ? 'Spanningsloos gewerkt. In het echte labo roep je nu eerst de lector voor je de netspanning aansluit.'
          : 'Netspanning stond aan tijdens het werken — koppel die in het labo altijd los!'
      });
    }

    for (const rt of this.instances.values()) {
      if (!this.isInstanceAllowedInMode(rt.def)) continue;
      if (!this.isInstanceRemovableInCurrentMode(rt)) continue;
      if (rt.state === 'installed' && rt.mountedOn) {
        const latchKey = `${rt.mountedOn.instanceId}:${rt.mountedOn.node}`;
        const latch = this.latches.get(latchKey);
        const latchClosed = !latch || !latch.isOpen;
        items.push({
          ok: latchClosed,
          label: rt.def.label || rt.partDef.name,
          detail: latchClosed
            ? `Correct geplaatst${latch ? ` en vergrendeld in ${latch.label}` : ''}.`
            : `Module zit in ${latch?.label}, maar de vergrendelklemmen staan nog open.`
        });
      } else {
        items.push({
          ok: false,
          label: rt.def.label || rt.partDef.name,
          detail: rt.def.missingOnPostMessage || 'Onderdeel is nog niet gemonteerd.'
        });
      }
    }

    for (const cable of this.cables.values()) {
      if (!this.isCableAllowedInMode(cable.def)) continue;
      const validNodes = cable.def.allowedToNodes?.length ? cable.def.allowedToNodes : [cable.def.to.node];
      const ok =
        cable.fromConnected &&
        cable.toConnected &&
        cable.connectedInstanceId === cable.def.to.instanceId &&
        !!cable.connectedNode &&
        validNodes.includes(cable.connectedNode);
      const fromLbl = cable.def.from.node.replace(/^port_/, '').toUpperCase();
      const toLbl = (cable.connectedNode || cable.def.to.node).replace(/^port_/, '').toUpperCase();
      items.push({
        ok,
        label: cable.def.label,
        detail: ok
          ? cable.def.from.fixed
            ? `Correct aangesloten op ${toLbl}.`
            : `Volledig aangesloten (${fromLbl} ↔ ${toLbl}).`
          : cable.def.missingOnPostMessage || 'Kabel is niet volledig aangesloten.'
      });
    }

    const allOk = items.every((i) => i.ok);
    this.postResult = { ok: allOk, items };
    this.setFeedback(
      allOk ? 'success' : 'warning',
      allOk ? 'Controle geslaagd!' : 'Er ontbreekt nog iets',
      allOk
        ? 'Alle onderdelen en kabels zitten correct vast. In het echte labo roep je nu de lector voor eindcontrole voordat je de netspanning aansluit.'
        : 'Bekijk de punten in de controlelijst hiernaast en corrigeer wat rood gemarkeerd staat.'
    );
    this.emitSnapshot();
  }

  public resetPractice(): void {
    for (const sc of this.assembly.safetyChecks || []) {
      this.safetyStates.set(sc.id, sc.initialSafe);
    }
    this.applyActiveModeAndLayout(true);
    this.resetCamera();
    this.setFeedback('info', 'Oefening herstart', 'Alle onderdelen staan weer in hun beginsituatie.');
    this.emitSnapshot();
  }

  // --- Ghost preview & target highlights ---

  private clearSelection(): void {
    this.selectedPartId = null;
    this.selectedCableId = null;
    this.hoveredMountKey = null;
    if (this.ghostGroup) {
      this.scene.remove(this.ghostGroup);
      this.ghostGroup = null;
    }
    while (this.targetRingsGroup.children.length > 0) {
      this.targetRingsGroup.remove(this.targetRingsGroup.children[0]);
    }
  }

  private createGhostPreview(rt: InstanceRuntime): void {
    const clone = rt.root.clone(true);
    clone.visible = true;
    clone.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        const ghostMat = new THREE.MeshStandardMaterial({
          color: 0x2563eb,
          transparent: true,
          opacity: 0.45,
          roughness: 0.4,
          depthWrite: false
        });
        obj.material = ghostMat;
        obj.userData = {};
      }
    });
    this.ghostGroup = clone;
    this.scene.add(clone);
    this.updateGhostTransform();
  }

  private updateGhostTransform(): void {
    if (!this.ghostGroup || !this.selectedPartId) return;
    const rt = this.instances.get(this.selectedPartId);
    if (!rt || !rt.def.allowedMounts || rt.def.allowedMounts.length === 0) return;

    const available = rt.def.allowedMounts.filter((m) => this.instances.get(m.instanceId)?.state === 'installed');
    if (available.length === 0) return;

    let mount = available[0];
    if (this.hoveredMountKey) {
      const found = available.find((m) => `${m.instanceId}:${m.node}` === this.hoveredMountKey);
      if (found) mount = found;
    }

    const parentRt = this.instances.get(mount.instanceId);
    const provide = parentRt?.partDef.provides?.find((p) => p.node === mount.node);
    const { targetPos, targetQuat } = this.computeMountWorldTransform(
      rt,
      mount.instanceId,
      mount.node,
      this.heldRotationDeg
    );
    const worldAxis = this.getMountWorldInsertAxis(mount.instanceId, mount.node, provide?.insertAxis);
    const hoverDist = Math.min(provide?.insertDistance ?? 0.04, 0.045);
    this.ghostGroup.position.copy(targetPos).addScaledVector(worldAxis, hoverDist);
    this.ghostGroup.quaternion.copy(targetQuat);
  }

  private playBounceRejectAnimation(targetInstanceId: string, mountNode: string): void {
    if (!this.ghostGroup || !this.selectedPartId) return;
    const rt = this.instances.get(this.selectedPartId);
    if (!rt) return;
    const parentRt = this.instances.get(targetInstanceId);
    const provide = parentRt?.partDef.provides?.find((p) => p.node === mountNode);
    const { targetPos, targetQuat } = this.computeMountWorldTransform(
      rt,
      targetInstanceId,
      mountNode,
      this.heldRotationDeg
    );
    const worldAxis = this.getMountWorldInsertAxis(targetInstanceId, mountNode, provide?.insertAxis);
    const highPos = targetPos.clone().addScaledVector(worldAxis, 0.036);
    const bumpPos = targetPos.clone().addScaledVector(worldAxis, 0.011);
    this.tweens.push({
      object: this.ghostGroup,
      startPos: highPos,
      endPos: bumpPos,
      startQuat: targetQuat.clone(),
      endQuat: targetQuat.clone(),
      elapsed: 0,
      duration: 0.14,
      onComplete: () => {
        if (!this.ghostGroup) return;
        this.tweens.push({
          object: this.ghostGroup,
          startPos: bumpPos,
          endPos: highPos,
          startQuat: targetQuat.clone(),
          endQuat: targetQuat.clone(),
          elapsed: 0,
          duration: 0.18
        });
      }
    });
  }

  private rebuildTargetMarkers(): void {
    while (this.targetRingsGroup.children.length > 0) {
      this.targetRingsGroup.remove(this.targetRingsGroup.children[0]);
    }

    if (this.selectedPartId) {
      const rt = this.instances.get(this.selectedPartId);
      for (const m of rt?.def.allowedMounts || []) {
        const parentRt = this.instances.get(m.instanceId);
        if (!parentRt || parentRt.state !== 'installed') continue;
        const { targetPos, targetQuat } = this.computeMountWorldTransform(rt!, m.instanceId, m.node, 0);
        const sz = rt!.localSize;
        const geo = new THREE.BoxGeometry(
          Math.max(sz.x, 0.012),
          Math.max(sz.y, 0.014),
          Math.max(sz.z, 0.012)
        );
        const mat = new THREE.MeshBasicMaterial({
          color: 0x0ea5e9,
          transparent: true,
          opacity: 0.22,
          depthWrite: false
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.copy(targetPos);
        mesh.quaternion.copy(targetQuat);
        mesh.userData.targetMount = m;
        this.targetRingsGroup.add(mesh);
      }
    }

    if (this.selectedCableId) {
      const cable = this.cables.get(this.selectedCableId);
      if (!cable) return;
      for (const [instId, inst] of this.instances.entries()) {
        if (inst.state !== 'installed') continue;
        for (const prov of inst.partDef.provides || []) {
          const isFromPort = instId === cable.def.from.instanceId && prov.node === cable.def.from.node;
          if (isFromPort && (cable.def.from.fixed || cable.fromConnected)) continue;
          if (!isFromPort && cable.toConnected) continue;
          if (prov.kind === 'port' && prov.interface === cable.def.interface) {
            const pos = this.getNodeWorldPosition(instId, prov.node);
            const ringGeo = new THREE.RingGeometry(0.005, 0.01, 24);
            const ringMat = new THREE.MeshBasicMaterial({
              color: 0x0ea5e9,
              side: THREE.DoubleSide,
              transparent: true,
              opacity: 0.88
            });
            const ring = new THREE.Mesh(ringGeo, ringMat);
            const instQuat = this.getInstanceWorldQuaternion(instId);
            const flatQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
            ring.quaternion.copy(instQuat).multiply(flatQuat);
            const upOff = new THREE.Vector3(0, 0.003, 0).applyQuaternion(instQuat);
            ring.position.copy(pos).add(upOff);
            ring.userData.targetPort = { instanceId: instId, node: prov.node };
            this.targetRingsGroup.add(ring);
          }
        }
      }
    }
  }

  private computeMountWorldTransform(
    rt: InstanceRuntime,
    targetInstanceId: string,
    mountNode: string,
    rotYDeg: number
  ): { targetPos: THREE.Vector3; targetQuat: THREE.Quaternion } {
    const parentRt = this.instances.get(targetInstanceId);
    const node = parentRt?.nodesByName.get(mountNode);
    const targetPos = new THREE.Vector3();
    const targetQuat = new THREE.Quaternion();
    if (node) {
      node.updateWorldMatrix(true, false);
      node.getWorldPosition(targetPos);
      node.getWorldQuaternion(targetQuat);
    }
    const extraRot = new THREE.Quaternion().setFromAxisAngle(
      new THREE.Vector3(0, 1, 0),
      THREE.MathUtils.degToRad(rotYDeg)
    );
    targetQuat.multiply(extraRot);

    const anchorName = rt.partDef.plugsInto?.anchorNode;
    const anchor = anchorName ? rt.nodesByName.get(anchorName) : undefined;
    if (anchor) {
      const offset = anchor.position.clone().applyQuaternion(targetQuat);
      targetPos.sub(offset);
    }
    return { targetPos, targetQuat };
  }

  private snapInstanceImmediate(rt: InstanceRuntime, mount: MountRef, rotYDeg: number): void {
    const { targetPos, targetQuat } = this.computeMountWorldTransform(rt, mount.instanceId, mount.node, rotYDeg);
    rt.root.position.copy(targetPos);
    rt.root.quaternion.copy(targetQuat);
    rt.root.visible = true;
  }

  // --- Pointer / Raycasting ---

  private getPointerNdc(ev: PointerEvent): THREE.Vector2 {
    const rect = this.renderer.domElement.getBoundingClientRect();
    return new THREE.Vector2(
      ((ev.clientX - rect.left) / rect.width) * 2 - 1,
      -((ev.clientY - rect.top) / rect.height) * 2 + 1
    );
  }

  private onPointerDown = (ev: PointerEvent): void => {
    this.pointerDownPos.set(ev.clientX, ev.clientY);
  };

  private getVisibleRaycastRoots(): THREE.Object3D[] {
    const roots: THREE.Object3D[] = [];
    for (const inst of this.instances.values()) {
      if (inst.root.visible) roots.push(inst.root);
    }
    for (const c of this.cables.values()) {
      if (c.group.visible) roots.push(c.group);
    }
    return roots;
  }

  private isDemoInspectTargetAllowed(targetKey: string): boolean {
    if (this.mode !== 'demo' || !this.walkthroughPlayer) return false;
    const step = this.walkthroughPlayer.getSnapshot().currentStep;
    if (!step) return false;
    const inspectWidgets = step.widgets.filter((w) => w.kind === 'inspect-details' && w.allow3dPick !== false);
    if (inspectWidgets.length === 0) return false;
    const target = this.inspectTargets.get(targetKey);
    if (!target) return false;
    const inst = this.instances.get(target.instanceId);
    if (!inst || !inst.root.visible) return false;
    const slot = inst.def.slot || inst.def.id;
    return inspectWidgets.some((w) =>
      (w.zones || []).some((z) => z.slot === slot && (!z.inspectPointId || z.inspectPointId === target.point.id))
    );
  }

  private isDemoCablePickAllowed(): boolean {
    if (this.mode !== 'demo' || !this.walkthroughPlayer) return false;
    const step = this.walkthroughPlayer.getSnapshot().currentStep;
    if (!step) return false;
    return step.widgets.some((w) => w.kind === 'cable-catalog' && w.allow3dPick !== false);
  }

  private onPointerMove = (ev: PointerEvent): void => {
    if (this.mode === 'inspect') {
      const roots = this.getVisibleRaycastRoots();
      this.raycaster.setFromCamera(this.getPointerNdc(ev), this.camera);
      const hits = this.raycaster.intersectObjects(roots, true);
      const hitMesh = hits.length > 0 && hits[0].object instanceof THREE.Mesh ? hits[0].object : null;
      const nextKey = hitMesh ? this.meshToInspectTargetKey.get(hitMesh) || null : null;

      if (nextKey !== this.hoveredDetailKey) {
        this.hoveredDetailKey = nextKey;
        this.updateInspectHighlights();
      }
      this.renderer.domElement.style.cursor = nextKey ? 'pointer' : 'grab';
      return;
    }

    if (this.mode === 'demo') {
      const roots = this.getVisibleRaycastRoots();
      this.raycaster.setFromCamera(this.getPointerNdc(ev), this.camera);
      const hits = this.raycaster.intersectObjects(roots, true);
      let nextKey: string | null = null;
      let hitCableId: string | null = null;

      if (hits.length > 0) {
        const hitObj = hits[0].object;
        if (this.isDemoCablePickAllowed() && typeof hitObj.userData.cableId === 'string') {
          hitCableId = hitObj.userData.cableId;
        } else if (hitObj instanceof THREE.Mesh) {
          const rawKey = this.meshToInspectTargetKey.get(hitObj) || null;
          if (rawKey && this.isDemoInspectTargetAllowed(rawKey)) {
            nextKey = rawKey;
          }
        }
      }

      if (nextKey !== this.hoveredDetailKey) {
        this.hoveredDetailKey = nextKey;
        this.updateInspectHighlights();
      }
      this.renderer.domElement.style.cursor = nextKey || hitCableId ? 'pointer' : 'grab';
      return;
    }

    if (this.mode !== 'practice') return;
    if (!this.selectedPartId) return;

    this.raycaster.setFromCamera(this.getPointerNdc(ev), this.camera);
    const hits = this.raycaster.intersectObjects(this.targetRingsGroup.children, false);
    if (hits.length > 0 && hits[0].object.userData.targetMount) {
      const m = hits[0].object.userData.targetMount as MountRef;
      const key = `${m.instanceId}:${m.node}`;
      if (this.hoveredMountKey !== key) {
        this.hoveredMountKey = key;
        this.updateGhostTransform();
      }
      this.renderer.domElement.style.cursor = 'pointer';
    } else {
      this.renderer.domElement.style.cursor = 'grab';
    }
  };

  private onPointerUp = (ev: PointerEvent): void => {
    const moved = Math.hypot(ev.clientX - this.pointerDownPos.x, ev.clientY - this.pointerDownPos.y);
    if (moved > 6) return;

    if (this.mode === 'inspect') {
      const roots = this.getVisibleRaycastRoots();
      this.raycaster.setFromCamera(this.getPointerNdc(ev), this.camera);
      const hits = this.raycaster.intersectObjects(roots, true);
      const hitMesh = hits.length > 0 && hits[0].object instanceof THREE.Mesh ? hits[0].object : null;
      const hitKey = hitMesh ? this.meshToInspectTargetKey.get(hitMesh) || null : null;
      if (hitKey) {
        const target = this.inspectTargets.get(hitKey);
        if (target) {
          this.focusInspectDetail(target.instanceId, target.point, target.detail);
        }
      }
      return;
    }

    if (this.mode === 'demo') {
      const roots = this.getVisibleRaycastRoots();
      this.raycaster.setFromCamera(this.getPointerNdc(ev), this.camera);
      const hits = this.raycaster.intersectObjects(roots, true);
      if (hits.length > 0) {
        const hitObj = hits[0].object;
        if (this.isDemoCablePickAllowed() && typeof hitObj.userData.cableId === 'string') {
          this.demoSelectCable(hitObj.userData.cableId);
          return;
        }
        if (hitObj instanceof THREE.Mesh) {
          const rawKey = this.meshToInspectTargetKey.get(hitObj) || null;
          if (rawKey && this.isDemoInspectTargetAllowed(rawKey)) {
            const target = this.inspectTargets.get(rawKey);
            const inst = target ? this.instances.get(target.instanceId) : undefined;
            if (target && inst) {
              this.demoFocusInspect(inst.def.slot || inst.def.id, target.point.id, target.detail.id);
            }
          }
        }
      }
      return;
    }

    if (this.mode !== 'practice') return;

    const ndc = this.getPointerNdc(ev);
    this.raycaster.setFromCamera(ndc, this.camera);

    // 1. Doel-highlights (slot of poort) bij geselecteerd onderdeel/kabel
    if (this.selectedPartId || this.selectedCableId) {
      const targetHits = this.raycaster.intersectObjects(this.targetRingsGroup.children, false);
      if (targetHits.length > 0) {
        const ud = targetHits[0].object.userData;
        if (ud.targetMount) {
          this.tryMountSelectedPart(ud.targetMount.instanceId, ud.targetMount.node);
          return;
        }
        if (ud.targetPort) {
          this.tryConnectSelectedCable(ud.targetPort.instanceId, ud.targetPort.node);
          return;
        }
      }
    }

    // 2. Klemmen, kabels, verwijderbare onderdelen, of CPU-koeler
    const clickableObjects: THREE.Object3D[] = [];
    for (const inst of this.instances.values()) {
      if (inst.root.visible) clickableObjects.push(inst.root);
    }
    for (const c of this.cables.values()) {
      if (c.group.visible) clickableObjects.push(c.group);
    }

    const hits = this.raycaster.intersectObjects(clickableObjects, true);
    if (hits.length === 0) return;

    const hitObj = hits[0].object;
    if (hitObj.userData.splitCableId) {
      const scId = hitObj.userData.splitCableId as string;
      const sc = this.cables.get(scId);
      if (sc && sc.def.splitConnector && !sc.toConnected && (this.selectedCableId === scId || !sc.splitJoined)) {
        if (this.selectedCableId !== scId) {
          this.selectCable(scId);
        }
        this.toggleCableSplitJoin(scId);
        return;
      }
    }
    if (hitObj.userData.cableId) {
      this.selectCable(hitObj.userData.cableId);
      return;
    }
    if (hitObj.userData.latchKey) {
      this.toggleLatch(hitObj.userData.latchKey);
      return;
    }

    // Controleer of op de Wraith Stealth koeler of Socket AM4 / processor werd geklikt
    const cpuNodes = new Set(['cpu_wraith_stealth', 'grp_wraith_cooler', 'grp_cpu_ryzen', 'socket_am4']);
    let cur: THREE.Object3D | null = hitObj;
    while (cur) {
      if (cpuNodes.has(cur.name)) {
        this.setFeedback(
          'info',
          'Processor en koeler blijven gemonteerd',
          'In Labo Assemblage laat je de AMD Ryzen 3 4300G en de Wraith Stealth koeler op het moederbord zitten. De CPU_FAN-kabel kan je wel los- en vastmaken (in Stap 3.6 zie je de processor en koelpasta van dichtbij).'
        );
        this.emitSnapshot();
        return;
      }
      cur = cur.parent;
    }

    // Controleer of de student op een verwijderbaar onderdeel klikte (bv. zijpaneel, RAM, SSD, PSU, moederbord)
    const instId = hitObj.userData.instanceId as string | undefined;
    if (instId) {
      const rt = this.instances.get(instId);
      if (rt && this.isInstanceRemovableInCurrentMode(rt) && rt.state === 'installed') {
        this.tryRemovePart(instId);
        return;
      }
    }
  };

  // --- Camera & Animatielus ---

  private tweenCamera(endPos: THREE.Vector3, endTarget: THREE.Vector3, duration = 0.55): void {
    this.continuousZoomDir = 0;
    this.cameraTween = {
      startPos: this.camera.position.clone(),
      endPos,
      startTarget: this.controls.target.clone(),
      endTarget,
      elapsed: 0,
      duration
    };
  }

  private handleResize(): void {
    const w = Math.max(this.container.clientWidth, 1);
    const h = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private animate = (): void => {
    this.rafId = requestAnimationFrame(this.animate);
    const dt = Math.min(this.clock.getDelta(), 0.05);

    if (this.cameraTween) {
      this.cameraTween.elapsed += dt;
      const t = Math.min(this.cameraTween.elapsed / this.cameraTween.duration, 1);
      const ease = 1 - Math.pow(1 - t, 3);
      this.camera.position.lerpVectors(this.cameraTween.startPos, this.cameraTween.endPos, ease);
      this.controls.target.lerpVectors(this.cameraTween.startTarget, this.cameraTween.endTarget, ease);
      this.camera.lookAt(this.controls.target);
      if (t >= 1) {
        this.cameraTween = null;
        this.controls.update();
      }
    } else {
      if (this.continuousZoomDir !== 0) {
        const offset = this.camera.position.clone().sub(this.controls.target);
        const dist = offset.length();
        if (dist > 1e-5) {
          const zoomRate = 1.15;
          const scale = Math.exp(-this.continuousZoomDir * zoomRate * dt);
          const minD = Math.max(this.controls.minDistance, 0.02);
          const maxD = Math.max(this.controls.maxDistance, minD);
          const nextDist = THREE.MathUtils.clamp(dist * scale, minD, maxD);
          offset.setLength(nextDist);
          this.camera.position.copy(this.controls.target).add(offset);
        }
      }
      this.controls.update();
    }

    for (let i = this.tweens.length - 1; i >= 0; i--) {
      const tw = this.tweens[i];
      tw.elapsed += dt;
      const t = Math.min(tw.elapsed / tw.duration, 1);
      const ease = 1 - Math.pow(1 - t, 3);
      tw.object.position.lerpVectors(tw.startPos, tw.endPos, ease);
      tw.object.quaternion.slerpQuaternions(tw.startQuat, tw.endQuat, ease);
      tw.onUpdate?.(ease);
      if (t >= 1) {
        const done = tw.onComplete;
        this.tweens.splice(i, 1);
        done?.();
      }
    }

    for (const latch of this.latches.values()) {
      const diff = latch.targetAngle - latch.currentAngle;
      if (Math.abs(diff) > 0.002) {
        latch.currentAngle += diff * Math.min(1, dt * 12);
        for (const obj of latch.latchObjects) {
          const sign = obj.name.endsWith('_top') ? -1 : 1;
          obj.rotation.x = sign * latch.currentAngle;
        }
      }
    }

    this.workbenchGroup.visible = this.camera.position.y >= -0.004;

    this.renderer.render(this.scene, this.camera);
    this.emitOverlays();
  };

  private emitOverlays(): void {
    if (this.overlayListeners.size === 0 || !this.assembly) return;
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    const overlays: ProjectedOverlay[] = [];

    const project = (worldPos: THREE.Vector3): { x: number; y: number; visible: boolean } => {
      const v = worldPos.clone().project(this.camera);
      const visible = v.z >= -1 && v.z <= 1;
      return {
        x: (v.x * 0.5 + 0.5) * width,
        y: (-v.y * 0.5 + 0.5) * height,
        visible
      };
    };

    if (this.mode === 'practice' && this.selectedPartId) {
      const rt = this.instances.get(this.selectedPartId);
      const mounts = (rt?.def.allowedMounts || []).filter((m) => this.instances.get(m.instanceId)?.state === 'installed');
      mounts.forEach((m, idx) => {
        const parentRt = this.instances.get(m.instanceId);
        const prov = parentRt?.partDef.provides?.find((p) => p.node === m.node);
        const zStagger = mounts.length > 1 ? (idx - (mounts.length - 1) / 2) * 0.048 : 0;
        const axis = this.getMountWorldInsertAxis(m.instanceId, m.node, prov?.insertAxis);
        const wp = this.getNodeWorldPosition(m.instanceId, m.node)
          .addScaledVector(axis, 0.02)
          .add(new THREE.Vector3(0, 0, zStagger));
        const p = project(wp);
        const shortLabel = (prov?.label || m.node).replace(/^DIMM-slot\s+/i, '');
        overlays.push({
          id: `mount:${m.instanceId}:${m.node}`,
          kind: 'mount-target',
          label: `Plaats: ${shortLabel}`,
          x: p.x,
          y: p.y,
          visible: p.visible,
          onClick: () => this.tryMountSelectedPart(m.instanceId, m.node)
        });
      });
    }

    if (this.mode === 'practice' && this.selectedCableId) {
      const cable = this.cables.get(this.selectedCableId);
      if (cable) {
        if (cable.def.splitConnector && !cable.splitJoined && !cable.toConnected && cable.splitPartGroup) {
          cable.splitPartGroup.updateWorldMatrix(true, false);
          const sp = new THREE.Vector3(0, 0.016, 0.006).applyMatrix4(cable.splitPartGroup.matrixWorld);
          const p = project(sp);
          overlays.push({
            id: `split:${cable.def.id}`,
            kind: 'mount-target',
            label: '▶◀ Klik 20+4 samen',
            x: p.x,
            y: p.y,
            visible: p.visible,
            onClick: () => this.toggleCableSplitJoin(cable.def.id)
          });
        }
        for (const [instId, inst] of this.instances.entries()) {
          if (inst.state !== 'installed') continue;
          for (const prov of inst.partDef.provides || []) {
            const isFromPort = instId === cable.def.from.instanceId && prov.node === cable.def.from.node;
            if (isFromPort && (cable.def.from.fixed || cable.fromConnected)) continue;
            if (!isFromPort && cable.toConnected) continue;
            if (prov.kind === 'port' && prov.interface === cable.def.interface) {
              const upOff = new THREE.Vector3(0, 0.014, 0).applyQuaternion(this.getInstanceWorldQuaternion(instId));
              const wp = this.getNodeWorldPosition(instId, prov.node).add(upOff);
              const p = project(wp);
              overlays.push({
                id: `port:${instId}:${prov.node}`,
                kind: 'port-target',
                label: prov.label.replace(' (4-pin)', ''),
                x: p.x,
                y: p.y,
                visible: p.visible,
                onClick: () => this.tryConnectSelectedCable(instId, prov.node)
              });
            }
          }
        }
      }
    }

    if (this.mode === 'demo' && this.demoActiveHighlights.length > 0) {
      this.demoActiveHighlights.forEach((hl, idx) => {
        if (!hl.label) return;
        if (hl.cableId) {
          const cable = this.cables.get(hl.cableId);
          if (!cable || !cable.group.visible) return;
          cable.toPlugGroup.updateWorldMatrix(true, false);
          const plugPos = new THREE.Vector3();
          cable.toPlugGroup.getWorldPosition(plugPos);
          plugPos.y += 0.022;
          const p = project(plugPos);
          overlays.push({
            id: `demo-callout:${idx}:cable:${hl.cableId}:${hl.label}`,
            kind: 'demo-callout',
            label: hl.label,
            color: hl.color || '#d97706',
            x: p.x,
            y: p.y,
            visible: p.visible,
            onClick: () => {
              this.demoSelectCable(cable.def.id);
            }
          });
          return;
        }
        const inst = this.getInstanceBySlot(hl.slot);
        if (!inst || !inst.root.visible) return;

        let anchorWorld: THREE.Vector3 | null = null;
        if (hl.inspectPointId && hl.detailId) {
          const ip = inst.partDef.inspectPoints?.find((p) => p.id === hl.inspectPointId);
          const det = ip?.details?.find((d) => d.id === hl.detailId);
          const nodeName = det?.node || ip?.node;
          if (nodeName && inst.nodesByName.has(nodeName)) {
            anchorWorld = this.getNodeWorldPosition(inst.def.id, nodeName);
          }
        } else if (hl.inspectPointId) {
          const ip = inst.partDef.inspectPoints?.find((p) => p.id === hl.inspectPointId);
          if (ip && inst.nodesByName.has(ip.node)) {
            anchorWorld = this.getNodeWorldPosition(inst.def.id, ip.node);
          }
        } else if (hl.nodes && hl.nodes.length > 0) {
          const box = new THREE.Box3();
          let any = false;
          for (const n of hl.nodes) {
            const obj = inst.nodesByName.get(n);
            if (obj) {
              box.expandByObject(obj);
              any = true;
            }
          }
          if (any) {
            const c = box.getCenter(new THREE.Vector3());
            anchorWorld = new THREE.Vector3(c.x, box.max.y + 0.012, c.z);
          }
        }
        if (!anchorWorld) {
          const box = new THREE.Box3().setFromObject(inst.root);
          const c = box.getCenter(new THREE.Vector3());
          anchorWorld = new THREE.Vector3(c.x, box.max.y + 0.025, c.z);
        }

        const p = project(anchorWorld);
        overlays.push({
          id: `demo-callout:${idx}:${hl.slot}:${hl.inspectPointId || ''}:${hl.detailId || ''}:${hl.label}`,
          kind: 'demo-callout',
          label: hl.label,
          color: hl.color || '#2563eb',
          x: p.x,
          y: p.y,
          visible: p.visible,
          onClick: () => {
            this.demoFocusInspect(hl.slot, hl.inspectPointId, hl.detailId);
          }
        });
      });
    }

    if (this.mode === 'demo' && this.demoHighlightedCableId) {
      const cable = this.cables.get(this.demoHighlightedCableId);
      if (cable && cable.group.visible) {
        cable.toPlugGroup.updateWorldMatrix(true, false);
        const plugPos = new THREE.Vector3();
        cable.toPlugGroup.getWorldPosition(plugPos);
        plugPos.y += 0.018;
        const p = project(plugPos);
        overlays.push({
          id: `demo-cable-callout:${cable.def.id}`,
          kind: 'demo-callout',
          label: cable.def.label,
          color: '#2563eb',
          x: p.x,
          y: p.y,
          visible: p.visible,
          onClick: () => {
            this.demoSelectCable(cable.def.id);
          }
        });
      }
    }

    for (const listener of this.overlayListeners) {
      listener(overlays);
    }
  }

  private setFeedback(level: FeedbackLevel, title: string, body: string): void {
    this.lastFeedback = { level, title, body };
  }

  // --- Demo / Walkthrough-modus ondersteuning ---

  public demoNextStep(): void {
    if (this.mode !== 'demo') this.setMode('demo');
    this.walkthroughPlayer?.nextStep();
  }

  public demoPrevStep(): void {
    if (this.mode !== 'demo') this.setMode('demo');
    this.walkthroughPlayer?.prevStep();
  }

  public demoGoToStep(stepIndex: number): void {
    if (this.mode !== 'demo') this.setMode('demo');
    void this.walkthroughPlayer?.goToStep(stepIndex, true);
  }

  public demoGoToPhase(phaseIndex: number): void {
    if (this.mode !== 'demo') this.setMode('demo');
    this.walkthroughPlayer?.goToPhase(phaseIndex);
  }

  public demoReplayStep(): void {
    if (this.mode !== 'demo') return;
    this.walkthroughPlayer?.replayCurrentStep();
  }

  public demoStartAnimationNow(): void {
    if (this.mode !== 'demo') return;
    this.walkthroughPlayer?.startAnimationNow();
  }

  public demoFocusInspect(
    slot: string,
    inspectPointId?: string,
    detailId?: string,
    camera?: WalkthroughCameraTarget
  ): void {
    if (this.mode !== 'demo') return;
    this.walkthroughPlayer?.focusInspect(slot, inspectPointId, detailId, camera);
  }

  public demoSetCpuPose(pose: CpuDemoPose): void {
    if (this.mode !== 'demo') return;
    this.walkthroughPlayer?.setCpuDemoPose(pose);
  }

  public demoToggleInventorySlot(slot: string): void {
    if (this.mode !== 'demo') return;
    this.walkthroughPlayer?.toggleInventorySlot(slot);
  }

  public demoToggleSelfCheckItem(index: number): void {
    if (this.mode !== 'demo') return;
    this.walkthroughPlayer?.toggleSelfCheckItem(index);
  }

  public demoToggleAssignmentPhoto(photoId: string): void {
    if (this.mode !== 'demo') return;
    this.walkthroughPlayer?.toggleAssignmentPhoto(photoId);
  }

  public demoToggleAssignmentTask(taskId: string): void {
    if (this.mode !== 'demo') return;
    this.walkthroughPlayer?.toggleAssignmentTask(taskId);
  }

  public demoResetAssignmentProgress(): void {
    if (this.mode !== 'demo') return;
    this.walkthroughPlayer?.resetAssignmentProgress();
  }

  public demoSelectFault(faultId: string): void {
    if (this.mode !== 'demo') return;
    this.walkthroughPlayer?.selectFault(faultId);
  }

  public demoSelectCable(cableId: string, focusEnd?: 'from' | 'to'): void {
    if (this.mode !== 'demo') return;
    this.walkthroughPlayer?.selectCable(cableId, focusEnd);
  }

  public demoResetStepOverview(): void {
    if (this.mode !== 'demo') return;
    this.walkthroughPlayer?.resetStepOverview();
  }

  private createWalkthroughHost(): WalkthroughHost {
    return {
      getPartBySlot: (slot) => this.getInstanceBySlot(slot)?.partDef || null,
      applyDemoSceneState: (state, camera) => this.applyDemoSceneState(state, camera),
      playDemoActions: (actions, endState, finalCamera, _token, isStillActive) =>
        this.playDemoActions(actions, endState, finalCamera, isStillActive || (() => true)),
      focusDemoInspect: (slot, inspectPointId, detailId, camera) =>
        this.focusDemoInspectInternal(slot, inspectPointId, detailId, camera),
      focusDemoCable: (cableId, focusEnd) => this.focusDemoCableInternal(cableId, focusEnd),
      resetDemoStepOverview: (state, camera) => this.resetDemoStepOverviewInternal(state, camera),
      setCpuDemoPoseInteractive: (pose) => this.setCpuDemoPoseInteractive(pose),
      focusDemoFault: (fault) => this.focusDemoFaultInternal(fault),
      notifyDemoChanged: () => this.emitSnapshot()
    };
  }

  private setMonitorScreen(slot: string, screenState: MonitorScreenState): void {
    const inst = this.getInstanceBySlot(slot);
    if (!inst) return;
    const screenObj = inst.nodesByName.get('monitor_screen_surface');
    const tex = this.screenRenderer.getTexture(screenState);
    const isLit = screenState !== 'off';
    if (screenObj) {
      screenObj.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          const mats = Array.isArray(child.material) ? child.material : [child.material];
          for (const m of mats) {
            if (m instanceof THREE.MeshStandardMaterial && m.name.includes('monitor_screen')) {
              m.map = tex;
              m.emissiveMap = isLit ? tex : null;
              m.emissive = new THREE.Color(isLit ? 0xffffff : 0x000000);
              m.emissiveIntensity = isLit ? 0.55 : 0;
              m.needsUpdate = true;
            }
          }
        }
      });
    }
    const ledObj = inst.nodesByName.get('monitor_power_led');
    const ledStyle = this.screenRenderer.getLedColor(screenState);
    if (ledObj) {
      ledObj.traverse((child) => {
        if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshStandardMaterial) {
          child.material.color.setHex(ledStyle.color);
          child.material.emissive.setHex(ledStyle.emissive);
          child.material.emissiveIntensity = ledStyle.intensity;
          child.material.needsUpdate = true;
        }
      });
    }
  }

  private setSwitchState(slot: string, nodeName: string, state: 'on' | 'off', immediate = true, duration = 0.35): Promise<void> {
    const inst = this.getInstanceBySlot(slot);
    const paddle = inst?.nodesByName.get(nodeName);
    if (!paddle) return Promise.resolve();
    const targetRad = THREE.MathUtils.degToRad(state === 'on' ? -13 : 13);
    const endQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, targetRad, 0));
    if (immediate) {
      paddle.quaternion.copy(endQuat);
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      this.tweens.push({
        object: paddle,
        startPos: paddle.position.clone(),
        endPos: paddle.position.clone(),
        startQuat: paddle.quaternion.clone(),
        endQuat,
        elapsed: 0,
        duration,
        onComplete: () => resolve()
      });
    });
  }

  private setFastenerStateImmediate(
    slot: string,
    nodeName: string,
    state: 'tightened' | 'loosened',
    axis: [number, number, number] = [-1, 0, 0],
    distance = 0.014
  ): void {
    const inst = this.getInstanceBySlot(slot);
    const obj = inst?.nodesByName.get(nodeName);
    if (!inst || !obj) return;
    if (!obj.userData.fastenerRestPos) {
      obj.userData.fastenerRestPos = obj.position.clone();
      obj.userData.fastenerRestQuat = obj.quaternion.clone();
    }
    const restPos = (obj.userData.fastenerRestPos as THREE.Vector3).clone();
    const restQuat = (obj.userData.fastenerRestQuat as THREE.Quaternion).clone();
    const axisVec = new THREE.Vector3(...axis).normalize();
    const key = `${slot}:${nodeName}`;
    this.touchedFasteners.set(key, { slot, node: nodeName, axis, distance });

    if (state === 'loosened') {
      obj.position.copy(restPos).addScaledVector(axisVec, distance);
      obj.quaternion.copy(restQuat);
    } else {
      obj.position.copy(restPos);
      obj.quaternion.copy(restQuat);
    }
    obj.updateMatrixWorld(true);
  }

  private async animateTurnFastener(act: WalkthroughAction, isStillActive: () => boolean): Promise<void> {
    if (!act.slot) return;
    const inst = this.getInstanceBySlot(act.slot);
    if (!inst) return;
    const nodeNames = act.nodes && act.nodes.length > 0 ? act.nodes : act.node ? [act.node] : [];
    if (nodeNames.length === 0) return;

    const loosen = act.direction !== 'tighten';
    const axisArr: [number, number, number] = act.axis || [-1, 0, 0];
    const axisVec = new THREE.Vector3(...axisArr).normalize();
    const distance = act.distance ?? 0.014;
    const turns = act.turns ?? 2.2;
    const totalDur = Math.max(0.45, act.duration ?? 1.2);
    const perScrewDur = totalDur / nodeNames.length;

    const prevHighlights = [...this.demoActiveHighlights];
    for (const nodeName of nodeNames) {
      if (!isStillActive()) break;
      const obj = inst.nodesByName.get(nodeName);
      if (!obj) continue;
      if (!obj.userData.fastenerRestPos) {
        obj.userData.fastenerRestPos = obj.position.clone();
        obj.userData.fastenerRestQuat = obj.quaternion.clone();
      }
      const restPos = (obj.userData.fastenerRestPos as THREE.Vector3).clone();
      const restQuat = (obj.userData.fastenerRestQuat as THREE.Quaternion).clone();
      this.touchedFasteners.set(`${act.slot}:${nodeName}`, {
        slot: act.slot,
        node: nodeName,
        axis: axisArr,
        distance
      });

      // Licht de duimschroef op met een duidelijk kleuraccent tijdens het los-/vastdraaien
      this.demoActiveHighlights = [
        ...prevHighlights,
        {
          slot: act.slot,
          nodes: [nodeName],
          label: loosen ? 'Duimschroef losdraaien' : 'Duimschroef vastdraaien',
          color: '#f59e0b'
        }
      ];
      this.updateInspectHighlights();

      const startShift = loosen ? 0 : distance;
      const endShift = loosen ? distance : 0;
      const spinSign = loosen ? -1 : 1;
      const totalAngle = spinSign * turns * Math.PI * 2;
      const startTime = performance.now();

      await new Promise<void>((resolve) => {
        const stepFrame = () => {
          if (!isStillActive()) {
            resolve();
            return;
          }
          const t = Math.min(1, (performance.now() - startTime) / (perScrewDur * 1000));
          const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
          const shift = startShift + (endShift - startShift) * ease;
          const angle = totalAngle * ease;
          const spinQuat = new THREE.Quaternion().setFromAxisAngle(axisVec, angle);
          obj.position.copy(restPos).addScaledVector(axisVec, shift);
          obj.quaternion.copy(spinQuat).multiply(restQuat);
          obj.updateMatrixWorld(true);
          if (t >= 1) {
            obj.position.copy(restPos).addScaledVector(axisVec, endShift);
            obj.quaternion.copy(restQuat);
            obj.updateMatrixWorld(true);
            resolve();
          } else {
            requestAnimationFrame(stepFrame);
          }
        };
        requestAnimationFrame(stepFrame);
      });
    }

    if (isStillActive()) {
      this.demoActiveHighlights = prevHighlights;
      this.updateInspectHighlights();
    }
  }

  private setLedState(slot: string, nodeName: string, state: 'on' | 'off'): void {
    const inst = this.getInstanceBySlot(slot);
    const ledObj = inst?.nodesByName.get(nodeName);
    if (!ledObj) return;
    const isOn = state === 'on';
    ledObj.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        for (const m of mats) {
          if (m instanceof THREE.MeshStandardMaterial) {
            m.color.setHex(isOn ? 0x5cc8ff : 0x1b2330);
            m.emissive.setHex(isOn ? 0x2596ff : 0x000000);
            m.emissiveIntensity = isOn ? 1.8 : 0;
            m.needsUpdate = true;
          }
        }
      }
    });
  }

  private clearPressPulse(): void {
    if (this.activePressPulse) {
      this.scene.remove(this.activePressPulse);
      this.activePressPulse.geometry.dispose();
      const mat = this.activePressPulse.material;
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
      else mat.dispose();
      this.activePressPulse = null;
    }
  }

  private animatePressButton(act: WalkthroughAction, isStillActive: () => boolean): Promise<void> {
    if (!act.slot || !act.node) return Promise.resolve();
    const inst = this.getInstanceBySlot(act.slot);
    const btn = inst?.nodesByName.get(act.node);
    if (!inst || !btn) return Promise.resolve();

    if (!btn.userData.restPos) {
      btn.userData.restPos = btn.position.clone();
    }
    const restPos = (btn.userData.restPos as THREE.Vector3).clone();
    const axis = act.pressAxis
      ? new THREE.Vector3(...act.pressAxis).normalize()
      : new THREE.Vector3(-1, 0, 0);
    const dist = act.pressDistance ?? 0.0028;
    const pressedPos = restPos.clone().addScaledVector(axis, dist);
    const totalDur = act.duration ?? 0.85;
    const downDur = totalDur * 0.42;
    const upDur = totalDur * 0.58;

    // Plaats een subtiele lichtgevende klikring op het knopoppervlak zodat de drukactie direct opvalt
    this.clearPressPulse();
    this.scene.updateMatrixWorld(true);
    const btnWorld = btn.getWorldPosition(new THREE.Vector3());
    const instQuat = inst.root.getWorldQuaternion(new THREE.Quaternion());
    const worldOutward = axis.clone().negate().applyQuaternion(instQuat).normalize();
    const ringGeo = new THREE.RingGeometry(0.006, 0.0095, 28);
    const ringMat = new THREE.MeshBasicMaterial({
      color: act.state === 'off' ? 0xf59e0b : 0x38bdf8,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthTest: false
    });
    const pulse = new THREE.Mesh(ringGeo, ringMat);
    pulse.position.copy(btnWorld).addScaledVector(worldOutward, 0.003);
    pulse.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), worldOutward);
    pulse.renderOrder = 25;
    this.scene.add(pulse);
    this.activePressPulse = pulse;

    return (async () => {
      await new Promise<void>((resolve) => {
        this.tweens.push({
          object: btn,
          startPos: restPos.clone(),
          endPos: pressedPos.clone(),
          startQuat: btn.quaternion.clone(),
          endQuat: btn.quaternion.clone(),
          elapsed: 0,
          duration: downDur,
          onUpdate: (t) => {
            if (this.activePressPulse === pulse) {
              const s = 1 + t * 0.7;
              pulse.scale.set(s, s, s);
              ringMat.opacity = 0.9 * (1 - t * 0.25);
            }
          },
          onComplete: () => resolve()
        });
      });

      if (!isStillActive()) {
        btn.position.copy(restPos);
        this.clearPressPulse();
        return;
      }

      if (act.ledNode && (act.state === 'on' || act.state === 'off')) {
        this.setLedState(act.slot!, act.ledNode, act.state);
      }

      await new Promise<void>((resolve) => {
        this.tweens.push({
          object: btn,
          startPos: pressedPos.clone(),
          endPos: restPos.clone(),
          startQuat: btn.quaternion.clone(),
          endQuat: btn.quaternion.clone(),
          elapsed: 0,
          duration: upDur,
          onUpdate: (t) => {
            if (this.activePressPulse === pulse) {
              const s = 1.7 + t * 0.9;
              pulse.scale.set(s, s, s);
              ringMat.opacity = Math.max(0, 0.68 * (1 - t));
            }
          },
          onComplete: () => {
            btn.position.copy(restPos);
            this.clearPressPulse();
            resolve();
          }
        });
      });
    })();
  }

  private getCpuDemoTransforms(pose: CpuDemoPose): {
    coolerPos: THREE.Vector3;
    coolerQuat: THREE.Quaternion;
    screwLiftY: number;
    leverRadX: number;
    cpuPos: THREE.Vector3;
    cpuQuat: THREE.Quaternion;
    showSpreadPaste: boolean;
    showPeaPaste: boolean;
  } {
    // Lokale posities binnen cpu_wraith_stealth (in meters)
    if (pose === 'cooler-lifted' || pose === 'paste-closeup') {
      return {
        coolerPos: new THREE.Vector3(0.056, 0.068, -0.022),
        coolerQuat: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.18, 0, -0.26)),
        screwLiftY: 0.008,
        leverRadX: 0,
        cpuPos: new THREE.Vector3(0, 0.004, 0.001),
        cpuQuat: new THREE.Quaternion(),
        showSpreadPaste: true,
        showPeaPaste: false
      };
    }
    if (pose === 'paste-apply') {
      return {
        coolerPos: new THREE.Vector3(0.064, 0.074, -0.024),
        coolerQuat: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.16, 0, -0.30)),
        screwLiftY: 0.008,
        leverRadX: 0,
        cpuPos: new THREE.Vector3(0, 0.004, 0.001),
        cpuQuat: new THREE.Quaternion(),
        showSpreadPaste: false,
        showPeaPaste: true
      };
    }
    if (pose === 'cpu-lifted') {
      return {
        coolerPos: new THREE.Vector3(0.068, 0.075, -0.026),
        coolerQuat: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.16, 0, -0.32)),
        screwLiftY: 0.008,
        leverRadX: -Math.PI / 2,
        cpuPos: new THREE.Vector3(-0.006, 0.036, 0.004),
        cpuQuat: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.28, 0.14, 0.24)),
        showSpreadPaste: false,
        showPeaPaste: false
      };
    }
    return {
      coolerPos: new THREE.Vector3(0, 0, 0),
      coolerQuat: new THREE.Quaternion(),
      screwLiftY: 0,
      leverRadX: 0,
      cpuPos: new THREE.Vector3(0, 0.004, 0.001),
      cpuQuat: new THREE.Quaternion(),
      showSpreadPaste: true,
      showPeaPaste: false
    };
  }

  private applyCpuDemoPoseImmediate(pose: CpuDemoPose): void {
    this.currentCpuDemoPose = pose;
    const mb = this.getInstanceBySlot('motherboard');
    if (!mb) return;
    const cooler = mb.nodesByName.get('grp_wraith_cooler');
    const lever = mb.nodesByName.get('am4_retention_lever');
    const cpu = mb.nodesByName.get('grp_cpu_ryzen');
    const spreadPaste = mb.nodesByName.get('cpu_thermal_paste');
    const peaPaste = mb.nodesByName.get('cpu_thermal_paste_pea');
    const syringe = this.getInstanceBySlot('thermal-paste');
    const tf = this.getCpuDemoTransforms(pose);
    if (cooler) {
      cooler.position.copy(tf.coolerPos);
      cooler.quaternion.copy(tf.coolerQuat);
    }
    for (let i = 0; i < 4; i++) {
      const sc = mb.nodesByName.get(`wraith_screw_${i}`);
      if (sc) sc.position.y = tf.screwLiftY;
    }
    if (lever) {
      lever.rotation.set(tf.leverRadX, 0, 0);
    }
    if (cpu) {
      cpu.position.copy(tf.cpuPos);
      cpu.quaternion.copy(tf.cpuQuat);
    }
    if (spreadPaste) {
      spreadPaste.visible = tf.showSpreadPaste;
      spreadPaste.scale.set(1, 1, 1);
    }
    if (peaPaste) {
      peaPaste.visible = tf.showPeaPaste;
      peaPaste.scale.set(1, 1, 1);
    }
    if (syringe) {
      syringe.root.visible = false;
      const plunger = syringe.nodesByName.get('syringe_plunger');
      if (plunger) plunger.position.y = 0.085;
    }
    this.scene.updateMatrixWorld(true);
    const fanCable = this.cables.get('cable-cpu-fan');
    if (fanCable && fanCable.group.visible) {
      this.rebuildCableGeometry(fanCable);
    }
  }

  private animateCpuDemoPose(
    pose: CpuDemoPose,
    duration = 0.95,
    isStillActive: () => boolean = () => true
  ): Promise<void> {
    const prevPose = this.currentCpuDemoPose;
    this.currentCpuDemoPose = pose;
    const mb = this.getInstanceBySlot('motherboard');
    if (!mb) return Promise.resolve();
    const cooler = mb.nodesByName.get('grp_wraith_cooler');
    const lever = mb.nodesByName.get('am4_retention_lever');
    const cpu = mb.nodesByName.get('grp_cpu_ryzen');
    const spreadPaste = mb.nodesByName.get('cpu_thermal_paste');
    const peaPaste = mb.nodesByName.get('cpu_thermal_paste_pea');
    const syringe = this.getInstanceBySlot('thermal-paste');
    const tf = this.getCpuDemoTransforms(pose);

    const refreshFanCable = () => {
      const fanCable = this.cables.get('cable-cpu-fan');
      if (fanCable && fanCable.group.visible) {
        this.rebuildCableGeometry(fanCable);
      }
    };

    const tweenCore = (dur: number): Promise<void> => {
      const promises: Promise<void>[] = [];
      if (cooler) {
        promises.push(
          new Promise((resolve) => {
            this.tweens.push({
              object: cooler,
              startPos: cooler.position.clone(),
              endPos: tf.coolerPos.clone(),
              startQuat: cooler.quaternion.clone(),
              endQuat: tf.coolerQuat.clone(),
              elapsed: 0,
              duration: dur,
              onUpdate: (ease) => {
                for (let i = 0; i < 4; i++) {
                  const sc = mb.nodesByName.get(`wraith_screw_${i}`);
                  if (sc) sc.position.y = THREE.MathUtils.lerp(sc.position.y, tf.screwLiftY, ease);
                }
                refreshFanCable();
              },
              onComplete: () => {
                refreshFanCable();
                resolve();
              }
            });
          })
        );
      }
      if (lever) {
        const endLeverQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(tf.leverRadX, 0, 0));
        promises.push(
          new Promise((resolve) => {
            this.tweens.push({
              object: lever,
              startPos: lever.position.clone(),
              endPos: lever.position.clone(),
              startQuat: lever.quaternion.clone(),
              endQuat: endLeverQuat,
              elapsed: 0,
              duration: dur * 0.65,
              onComplete: () => resolve()
            });
          })
        );
      }
      if (cpu) {
        promises.push(
          new Promise((resolve) => {
            this.tweens.push({
              object: cpu,
              startPos: cpu.position.clone(),
              endPos: tf.cpuPos.clone(),
              startQuat: cpu.quaternion.clone(),
              endQuat: tf.cpuQuat.clone(),
              elapsed: 0,
              duration: dur,
              onComplete: () => resolve()
            });
          })
        );
      }
      return Promise.all(promises).then(() => undefined);
    };

    // Speciale 3D-demonstratie 1: Koelpasta aanbrengen met spuit (erwtgrote druppel in het midden van de IHS)
    if (pose === 'paste-apply') {
      return (async () => {
        if (spreadPaste) spreadPaste.visible = false;
        if (peaPaste) {
          peaPaste.visible = false;
          peaPaste.scale.set(0.05, 0.05, 0.05);
        }
        await tweenCore(Math.min(0.85, duration * 0.45));
        if (!isStillActive()) return;

        if (syringe) {
          this.scene.updateMatrixWorld(true);
          const ihsObj = mb.nodesByName.get('ryzen_ihs');
          const ihsWorld = ihsObj
            ? ihsObj.getWorldPosition(new THREE.Vector3())
            : mb.root.localToWorld(new THREE.Vector3(0.004, 0.010, -0.042));
          const tipHover = ihsWorld.clone().add(new THREE.Vector3(0.010, 0.042, 0.010));
          const tipApply = ihsWorld.clone().add(new THREE.Vector3(0, 0.0045, 0));
          const syringeQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.18, 0.25, -0.26));
          const plunger = syringe.nodesByName.get('syringe_plunger');
          if (plunger) plunger.position.y = 0.085;

          syringe.root.position.copy(tipHover);
          syringe.root.quaternion.copy(syringeQuat);
          syringe.root.visible = true;

          // 1. Spuit zakt rustig naar het midden van de IHS
          await new Promise<void>((resolve) => {
            this.tweens.push({
              object: syringe.root,
              startPos: tipHover,
              endPos: tipApply,
              startQuat: syringeQuat.clone(),
              endQuat: syringeQuat.clone(),
              elapsed: 0,
              duration: Math.max(0.55, duration * 0.28),
              onComplete: () => resolve()
            });
          });
          if (!isStillActive()) {
            syringe.root.visible = false;
            return;
          }

          // 2. Plunjer duwt in terwijl de erwtgrote koelpasta-druppel groeit
          if (peaPaste) {
            peaPaste.visible = true;
            peaPaste.scale.set(0.08, 0.08, 0.08);
          }
          const squeezeTarget = plunger || syringe.root;
          const pStart = squeezeTarget.position.clone();
          const pEnd = plunger ? new THREE.Vector3(0, 0.062, 0) : tipApply.clone().add(new THREE.Vector3(0, 0.002, 0));
          await new Promise<void>((resolve) => {
            this.tweens.push({
              object: squeezeTarget,
              startPos: pStart,
              endPos: pEnd,
              startQuat: squeezeTarget.quaternion.clone(),
              endQuat: squeezeTarget.quaternion.clone(),
              elapsed: 0,
              duration: Math.max(0.75, duration * 0.42),
              onUpdate: (t) => {
                if (peaPaste) {
                  const s = 0.08 + t * 0.92;
                  peaPaste.scale.set(s, s, s);
                }
                if (plunger) {
                  syringe.root.position.y = tipApply.y + t * 0.0022;
                }
              },
              onComplete: () => {
                if (peaPaste) peaPaste.scale.set(1, 1, 1);
                resolve();
              }
            });
          });
          if (!isStillActive()) {
            syringe.root.visible = false;
            return;
          }

          // 3. Spuit trekt rustig omhoog weg zodat de erwtdruppel 100% vrij zichtbaar blijft
          await new Promise<void>((resolve) => {
            this.tweens.push({
              object: syringe.root,
              startPos: syringe.root.position.clone(),
              endPos: tipHover.clone().add(new THREE.Vector3(0.02, 0.025, 0.01)),
              startQuat: syringeQuat.clone(),
              endQuat: syringeQuat.clone(),
              elapsed: 0,
              duration: Math.max(0.5, duration * 0.25),
              onComplete: () => {
                syringe.root.visible = false;
                resolve();
              }
            });
          });
        } else if (peaPaste) {
          peaPaste.visible = true;
          peaPaste.scale.set(1, 1, 1);
        }
      })();
    }

    // Speciale 3D-demonstratie 2: Koelblok zakt recht op de erwtdruppel en spreidt de koelpasta gelijkmatig uit!
    if (pose === 'paste-closeup' && (prevPose === 'paste-apply' || (peaPaste && peaPaste.visible))) {
      return (async () => {
        if (syringe) syringe.root.visible = false;
        if (cooler) {
          const abovePos = new THREE.Vector3(0, 0.044, 0);
          const pressPos = new THREE.Vector3(0, 0.001, 0);
          const levelQuat = new THREE.Quaternion();

          // 1. Koelblok positioneert recht boven de CPU
          await new Promise<void>((resolve) => {
            this.tweens.push({
              object: cooler,
              startPos: cooler.position.clone(),
              endPos: abovePos,
              startQuat: cooler.quaternion.clone(),
              endQuat: levelQuat.clone(),
              elapsed: 0,
              duration: Math.max(0.55, duration * 0.30),
              onUpdate: () => refreshFanCable(),
              onComplete: () => resolve()
            });
          });
          if (!isStillActive()) return;

          // 2. Koelblok zakt recht omlaag -> erwtdruppel vlakt uit tot een egale laag koelpasta!
          if (spreadPaste) {
            spreadPaste.visible = true;
            spreadPaste.scale.set(0.24, 1, 0.24);
          }
          await new Promise<void>((resolve) => {
            this.tweens.push({
              object: cooler,
              startPos: abovePos,
              endPos: pressPos,
              startQuat: levelQuat.clone(),
              endQuat: levelQuat.clone(),
              elapsed: 0,
              duration: Math.max(0.65, duration * 0.35),
              onUpdate: (t) => {
                if (peaPaste) {
                  const sXZ = 1 + t * 0.9;
                  const sY = Math.max(0.08, 1 - t * 0.92);
                  peaPaste.scale.set(sXZ, sY, sXZ);
                }
                if (spreadPaste) {
                  const s = 0.24 + t * 0.76;
                  spreadPaste.scale.set(s, 1, s);
                }
                refreshFanCable();
              },
              onComplete: () => {
                if (peaPaste) {
                  peaPaste.visible = false;
                  peaPaste.scale.set(1, 1, 1);
                }
                if (spreadPaste) {
                  spreadPaste.visible = true;
                  spreadPaste.scale.set(1, 1, 1);
                }
                resolve();
              }
            });
          });
          if (!isStillActive()) return;

          // 3. Koelblok tilt weer opzij om de mooi verspreide laag op de IHS te tonen
          await tweenCore(Math.max(0.65, duration * 0.35));
        }
      })();
    }

    // Standaard overgang tussen overige CPU-demo standen
    if (syringe) syringe.root.visible = false;
    if (spreadPaste) {
      spreadPaste.visible = tf.showSpreadPaste;
      spreadPaste.scale.set(1, 1, 1);
    }
    if (peaPaste) {
      peaPaste.visible = tf.showPeaPaste;
      peaPaste.scale.set(1, 1, 1);
    }
    return tweenCore(duration);
  }

  private setCpuDemoPoseInteractive(pose: CpuDemoPose): void {
    this.userMovedCameraInStep = false;
    const fanCable = this.cables.get('cable-cpu-fan');
    if (fanCable) {
      const shouldConnect = pose === 'assembled';
      fanCable.toConnected = shouldConnect;
      fanCable.connected = shouldConnect;
      fanCable.connectedInstanceId = shouldConnect ? fanCable.def.to.instanceId : null;
      fanCable.connectedNode = shouldConnect ? fanCable.def.to.node : null;
    }
    const dur = pose === 'paste-apply' || pose === 'paste-closeup' ? 1.85 : 0.95;
    void this.animateCpuDemoPose(pose, dur);
    if (pose === 'cooler-lifted') {
      this.tweenCamera(new THREE.Vector3(0.115, 0.135, 0.085), new THREE.Vector3(0.015, 0.025, -0.042), 0.75);
    } else if (pose === 'cpu-lifted') {
      this.tweenCamera(new THREE.Vector3(-0.082, 0.108, -0.108), new THREE.Vector3(0.002, 0.026, -0.042), 0.75);
    } else if (pose === 'paste-apply') {
      this.tweenCamera(new THREE.Vector3(0.072, 0.102, 0.042), new THREE.Vector3(0.004, 0.014, -0.042), 0.75);
    } else if (pose === 'paste-closeup') {
      this.tweenCamera(new THREE.Vector3(0.058, 0.092, 0.028), new THREE.Vector3(0.004, 0.012, -0.042), 0.75);
    } else {
      this.tweenCamera(new THREE.Vector3(0.125, 0.14, 0.09), new THREE.Vector3(0.004, 0.024, -0.042), 0.75);
    }
  }

  private resolveDemoCameraTarget(camTarget: WalkthroughCameraTarget): { pos: THREE.Vector3; target: THREE.Vector3; duration: number } | null {
    const duration = camTarget.duration ?? 0.68;
    if (camTarget.position && camTarget.target) {
      return {
        pos: new THREE.Vector3(...camTarget.position),
        target: new THREE.Vector3(...camTarget.target),
        duration
      };
    }
    if (camTarget.focusSlot) {
      const inst = this.getInstanceBySlot(camTarget.focusSlot);
      if (!inst) return null;
      this.scene.updateMatrixWorld(true);
      if (camTarget.inspectPointId) {
        const pt = inst.partDef.inspectPoints?.find((p) => p.id === camTarget.inspectPointId);
        const det = pt && camTarget.detailId ? pt.details?.find((d) => d.id === camTarget.detailId) : undefined;
        if (det && pt) {
          const target = this.getNodeWorldPosition(inst.def.id, det.node);
          const localOff = camTarget.offset
            ? new THREE.Vector3(...camTarget.offset)
            : det.cameraOffset
              ? new THREE.Vector3(...det.cameraOffset)
              : new THREE.Vector3(0.08, 0.09, 0.08);
          const worldOff = localOff.applyQuaternion(this.getInstanceWorldQuaternion(inst.def.id));
          return { pos: target.clone().add(worldOff), target, duration };
        }
        if (pt) {
          const target = this.getNodeWorldPosition(inst.def.id, pt.node);
          const localOff = camTarget.offset
            ? new THREE.Vector3(...camTarget.offset)
            : pt.cameraOffset
              ? new THREE.Vector3(...pt.cameraOffset)
              : new THREE.Vector3(0.12, 0.12, 0.12);
          const worldOff = localOff.applyQuaternion(this.getInstanceWorldQuaternion(inst.def.id));
          return { pos: target.clone().add(worldOff), target, duration };
        }
      }
      inst.root.updateWorldMatrix(true, true);
      const box = new THREE.Box3().setFromObject(inst.root);
      const center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      const dist = this.computeFitDistance(size, 1.32);
      const dir = new THREE.Vector3(0.55, 0.62, 0.88).normalize();
      const off = camTarget.offset
        ? new THREE.Vector3(...camTarget.offset)
        : dir.multiplyScalar(dist);
      return { pos: center.clone().add(off), target: center, duration };
    }
    return null;
  }

  private applyDemoSceneState(state: ResolvedWalkthroughState, camera?: WalkthroughCameraTarget): void {
    this.tweens = [];
    this.userMovedCameraInStep = false;
    this.postResult = null;
    this.activeInspectKey = null;
    this.activeDetailId = null;
    this.hoveredDetailKey = null;
    this.demoHighlightedCableId = null;
    this.clearSelection();
    this.clearPressPulse();
    this.safetyStates.set('mains-power', state.safetySafe);

    const isolatedInst = state.isolatedSlot ? this.getInstanceBySlot(state.isolatedSlot) : undefined;
    this.isolatedInstanceId = isolatedInst ? isolatedInst.def.id : null;

    if (isolatedInst) {
      // Isoleer het gevraagde onderdeel schoon op de oorsprong (Fase 3)
      for (const rt of this.instances.values()) {
        const isTarget = rt.def.id === isolatedInst.def.id;
        rt.root.visible = isTarget;
        rt.state = isTarget ? 'installed' : 'tray';
        rt.mountedOn = null;
        if (isTarget) {
          const hLift = rt.partDef.category === 'ram' ? 0.032 : 0.002;
          rt.root.position.set(0, hLift, 0);
          rt.root.rotation.set(0, 0, 0);
        }
      }
    } else {
      // Pas 1: positioneer alle niet-gemonteerde / basis / werkbank / pose instanties
      for (const rt of this.instances.values()) {
        const slot = rt.def.slot || rt.def.id;
        const ps = state.parts[slot];
        if (!ps || ps.placement === 'hidden') {
          rt.state = 'tray';
          rt.mountedOn = null;
          rt.root.visible = false;
          continue;
        }
        if (ps.placement === 'workbench') {
          rt.state = 'installed';
          rt.mountedOn = null;
          if (rt.def.workbenchPose) {
            this.applyPose(rt.root, rt.def.workbenchPose.position, rt.def.workbenchPose.rotationDeg);
          } else {
            this.applyPose(rt.root, rt.def.position, rt.def.rotationDeg);
          }
          rt.root.visible = true;
        } else if (ps.placement === 'pose' && ps.pose) {
          rt.state = 'installed';
          rt.mountedOn = null;
          this.applyPose(rt.root, ps.pose.position, ps.pose.rotationDeg);
          rt.root.visible = true;
        } else if (ps.placement === 'installed' && !ps.mountSlot) {
          rt.state = 'installed';
          rt.mountedOn = null;
          this.applyPose(rt.root, rt.def.position, rt.def.rotationDeg);
          rt.root.visible = true;
        } else if (ps.placement === 'installed' && ps.mountSlot && ps.mountNode) {
          const parentInst = this.getInstanceBySlot(ps.mountSlot);
          rt.state = 'installed';
          rt.mountedOn = parentInst ? { instanceId: parentInst.def.id, node: ps.mountNode } : null;
          rt.mountedRotationDeg = 0;
          rt.root.visible = true;
        }
      }

      // Pas 2 & 3: klik gemonteerde instanties op hun ankers (incl. RAM op moederbord!)
      for (let pass = 0; pass < 2; pass++) {
        this.scene.updateMatrixWorld(true);
        for (const rt of this.instances.values()) {
          if (rt.root.visible && rt.mountedOn) {
            this.snapInstanceImmediate(rt, rt.mountedOn, 0);
          }
        }
      }
    }

    // Latches
    for (const latch of this.latches.values()) {
      const ownerInst = this.instances.get(latch.instanceId);
      const slot = ownerInst?.def.slot || latch.instanceId;
      const desired = state.latches[`${slot}:${latch.mountNode}`] || 'closed';
      latch.isOpen = desired === 'open';
      latch.targetAngle = latch.isOpen ? 0.52 : 0;
      latch.currentAngle = latch.targetAngle;
      for (const obj of latch.latchObjects) {
        const sign = obj.name.endsWith('_top') ? -1 : 1;
        obj.rotation.x = sign * latch.currentAngle;
      }
    }

    // Switches (bv. PSU I/O-tuimelschakelaar)
    for (const [key, val] of Object.entries(state.switches)) {
      const [slot, nodeName] = key.split(':');
      if (slot && nodeName) {
        void this.setSwitchState(slot, nodeName, val, true);
      }
    }

    // Fasteners (bv. duimschroeven op zijpanelen — altijd deterministisch terugzetten)
    const desiredFasteners = state.fasteners || {};
    for (const [key, meta] of this.touchedFasteners.entries()) {
      const targetState = desiredFasteners[key] || 'tightened';
      this.setFastenerStateImmediate(meta.slot, meta.node, targetState, meta.axis, meta.distance);
    }
    for (const [key, val] of Object.entries(desiredFasteners)) {
      const [slot, nodeName] = key.split(':');
      if (slot && nodeName) {
        const prev = this.touchedFasteners.get(key);
        this.setFastenerStateImmediate(slot, nodeName, val, prev?.axis || [-1, 0, 0], prev?.distance ?? 0.014);
      }
    }

    // LED's (bv. Power-LED op frontpaneel)
    for (const [key, val] of Object.entries(state.leds || {})) {
      const [slot, nodeName] = key.split(':');
      if (slot && nodeName) {
        this.setLedState(slot, nodeName, val);
      }
    }

    // Monitor-schermweergaven
    for (const [slot, scr] of Object.entries(state.screens)) {
      this.setMonitorScreen(slot, scr);
    }

    // CPU-koeler demo-pose
    this.applyCpuDemoPoseImmediate(state.cpuDemoPose);

    this.scene.updateMatrixWorld(true);

    // Kabels
    for (const cable of this.cables.values()) {
      cable.fromPlugOverridePos = null;
      cable.fromPlugOverrideQuat = null;
      cable.toPlugOverridePos = null;
      cable.toPlugOverrideQuat = null;
      if (isolatedInst) {
        const isInternal = cable.def.from.instanceId === isolatedInst.def.id && cable.def.to.instanceId === isolatedInst.def.id;
        cable.group.visible = isInternal;
        if (isInternal) {
          const cs = state.cables[cable.def.id];
          const conn = cs?.connected ?? true;
          cable.fromConnected = true;
          cable.toConnected = conn;
          cable.connected = conn;
          cable.connectedInstanceId = conn ? cable.def.to.instanceId : null;
          cable.connectedNode = conn ? cable.def.to.node : null;
          this.rebuildCableGeometry(cable);
        }
        continue;
      }

      const cs = state.cables[cable.def.id];
      const vis = cs?.visible ?? false;
      cable.group.visible = vis;
      const fromConn = cable.def.from.fixed ? true : (cs?.fromConnected ?? cs?.connected ?? false);
      const toConn = cs?.toConnected ?? cs?.connected ?? false;
      cable.fromConnected = fromConn;
      cable.toConnected = toConn;
      cable.connected = fromConn && toConn;
      cable.connectedInstanceId = toConn ? cable.def.to.instanceId : null;
      cable.connectedNode = toConn ? (cs?.toNode || cable.def.to.node) : null;
      cable.splitJoined = cs?.splitJoined ?? true;
      cable.setSplitJoined?.(cable.splitJoined);
      if (vis) {
        this.rebuildCableGeometry(cable);
      }
    }

    // Highlights
    this.demoActiveHighlights = state.highlights || [];
    this.updateInspectHighlights();

    // Camera
    if (camera) {
      const resolved = this.resolveDemoCameraTarget(camera);
      if (resolved) {
        this.tweenCamera(resolved.pos, resolved.target, resolved.duration);
      }
    }
  }

  private waitMs(ms: number, isStillActive: () => boolean): Promise<boolean> {
    if (ms <= 0) return Promise.resolve(isStillActive());
    return new Promise((resolve) => {
      window.setTimeout(() => resolve(isStillActive()), ms);
    });
  }

  private animateScrewdriver(action: WalkthroughAction, isStillActive: () => boolean): Promise<void> {
    const tool = this.getInstanceBySlot(action.toolSlot || 'screwdriver');
    const target = action.slot ? this.getInstanceBySlot(action.slot) : undefined;
    if (!tool || !target || !action.screwOffsets || action.screwOffsets.length === 0) {
      return Promise.resolve();
    }
    const restPos = tool.root.position.clone();
    const restQuat = tool.root.quaternion.clone();
    const wasVisible = tool.root.visible;
    tool.root.visible = true;

    const perScrewDuration = Math.max(0.18, (action.duration ?? 0.9) / action.screwOffsets.length);
    const dirSign = action.direction === 'loosen' ? 1 : -1;

    return (async () => {
      this.scene.updateMatrixWorld(true);
      const targetQuat = target.root.getWorldQuaternion(new THREE.Quaternion());
      // Bepaal lokale normaal van de schroefkop (PSU-vijzen op -X, moederbord/SSD op +Y)
      const isPsuRear = target.partDef.category === 'psu';
      const localNormal = isPsuRear ? new THREE.Vector3(-1, 0, 0) : new THREE.Vector3(0, 1, 0);
      const worldNormal = localNormal.clone().applyQuaternion(targetQuat).normalize();
      // Schroevendraaier heeft tip op [0,0,0] en handvat langs +Y -> richt lokale +Y langs worldNormal!
      const alignQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), worldNormal);

      for (const localOff of action.screwOffsets!) {
        if (!isStillActive()) break;
        const screwWorld = new THREE.Vector3(...localOff).applyMatrix4(target.root.matrixWorld);
        const startTip = screwWorld.clone().addScaledVector(worldNormal, action.direction === 'loosen' ? 0.002 : 0.012);
        const endTip = screwWorld.clone().addScaledVector(worldNormal, action.direction === 'loosen' ? 0.014 : 0.002);

        await new Promise<void>((resolve) => {
          this.tweens.push({
            object: tool.root,
            startPos: startTip,
            endPos: endTip,
            startQuat: alignQuat.clone(),
            endQuat: alignQuat.clone(),
            elapsed: 0,
            duration: perScrewDuration,
            onUpdate: (t) => {
              const spin = new THREE.Quaternion().setFromAxisAngle(worldNormal, dirSign * t * Math.PI * 2);
              tool.root.quaternion.copy(spin).multiply(alignQuat);
            },
            onComplete: () => resolve()
          });
        });
      }

      if (isStillActive()) {
        await new Promise<void>((resolve) => {
          this.tweens.push({
            object: tool.root,
            startPos: tool.root.position.clone(),
            endPos: restPos,
            startQuat: tool.root.quaternion.clone(),
            endQuat: restQuat,
            elapsed: 0,
            duration: 0.28,
            onComplete: () => {
              tool.root.visible = wasVisible;
              resolve();
            }
          });
        });
      }
    })();
  }

  private tweenObject(
    obj: THREE.Object3D,
    startPos: THREE.Vector3,
    endPos: THREE.Vector3,
    startQuat: THREE.Quaternion,
    endQuat: THREE.Quaternion,
    duration: number,
    onUpdate?: (t: number) => void
  ): Promise<void> {
    if (duration <= 0.015) {
      obj.position.copy(endPos);
      obj.quaternion.copy(endQuat);
      onUpdate?.(1);
      return Promise.resolve();
    }
    return new Promise<void>((resolve) => {
      this.tweens.push({
        object: obj,
        startPos: startPos.clone(),
        endPos: endPos.clone(),
        startQuat: startQuat.clone(),
        endQuat: endQuat.clone(),
        elapsed: 0,
        duration,
        onUpdate,
        onComplete: () => resolve()
      });
    });
  }

  private async animateDemoCableSide(
    cable: CableRuntime,
    which: 'from' | 'to',
    connect: boolean,
    duration: number,
    isStillActive: () => boolean
  ): Promise<void> {
    const plugGroup = which === 'from' ? cable.fromPlugGroup : cable.toPlugGroup;
    if (!plugGroup) return;

    cable.group.visible = true;
    cable.fromPlugOverridePos = null;
    cable.fromPlugOverrideQuat = null;
    cable.toPlugOverridePos = null;
    cable.toPlugOverrideQuat = null;
    this.rebuildCableGeometry(cable);

    const startPos = plugGroup.position.clone();
    const startQuat = plugGroup.quaternion.clone();

    // Update logische kabelstatus naar de eindstaat en bereken de exacte eindpositie van de stekker
    if (which === 'from') {
      cable.fromConnected = connect;
    } else {
      cable.toConnected = connect;
      cable.connectedInstanceId = connect ? cable.def.to.instanceId : null;
      cable.connectedNode = connect ? cable.def.to.node : null;
    }
    cable.connected = cable.fromConnected && cable.toConnected;
    this.rebuildCableGeometry(cable);

    const endPos = plugGroup.position.clone();
    const endQuat = plugGroup.quaternion.clone();

    // Bereken rechte uit-/insteekpositie langs de poort-leadOffset zodat de stekker realistisch recht beweegt!
    const endpoint = which === 'from' ? cable.def.from : cable.def.to;
    const portPos = this.getNodeWorldPosition(endpoint.instanceId, endpoint.node);
    const worldLead = this.getWorldLeadOffset(endpoint.instanceId, endpoint.leadOffset);
    const axisOff = worldLead ? worldLead.clone().multiplyScalar(1.15) : new THREE.Vector3(0, 0.028, 0);
    const alignedPos = portPos.clone().add(axisOff);

    const dummy = new THREE.Object3D();
    dummy.position.copy(startPos);
    dummy.quaternion.copy(startQuat);

    const setOverride = () => {
      if (which === 'from') {
        cable.fromPlugOverridePos = dummy.position.clone();
        cable.fromPlugOverrideQuat = dummy.quaternion.clone();
      } else {
        cable.toPlugOverridePos = dummy.position.clone();
        cable.toPlugOverrideQuat = dummy.quaternion.clone();
      }
      this.rebuildCableGeometry(cable);
    };

    const dur = Math.max(0.45, duration);
    if (connect) {
      // Fase 1: beweeg naar rechte aanlijnpositie voor de poort; Fase 2: druk recht in de poort
      await this.tweenObject(dummy, startPos, alignedPos, startQuat, endQuat, dur * 0.52, setOverride);
      if (!isStillActive()) {
        cable.fromPlugOverridePos = null;
        cable.fromPlugOverrideQuat = null;
        cable.toPlugOverridePos = null;
        cable.toPlugOverrideQuat = null;
        return;
      }
      await this.tweenObject(dummy, alignedPos, endPos, endQuat, endQuat, dur * 0.48, setOverride);
    } else {
      // Fase 1: trek recht uit de poort; Fase 2: leg rustig opzij
      await this.tweenObject(dummy, startPos, alignedPos, startQuat, startQuat, dur * 0.44, setOverride);
      if (!isStillActive()) {
        cable.fromPlugOverridePos = null;
        cable.fromPlugOverrideQuat = null;
        cable.toPlugOverridePos = null;
        cable.toPlugOverrideQuat = null;
        return;
      }
      await this.tweenObject(dummy, alignedPos, endPos, startQuat, endQuat, dur * 0.56, setOverride);
    }

    cable.fromPlugOverridePos = null;
    cable.fromPlugOverrideQuat = null;
    cable.toPlugOverridePos = null;
    cable.toPlugOverrideQuat = null;
    this.rebuildCableGeometry(cable);
  }

  private async playDemoActions(
    actions: WalkthroughAction[],
    endState: ResolvedWalkthroughState,
    finalCamera: WalkthroughCameraTarget | undefined,
    isStillActive: () => boolean
  ): Promise<void> {
    for (const act of actions) {
      if (!isStillActive()) return;
      if (act.delay && act.delay > 0) {
        const ok = await this.waitMs(act.delay * 1000, isStillActive);
        if (!ok) return;
      }

      if (act.type === 'wait') {
        const ok = await this.waitMs((act.duration ?? 0.65) * 1000, isStillActive);
        if (!ok) return;
      } else if (act.type === 'camera' && act.camera) {
        if (!this.userMovedCameraInStep) {
          const resolved = this.resolveDemoCameraTarget(act.camera);
          if (resolved) {
            this.tweenCamera(resolved.pos, resolved.target, resolved.duration);
            const ok = await this.waitMs(resolved.duration * 1000, isStillActive);
            if (!ok) return;
          }
        }
      } else if (act.type === 'set-screen' && act.slot && act.state) {
        this.setMonitorScreen(act.slot, act.state as MonitorScreenState);
      } else if (act.type === 'toggle-switch' && act.slot && act.node && act.state) {
        await this.setSwitchState(act.slot, act.node, act.state as 'on' | 'off', false, act.duration ?? 0.55);
      } else if (act.type === 'press-button') {
        await this.animatePressButton(act, isStillActive);
      } else if (act.type === 'set-latch' && act.slot && act.node && act.state) {
        const inst = this.getInstanceBySlot(act.slot);
        if (inst) {
          const latch = this.latches.get(`${inst.def.id}:${act.node}`);
          if (latch) {
            latch.isOpen = act.state === 'open';
            latch.targetAngle = latch.isOpen ? 0.52 : 0;
          }
        }
        await this.waitMs((act.duration ?? 0.45) * 1000, isStillActive);
      } else if (act.type === 'join-split-cable' && act.cableId) {
        const cable = this.cables.get(act.cableId);
        if (cable && cable.setSplitJoined) {
          cable.splitJoined = act.state !== 'split';
          cable.setSplitJoined(cable.splitJoined);
          if (cable.group.visible) this.rebuildCableGeometry(cable);
          await this.waitMs((act.duration ?? 0.55) * 1000, isStillActive);
        }
      } else if ((act.type === 'disconnect-cable' || act.type === 'connect-cable') && act.cableId) {
        const cable = this.cables.get(act.cableId);
        if (cable) {
          const connect = act.type === 'connect-cable';
          const side = act.side || 'to';
          const dur = act.duration ?? 0.78;
          if (side === 'both') {
            if (!cable.def.from.fixed && cable.fromConnected !== connect) {
              await this.animateDemoCableSide(cable, 'from', connect, dur * 0.85, isStillActive);
              if (!isStillActive()) return;
            }
            if (cable.toConnected !== connect) {
              await this.animateDemoCableSide(cable, 'to', connect, dur * 0.85, isStillActive);
            }
          } else if (side === 'from' && !cable.def.from.fixed) {
            await this.animateDemoCableSide(cable, 'from', connect, dur, isStillActive);
          } else {
            await this.animateDemoCableSide(cable, 'to', connect, dur, isStillActive);
          }
        }
      } else if (act.type === 'cpu-demo-pose' && act.state) {
        await this.animateCpuDemoPose(act.state as CpuDemoPose, act.duration ?? 1.15, isStillActive);
      } else if (act.type === 'screwdriver') {
        await this.animateScrewdriver(act, isStillActive);
      } else if (act.type === 'turn-fastener') {
        await this.animateTurnFastener(act, isStillActive);
      } else if (act.type === 'highlight') {
        this.demoActiveHighlights = (act.highlights || []).map((h) => ({
          ...h,
          nodes: h.nodes ? [...h.nodes] : undefined
        }));
        this.updateInspectHighlights();
        if (act.duration && act.duration > 0) {
          const ok = await this.waitMs(act.duration * 1000, isStillActive);
          if (!ok) return;
        }
      } else if (act.type === 'move-part' && act.slot) {
        const rt = this.getInstanceBySlot(act.slot);
        if (rt) {
          const prevMount = rt.mountedOn ? { ...rt.mountedOn } : null;
          let endPos = rt.root.position.clone();
          let endQuat = rt.root.quaternion.clone();
          let targetMount: MountRef | null = null;
          const targetPlacement = act.placement || 'workbench';

          if (targetPlacement === 'installed' && act.mountSlot && act.mountNode) {
            const parentInst = this.getInstanceBySlot(act.mountSlot);
            if (parentInst) {
              targetMount = { instanceId: parentInst.def.id, node: act.mountNode };
              const tf = this.computeMountWorldTransform(rt, parentInst.def.id, act.mountNode, 0);
              endPos = tf.targetPos;
              endQuat = tf.targetQuat;
            }
          } else if (targetPlacement === 'installed' && !act.mountSlot) {
            endPos = new THREE.Vector3(...(rt.def.position || [0, 0, 0]));
            const r = rt.def.rotationDeg || [0, 0, 0];
            endQuat = new THREE.Quaternion().setFromEuler(
              new THREE.Euler(THREE.MathUtils.degToRad(r[0]), THREE.MathUtils.degToRad(r[1]), THREE.MathUtils.degToRad(r[2]))
            );
          } else if (targetPlacement === 'workbench') {
            const wp = rt.def.workbenchPose || { position: rt.def.position || [0, 0, 0], rotationDeg: rt.def.rotationDeg };
            endPos = new THREE.Vector3(...wp.position);
            const r = wp.rotationDeg || [0, 0, 0];
            endQuat = new THREE.Quaternion().setFromEuler(
              new THREE.Euler(THREE.MathUtils.degToRad(r[0]), THREE.MathUtils.degToRad(r[1]), THREE.MathUtils.degToRad(r[2]))
            );
          } else if (targetPlacement === 'pose' && act.pose) {
            endPos = new THREE.Vector3(...act.pose.position);
            const r = act.pose.rotationDeg || [0, 0, 0];
            endQuat = new THREE.Quaternion().setFromEuler(
              new THREE.Euler(THREE.MathUtils.degToRad(r[0]), THREE.MathUtils.degToRad(r[1]), THREE.MathUtils.degToRad(r[2]))
            );
          }

          const wasVisible = rt.root.visible;
          const dur = act.duration ?? 0.95;
          rt.root.visible = targetPlacement !== 'hidden';
          rt.mountedOn = targetMount;

          if (!rt.root.visible) {
            for (const c of this.cables.values()) {
              if (c.def.from.instanceId === rt.def.id || c.def.to.instanceId === rt.def.id) {
                c.group.visible = false;
              }
            }
            continue;
          }

          if ((!wasVisible || dur <= 0.05) && dur <= 0.05) {
            rt.root.position.copy(endPos);
            rt.root.quaternion.copy(endQuat);
            rt.root.updateMatrixWorld(true);
            continue;
          }
          if (!wasVisible && rt.root.visible) {
            rt.root.position.copy(endPos).add(new THREE.Vector3(0, 0.035, 0));
            rt.root.quaternion.copy(endQuat);
          }

          // Vind eventuele kind-onderdelen (zoals RAM gemonteerd op moederbord) zodat ze vloeiend meebewegen!
          const children = [...this.instances.values()].filter(
            (other) => other.root.visible && other.mountedOn?.instanceId === rt.def.id
          );
          const syncDeps = () => {
            rt.root.updateMatrixWorld(true);
            for (const ch of children) {
              if (ch.mountedOn) this.snapInstanceImmediate(ch, ch.mountedOn, 0);
            }
            for (const c of this.cables.values()) {
              if (
                c.group.visible &&
                (c.def.from.instanceId === rt.def.id || c.def.to.instanceId === rt.def.id)
              ) {
                this.rebuildCableGeometry(c);
              }
            }
          };

          const startPos = rt.root.position.clone();
          const startQuat = rt.root.quaternion.clone();
          const useAxis = act.useInsertAxis !== false && dur > 0.08;

          // 2-fasige realistische beweging langs insertAxis uit part.json (bv. RAM eerst recht omhoog / recht omlaag, PSU recht de tunnel in!)
          let didTwoStage = false;
          if (useAxis && prevMount && !targetMount) {
            const prevParent = this.instances.get(prevMount.instanceId);
            const provide = prevParent?.partDef.provides?.find((p) => p.node === prevMount.node);
            if (provide?.insertAxis) {
              const worldAxis = this.getMountWorldInsertAxis(prevMount.instanceId, prevMount.node, provide.insertAxis);
              const dist = provide.insertDistance ?? 0.055;
              const extractPos = startPos.clone().addScaledVector(worldAxis, dist);
              didTwoStage = true;
              await this.tweenObject(rt.root, startPos, extractPos, startQuat, startQuat, dur * 0.44, syncDeps);
              if (!isStillActive()) return;
              await this.tweenObject(rt.root, extractPos, endPos, startQuat, endQuat, dur * 0.56, syncDeps);
            }
          } else if (useAxis && targetMount) {
            const nextParent = this.instances.get(targetMount.instanceId);
            const provide = nextParent?.partDef.provides?.find((p) => p.node === targetMount.node);
            if (provide?.insertAxis) {
              const worldAxis = this.getMountWorldInsertAxis(targetMount.instanceId, targetMount.node, provide.insertAxis);
              const dist = provide.insertDistance ?? 0.055;
              const approachPos = endPos.clone().addScaledVector(worldAxis, dist);
              didTwoStage = true;
              const alreadyAtApproach = startPos.distanceTo(approachPos) < 0.025 && startQuat.angleTo(endQuat) < 0.08;
              if (alreadyAtApproach) {
                await this.tweenObject(rt.root, startPos, endPos, startQuat, endQuat, dur, syncDeps);
              } else {
                await this.tweenObject(rt.root, startPos, approachPos, startQuat, endQuat, dur * 0.46, syncDeps);
                if (!isStillActive()) return;
                await this.tweenObject(rt.root, approachPos, endPos, endQuat, endQuat, dur * 0.54, syncDeps);
              }
            }
          }

          if (!didTwoStage) {
            await this.tweenObject(rt.root, startPos, endPos, startQuat, endQuat, dur, syncDeps);
          }
        }
      }
    }

    if (isStillActive() && finalCamera && !this.userMovedCameraInStep && !actions.some((a) => a.type === 'camera')) {
      const resolved = this.resolveDemoCameraTarget(finalCamera);
      if (resolved) {
        this.tweenCamera(resolved.pos, resolved.target, resolved.duration);
      }
    }
    void endState;
  }

  private focusDemoInspectInternal(
    slot: string,
    inspectPointId?: string,
    detailId?: string,
    cameraOverride?: WalkthroughCameraTarget
  ): void {
    this.userMovedCameraInStep = false;
    this.demoHighlightedCableId = null;
    const inst = this.getInstanceBySlot(slot);
    if (!inst) return;
    if (inspectPointId) {
      const pt = inst.partDef.inspectPoints?.find((p) => p.id === inspectPointId);
      const det = pt && detailId ? pt.details?.find((d) => d.id === detailId) : undefined;
      this.activeInspectKey = `${inst.def.id}:${inspectPointId}`;
      this.activeDetailId = det ? det.id : null;
      this.demoActiveHighlights = [
        {
          slot,
          inspectPointId,
          detailId: det?.id,
          label: det?.label || pt?.title,
          color: '#2563eb'
        }
      ];
      this.updateInspectHighlights();
    } else {
      this.activeInspectKey = null;
      this.activeDetailId = null;
      this.demoActiveHighlights = [{ slot, label: inst.partDef.shortName || inst.def.label, color: '#2563eb' }];
      this.updateInspectHighlights();
    }
    const resolved = cameraOverride
      ? this.resolveDemoCameraTarget(cameraOverride)
      : this.resolveDemoCameraTarget({ focusSlot: slot, inspectPointId, detailId, duration: 0.65 });
    if (resolved) {
      this.tweenCamera(resolved.pos, resolved.target, resolved.duration);
    }
  }

  private focusDemoCableInternal(cableId: string, focusEnd?: 'from' | 'to'): void {
    this.userMovedCameraInStep = false;
    this.activeInspectKey = null;
    this.activeDetailId = null;
    this.hoveredDetailKey = null;
    this.demoActiveHighlights = [];
    this.demoHighlightedCableId = cableId;
    this.updateInspectHighlights();

    const cable = this.cables.get(cableId);
    if (!cable) return;

    this.scene.updateMatrixWorld(true);
    const useFrom = focusEnd === 'from';
    const endpoint = useFrom ? cable.def.from : cable.def.to;
    const targetInst = this.instances.get(endpoint.instanceId);
    const targetSlot = targetInst?.def.slot || endpoint.instanceId;

    let targetPos: THREE.Vector3;
    if (!useFrom && !cable.toConnected) {
      targetPos = new THREE.Vector3();
      cable.toPlugGroup.updateWorldMatrix(true, false);
      cable.toPlugGroup.getWorldPosition(targetPos);
    } else if (useFrom && !cable.fromConnected && cable.fromPlugGroup) {
      targetPos = new THREE.Vector3();
      cable.fromPlugGroup.updateWorldMatrix(true, false);
      cable.fromPlugGroup.getWorldPosition(targetPos);
    } else {
      targetPos = this.getNodeWorldPosition(endpoint.instanceId, endpoint.node);
    }

    // Kies een vrij camerastandpunt zonder dat de kastwand het zicht blokkeert
    let offset = new THREE.Vector3(0.06, 0.08, 0.34);
    if (targetSlot === 'storage') {
      offset = new THREE.Vector3(-0.04, 0.06, -0.34);
    } else if (
      endpoint.node === 'port_iec_c14' ||
      endpoint.node === 'port_hdmi' ||
      endpoint.node === 'port_usb2_top'
    ) {
      offset = new THREE.Vector3(-0.36, 0.10, 0.14);
    } else if (endpoint.node.startsWith('port_fpanel_') || endpoint.node === 'port_f_panel') {
      offset = new THREE.Vector3(0.02, 0.05, 0.22);
    } else if (endpoint.node === 'port_atx12v_8pin' || endpoint.node === 'port_cpu_fan') {
      offset = new THREE.Vector3(0.05, 0.08, 0.28);
    } else if (endpoint.node === 'port_f_u32' || endpoint.node === 'port_f_audio') {
      offset = new THREE.Vector3(0.02, 0.06, 0.26);
    }

    this.tweenCamera(targetPos.clone().add(offset), targetPos, 0.7);
  }

  private resetDemoStepOverviewInternal(
    state: ResolvedWalkthroughState,
    camera?: WalkthroughCameraTarget
  ): void {
    this.userMovedCameraInStep = false;
    this.activeInspectKey = null;
    this.activeDetailId = null;
    this.hoveredDetailKey = null;
    this.demoHighlightedCableId = null;
    this.demoActiveHighlights = state.highlights.map((h) => ({
      ...h,
      nodes: h.nodes ? [...h.nodes] : undefined
    }));
    this.updateInspectHighlights();
    if (camera) {
      const resolved = this.resolveDemoCameraTarget(camera);
      if (resolved) {
        this.tweenCamera(resolved.pos, resolved.target, resolved.duration);
      }
    }
  }

  private focusDemoFaultInternal(fault: WalkthroughFaultItem): void {
    this.userMovedCameraInStep = false;
    if (fault.screenState) {
      this.setMonitorScreen('monitor', fault.screenState);
    }
    this.demoActiveHighlights = [
      {
        slot: fault.focusSlot,
        inspectPointId: fault.inspectPointId,
        detailId: fault.detailId,
        color: '#ef4444'
      },
      ...(fault.extraHighlights || []).map((h) => ({ ...h, color: h.color || '#ef4444' }))
    ];
    this.updateInspectHighlights();
    // Toon tegelijk het volledige verlichte foutscherm op de 24" monitor én het rood uitgelichte component in de open kast!
    const aspect = Math.max(0.75, this.camera.aspect || 1.3);
    const zoomScale = aspect < 1.35 ? 1.35 / aspect : 1.0;
    const target = new THREE.Vector3(-0.40, 0.23, -0.04);
    const baseOff = new THREE.Vector3(0.08, 0.16, 1.36).multiplyScalar(zoomScale);
    this.tweenCamera(target.clone().add(baseOff), target, 0.75);
  }

  public getSnapshot(): EngineSnapshot {
    const inspectPoints: EngineSnapshot['inspectPoints'] = [];
    for (const [instId, rt] of this.instances.entries()) {
      if (!this.isInstanceAllowedInMode(rt.def)) continue;
      for (const point of rt.partDef.inspectPoints || []) {
        inspectPoints.push({
          instanceId: instId,
          instanceLabel: rt.def.label || rt.partDef.shortName || rt.partDef.name,
          point
        });
      }
    }

    return {
      mode: this.mode,
      inspectLayout: this.inspectLayout,
      practiceScenario: this.practiceScenario,
      activeLayout: this.getActiveLayout(),
      assemblyTitle: this.assembly?.title || 'Orion3D',
      assemblySubtitle: this.assembly?.subtitle || '',
      safetyStates: (this.assembly?.safetyChecks || []).map((def) => ({
        def,
        isSafe: this.safetyStates.get(def.id) ?? false
      })),
      isolatedInstanceId: this.isolatedInstanceId,
      showHotspots: this.showHotspots,
      selectedPartId: this.selectedPartId,
      selectedCableId: this.selectedCableId,
      heldRotationDeg: this.heldRotationDeg,
      instances: [...this.instances.values()]
        .filter((rt) => this.isInstanceAllowedInMode(rt.def))
        .map((rt) => ({
          id: rt.def.id,
          slot: rt.def.slot || rt.def.id,
          label: rt.def.label || rt.partDef.name,
          partDef: rt.partDef,
          role: rt.def.role,
          effectiveRemovable: this.isInstanceRemovableInCurrentMode(rt),
          state: rt.state,
          mountedOn: rt.mountedOn,
          blockedByLabels: this.getBlockingLabels(rt.def.blockedBy)
        })),
      latches: [...this.latches.values()].map((l) => ({
        key: l.key,
        instanceId: l.instanceId,
        mountNode: l.mountNode,
        label: l.label,
        isOpen: l.isOpen
      })),
      cables: [...this.cables.values()]
        .filter((c) => this.isCableAllowedInMode(c.def))
        .map((c) => {
          const fromInst = this.instances.get(c.def.from.instanceId);
          const toInst = this.instances.get(c.def.to.instanceId);
          const fromProv = fromInst?.partDef.provides?.find((p) => p.node === c.def.from.node);
          const toProv = toInst?.partDef.provides?.find((p) => p.node === c.def.to.node);
          return {
            id: c.def.id,
            label: c.def.label,
            connectorLabel: c.def.connectorLabel || c.def.interface,
            color: c.def.color,
            interface: c.def.interface,
            fromInstanceId: c.def.from.instanceId,
            fromNode: c.def.from.node,
            fromPortLabel: fromProv?.label || fromInst?.partDef.shortName || c.def.from.node,
            toInstanceId: c.def.to.instanceId,
            toNode: c.def.to.node,
            toPortLabel: toProv?.label || toInst?.partDef.shortName || c.def.to.node,
            connectedFeedback: c.def.connectedFeedback,
            missingOnPostMessage: c.def.missingOnPostMessage,
            fromFixed: c.def.from.fixed,
            fromConnected: c.fromConnected,
            fromConnectedNode: c.fromConnected ? c.def.from.node : null,
            toConnected: c.toConnected,
            connected: c.connected,
            connectedNode: c.connectedNode,
            hasSplitConnector: Boolean(c.def.splitConnector),
            splitJoined: c.splitJoined,
            splitLabel: c.def.splitConnector?.label,
            available: this.isCableAvailable(c),
            blockedByLabels: this.getBlockingLabels(c.def.blockedBy)
          };
        }),
      inspectPoints,
      activeInspectKey: this.activeInspectKey,
      activeDetailId: this.activeDetailId,
      lastFeedback: this.lastFeedback,
      postResult: this.mode === 'demo' ? null : this.postResult,
      hasWalkthrough: Boolean(this.walkthroughPlayer),
      demo: this.walkthroughPlayer ? this.walkthroughPlayer.getSnapshot() : null,
      glossary: this.glossaryEntries
    };
  }

  private emitSnapshot(): void {
    const snap = this.getSnapshot();
    for (const listener of this.snapshotListeners) {
      listener(snap);
    }
  }

  public dispose(): void {
    this.walkthroughPlayer?.stop();
    this.screenRenderer.dispose();
    cancelAnimationFrame(this.rafId);
    this.resizeObserver.disconnect();
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown);
    this.renderer.domElement.removeEventListener('pointerup', this.onPointerUp);
    this.renderer.domElement.removeEventListener('pointermove', this.onPointerMove);
    this.controls.dispose();
    this.renderer.dispose();
  }
}
