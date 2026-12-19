export type AppMode = 'inspect' | 'demo' | 'practice';
export type LayoutMode = 'workbench' | 'case';
export type MonitorScreenState =
  | 'off'
  | 'post-running'
  | 'boot-device'
  | 'error-ram'
  | 'error-cpu-power'
  | 'error-cpu-fan'
  | 'error-no-signal';
export type CpuDemoPose = 'assembled' | 'cooler-lifted' | 'cpu-lifted' | 'paste-apply' | 'paste-closeup';
export type DemoPlaybackPhase = 'idle' | 'countdown' | 'playing';

export interface Vec3Tuple {
  0: number;
  1: number;
  2: number;
}

export interface PartProvide {
  node: string;
  kind: 'mount' | 'port' | 'fastener';
  interface: string;
  label: string;
  description?: string;
  latchNodes?: string[];
  allowedOrientations?: number[];
  insertAxis?: [number, number, number];
  insertDistance?: number;
  preferred?: boolean;
}

export interface PartInspectDetail {
  id: string;
  node: string;
  label: string;
  badge?: string;
  description: string;
  cameraOffset?: [number, number, number];
  hitNodes?: string[];
}

export interface PartInspectPoint {
  id: string;
  node: string;
  title: string;
  hint: string;
  cameraOffset?: [number, number, number];
  details?: PartInspectDetail[];
}

export interface PartDefinition {
  id: string;
  name: string;
  shortName?: string;
  category: string;
  model: string;
  dimensionsMm: { width: number; height: number; depth: number };
  summary?: string;
  datasheet?: { title: string; file: string };
  provides?: PartProvide[];
  plugsInto?: {
    interface: string;
    anchorNode: string;
    keyingHint?: string;
  };
  inspectPoints?: PartInspectPoint[];
}

export interface SafetyCheckDef {
  id: string;
  label: string;
  safeLabel: string;
  unsafeLabel: string;
  initialSafe: boolean;
  warning: string;
}

export interface MountRef {
  instanceId: string;
  node: string;
}

export interface PoseDef {
  position: [number, number, number];
  rotationDeg?: [number, number, number];
}

export interface AssemblyInstanceDef {
  id: string;
  slot?: string;
  label?: string;
  part: string;
  modes?: AppMode[];
  role: 'base' | 'removable' | 'locked';
  lockedReason?: string;
  initialState: 'installed' | 'tray';
  position?: [number, number, number];
  rotationDeg?: [number, number, number];
  allowedMounts?: MountRef[];
  initialMount?: MountRef;
  blockedBy?: string[];
  workbenchPose?: PoseDef;
  workbenchRole?: 'fixed' | 'removable';
  missingOnPostMessage?: string;
}

export interface CableEndpointDef {
  instanceId: string;
  node: string;
  plugRotationDeg?: [number, number, number];
  leadOffset?: [number, number, number];
}

export interface SplitConnectorDef {
  label: string;
  initialJoined: boolean;
  unjoinedWarning?: string;
  joinedFeedback?: string;
}

export interface CableRouteDef {
  waypoints?: [number, number, number][];
  detachedStart?: [number, number, number];
  detachedEnd?: [number, number, number];
}

export interface CableDef {
  id: string;
  label: string;
  modes?: AppMode[];
  interface: string;
  connectorLabel?: string;
  color: string;
  profile?: 'round' | 'flat';
  radiusMm: number;
  flatWidthMm?: number;
  flatThicknessMm?: number;
  from: CableEndpointDef & { fixed: boolean };
  to: CableEndpointDef;
  allowedToNodes?: string[];
  initialConnected: boolean;
  waypoints?: [number, number, number][];
  detachedStart?: [number, number, number];
  detachedEnd?: [number, number, number];
  workbenchRoute?: CableRouteDef;
  blockedBy?: string[];
  connectedFeedback?: string;
  missingOnPostMessage?: string;
  wrongPortHint?: string;
  splitConnector?: SplitConnectorDef;
}

export interface CameraPresetDef {
  position: [number, number, number];
  target: [number, number, number];
  minDistance?: number;
  maxDistance?: number;
}

export interface GlossaryEntry {
  term: string;
  aliases?: string[];
  fullName: string;
  category: string;
  explanation: string;
}

export interface GlossaryDefinition {
  id: string;
  title: string;
  version: string;
  entries: GlossaryEntry[];
}

export interface AssemblyDefinition {
  id: string;
  title: string;
  subtitle?: string;
  version: string;
  domain: string;
  camera: CameraPresetDef;
  workbenchCamera?: CameraPresetDef;
  walkthrough?: string;
  glossary?: string;
  safetyChecks?: SafetyCheckDef[];
  instances: AssemblyInstanceDef[];
  cables?: CableDef[];
}

// --- Walkthrough (Demo-modus) types ---

export interface WalkthroughPartState {
  placement: 'installed' | 'workbench' | 'hidden' | 'pose';
  mountSlot?: string;
  mountNode?: string;
  pose?: PoseDef;
}

export interface WalkthroughCableState {
  connected?: boolean;
  fromConnected?: boolean;
  toConnected?: boolean;
  toNode?: string;
  splitJoined?: boolean;
  visible?: boolean;
}

export interface WalkthroughHighlightTarget {
  slot: string;
  cableId?: string;
  inspectPointId?: string;
  detailId?: string;
  nodes?: string[];
  label?: string;
  color?: string;
}

export interface WalkthroughSceneStateDelta {
  parts?: Record<string, WalkthroughPartState>;
  cables?: Record<string, WalkthroughCableState>;
  latches?: Record<string, 'open' | 'closed'>;
  switches?: Record<string, 'on' | 'off'>;
  fasteners?: Record<string, 'tightened' | 'loosened'>;
  leds?: Record<string, 'on' | 'off'>;
  screens?: Record<string, MonitorScreenState>;
  isolatedSlot?: string | null;
  cpuDemoPose?: CpuDemoPose;
  safetySafe?: boolean;
  highlights?: WalkthroughHighlightTarget[];
}

export interface ResolvedWalkthroughState {
  parts: Record<string, WalkthroughPartState>;
  cables: Record<string, WalkthroughCableState>;
  latches: Record<string, 'open' | 'closed'>;
  switches: Record<string, 'on' | 'off'>;
  fasteners: Record<string, 'tightened' | 'loosened'>;
  leds: Record<string, 'on' | 'off'>;
  screens: Record<string, MonitorScreenState>;
  isolatedSlot: string | null;
  cpuDemoPose: CpuDemoPose;
  safetySafe: boolean;
  highlights: WalkthroughHighlightTarget[];
}

export interface WalkthroughCameraTarget {
  position?: [number, number, number];
  target?: [number, number, number];
  focusSlot?: string;
  inspectPointId?: string;
  detailId?: string;
  offset?: [number, number, number];
  duration?: number;
}

export interface WalkthroughAction {
  type:
    | 'camera'
    | 'wait'
    | 'toggle-switch'
    | 'press-button'
    | 'set-screen'
    | 'set-latch'
    | 'disconnect-cable'
    | 'connect-cable'
    | 'join-split-cable'
    | 'move-part'
    | 'screwdriver'
    | 'turn-fastener'
    | 'cpu-demo-pose'
    | 'highlight';
  delay?: number;
  duration?: number;
  slot?: string;
  node?: string;
  ledNode?: string;
  pressAxis?: [number, number, number];
  pressDistance?: number;
  axis?: [number, number, number];
  distance?: number;
  turns?: number;
  useInsertAxis?: boolean;
  nodes?: string[];
  cableId?: string;
  cableIds?: string[];
  side?: 'from' | 'to' | 'both';
  state?: string;
  placement?: 'installed' | 'workbench' | 'hidden' | 'pose';
  mountSlot?: string;
  mountNode?: string;
  pose?: PoseDef;
  direction?: 'loosen' | 'tighten';
  toolSlot?: string;
  screwOffsets?: [number, number, number][];
  camera?: WalkthroughCameraTarget;
  highlights?: WalkthroughHighlightTarget[];
}

export interface WalkthroughFaultItem {
  id: string;
  title: string;
  beepCode?: string;
  symptom: string;
  fix: string;
  focusSlot: string;
  inspectPointId?: string;
  detailId?: string;
  extraHighlights?: WalkthroughHighlightTarget[];
  screenState?: MonitorScreenState;
}

export interface WalkthroughPinoutCell {
  pin: number;
  label: string;
  group?: string;
  color?: string;
  missing?: boolean;
  nc?: boolean;
}

export interface WalkthroughPinoutLegendItem {
  name: string;
  pins: string;
  polarity?: string;
  color: string;
  description?: string;
}

export interface WalkthroughInspectZoneRef {
  slot: string;
  inspectPointId?: string;
}

export interface WalkthroughCableCatalogItem {
  cableId: string;
  summary?: string;
  focusEnd?: 'from' | 'to';
}

export interface WalkthroughCableCatalogGroup {
  title: string;
  items: WalkthroughCableCatalogItem[];
}

export interface WalkthroughAssignmentPhoto {
  id: string;
  title: string;
  criteria: string;
  labOnly?: boolean;
  blocksProgress?: boolean;
}

export interface WalkthroughAssignmentTask {
  id: string;
  topic: string;
  hint?: string;
  datasheet?: string;
  blocksProgress?: boolean;
}

export interface WalkthroughStepAssignment {
  section?: string;
  photos?: WalkthroughAssignmentPhoto[];
  tasks?: WalkthroughAssignmentTask[];
}

export interface WalkthroughWidget {
  kind:
    | 'storage-formfactors'
    | 'cpu-demo-controls'
    | 'inventory-checklist'
    | 'lector-check'
    | 'lector-stop'
    | 'troubleshoot-checklist'
    | 'pinout-diagram'
    | 'inspect-details'
    | 'cable-catalog'
    | 'assignment-summary';
  slots?: string[];
  checklist?: string[];
  faults?: WalkthroughFaultItem[];
  title?: string;
  note?: string;
  photoHeading?: string;
  taskHeading?: string;
  blocksProgress?: boolean;
  rows?: WalkthroughPinoutCell[][];
  legend?: WalkthroughPinoutLegendItem[];
  allow3dPick?: boolean;
  zones?: WalkthroughInspectZoneRef[];
  groups?: WalkthroughCableCatalogGroup[];
}

export interface WalkthroughStepDef {
  id: string;
  number: string;
  title: string;
  summary?: string;
  body: string[];
  instructions?: string[];
  bullets?: string[];
  tip?: string;
  startDelaySec?: number;
  banner?: {
    kind: 'info' | 'safety' | 'demo-warning' | 'lector-check' | 'success';
    title: string;
    text: string;
  };
  camera?: WalkthroughCameraTarget;
  prepState?: WalkthroughSceneStateDelta;
  state: WalkthroughSceneStateDelta;
  actions?: WalkthroughAction[];
  inspectFocus?: Array<{
    label: string;
    slot: string;
    inspectPointId?: string;
    detailId?: string;
    camera?: WalkthroughCameraTarget;
  }>;
  assignment?: WalkthroughStepAssignment;
  widget?: WalkthroughWidget;
  widgets?: WalkthroughWidget[];
}

export interface WalkthroughPhaseDef {
  id: string;
  number: number;
  title: string;
  shortTitle?: string;
  steps: WalkthroughStepDef[];
}

export interface WalkthroughDefinition {
  id: string;
  assemblyId: string;
  title: string;
  subtitle?: string;
  version: string;
  defaultStartDelaySec?: number;
  initialState: WalkthroughSceneStateDelta;
  phases: WalkthroughPhaseDef[];
}

export interface DemoAssignmentSummaryPhoto extends WalkthroughAssignmentPhoto {
  stepIndex: number;
  stepNumber: string;
  stepTitle: string;
  section: string;
}

export interface DemoAssignmentSummaryTask extends WalkthroughAssignmentTask {
  stepIndex: number;
  stepNumber: string;
  stepTitle: string;
  section: string;
}

export interface DemoBlockingItem {
  kind: 'photo' | 'task' | 'selfcheck';
  id: string;
  label: string;
}

export interface DemoStepSnapshot {
  available: boolean;
  walkthroughId: string;
  title: string;
  subtitle: string;
  phaseIndex: number;
  stepIndex: number;
  totalSteps: number;
  isPlaying: boolean;
  playbackPhase: DemoPlaybackPhase;
  countdownSec: number;
  hasActions: boolean;
  nextBlocked: boolean;
  blockingItems: DemoBlockingItem[];
  blockedNotice: string | null;
  cpuDemoPose: CpuDemoPose;
  activeFaultId: string | null;
  activeCableId: string | null;
  checkedInventorySlots: string[];
  checkedSelfCheckItems: number[];
  checkedPhotoIds: string[];
  checkedTaskIds: string[];
  assignmentSummary: {
    photos: DemoAssignmentSummaryPhoto[];
    tasks: DemoAssignmentSummaryTask[];
  };
  phases: Array<{
    id: string;
    number: number;
    title: string;
    shortTitle: string;
    firstStepIndex: number;
    stepCount: number;
    steps: Array<{
      index: number;
      id: string;
      number: string;
      title: string;
      hasPhotos: boolean;
      hasTasks: boolean;
      photoCount: number;
      taskCount: number;
      photosDone: boolean;
      tasksDone: boolean;
      hasBlockingGate: boolean;
      gateCleared: boolean;
    }>;
  }>;
  currentStep: {
    index: number;
    id: string;
    number: string;
    title: string;
    summary?: string;
    body: string[];
    instructions: string[];
    bullets: string[];
    tip?: string;
    banner?: WalkthroughStepDef['banner'];
    assignment?: WalkthroughStepAssignment;
    inspectFocus: NonNullable<WalkthroughStepDef['inspectFocus']>;
    widget?: WalkthroughWidget;
    widgets: WalkthroughWidget[];
    safetySafe: boolean;
  } | null;
}

export type FeedbackLevel = 'info' | 'success' | 'warning' | 'error';

export interface FeedbackMessage {
  level: FeedbackLevel;
  title: string;
  body: string;
}

export interface PostCheckItem {
  ok: boolean;
  label: string;
  detail: string;
}

export interface EngineSnapshot {
  mode: AppMode;
  inspectLayout: LayoutMode;
  practiceScenario: LayoutMode;
  activeLayout: LayoutMode;
  assemblyTitle: string;
  assemblySubtitle: string;
  safetyStates: Array<{
    def: SafetyCheckDef;
    isSafe: boolean;
  }>;
  isolatedInstanceId: string | null;
  showHotspots: boolean;
  selectedPartId: string | null;
  selectedCableId: string | null;
  heldRotationDeg: number;
  instances: Array<{
    id: string;
    slot: string;
    label: string;
    partDef: PartDefinition;
    role: AssemblyInstanceDef['role'];
    effectiveRemovable: boolean;
    state: 'installed' | 'tray';
    mountedOn: MountRef | null;
    blockedByLabels: string[];
  }>;
  latches: Array<{
    key: string;
    instanceId: string;
    mountNode: string;
    label: string;
    isOpen: boolean;
  }>;
  cables: Array<{
    id: string;
    label: string;
    connectorLabel: string;
    color: string;
    interface: string;
    fromInstanceId: string;
    fromNode: string;
    fromPortLabel: string;
    toInstanceId: string;
    toNode: string;
    toPortLabel: string;
    connectedFeedback?: string;
    missingOnPostMessage?: string;
    fromFixed: boolean;
    fromConnected: boolean;
    fromConnectedNode: string | null;
    toConnected: boolean;
    connected: boolean;
    connectedNode: string | null;
    hasSplitConnector: boolean;
    splitJoined: boolean;
    splitLabel?: string;
    available: boolean;
    blockedByLabels: string[];
  }>;
  inspectPoints: Array<{
    instanceId: string;
    instanceLabel: string;
    point: PartInspectPoint;
  }>;
  activeInspectKey: string | null;
  activeDetailId: string | null;
  lastFeedback: FeedbackMessage | null;
  postResult: { ok: boolean; items: PostCheckItem[] } | null;
  hasWalkthrough: boolean;
  demo: DemoStepSnapshot | null;
  glossary: GlossaryEntry[];
}
