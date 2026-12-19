import type {
  CpuDemoPose,
  DemoAssignmentSummaryPhoto,
  DemoAssignmentSummaryTask,
  DemoBlockingItem,
  DemoPlaybackPhase,
  DemoStepSnapshot,
  PartDefinition,
  ResolvedWalkthroughState,
  WalkthroughAction,
  WalkthroughDefinition,
  WalkthroughFaultItem,
  WalkthroughSceneStateDelta,
  WalkthroughStepAssignment,
  WalkthroughStepDef,
  WalkthroughWidget
} from './types';

interface CompiledStep {
  index: number;
  phaseIndex: number;
  phaseId: string;
  def: WalkthroughStepDef;
  startState: ResolvedWalkthroughState;
  endState: ResolvedWalkthroughState;
  resolvedTitle: string;
  resolvedSummary?: string;
  resolvedBody: string[];
  resolvedInstructions: string[];
  resolvedBullets: string[];
  resolvedTip?: string;
  resolvedBanner?: WalkthroughStepDef['banner'];
  resolvedAssignment?: WalkthroughStepAssignment;
  resolvedWidgets: WalkthroughWidget[];
}

export interface WalkthroughHost {
  getPartBySlot(slot: string): PartDefinition | null;
  applyDemoSceneState(state: ResolvedWalkthroughState, camera?: WalkthroughStepDef['camera']): void;
  playDemoActions(
    actions: WalkthroughAction[],
    endState: ResolvedWalkthroughState,
    finalCamera?: WalkthroughStepDef['camera'],
    token?: number,
    isStillActive?: () => boolean
  ): Promise<void>;
  focusDemoInspect(
    slot: string,
    inspectPointId?: string,
    detailId?: string,
    camera?: WalkthroughStepDef['camera']
  ): void;
  focusDemoCable(cableId: string, focusEnd?: 'from' | 'to'): void;
  resetDemoStepOverview(state: ResolvedWalkthroughState, camera?: WalkthroughStepDef['camera']): void;
  setCpuDemoPoseInteractive(pose: CpuDemoPose): void;
  focusDemoFault(fault: WalkthroughFaultItem): void;
  notifyDemoChanged(): void;
}

function cloneState(s: ResolvedWalkthroughState): ResolvedWalkthroughState {
  return {
    parts: Object.fromEntries(
      Object.entries(s.parts).map(([k, v]) => [
        k,
        {
          ...v,
          pose: v.pose
            ? {
                position: [...v.pose.position] as [number, number, number],
                rotationDeg: v.pose.rotationDeg
                  ? ([...v.pose.rotationDeg] as [number, number, number])
                  : undefined
              }
            : undefined
        }
      ])
    ),
    cables: Object.fromEntries(Object.entries(s.cables).map(([k, v]) => [k, { ...v }])),
    latches: { ...s.latches },
    switches: { ...s.switches },
    fasteners: { ...s.fasteners },
    leds: { ...s.leds },
    screens: { ...s.screens },
    isolatedSlot: s.isolatedSlot,
    cpuDemoPose: s.cpuDemoPose,
    safetySafe: s.safetySafe,
    highlights: s.highlights.map((h) => ({ ...h, nodes: h.nodes ? [...h.nodes] : undefined }))
  };
}

function mergeDelta(base: ResolvedWalkthroughState, delta?: WalkthroughSceneStateDelta): ResolvedWalkthroughState {
  const next = cloneState(base);
  if (!delta) return next;

  if (delta.parts) {
    for (const [slot, ps] of Object.entries(delta.parts)) {
      next.parts[slot] = {
        ...ps,
        pose: ps.pose
          ? {
              position: [...ps.pose.position] as [number, number, number],
              rotationDeg: ps.pose.rotationDeg
                ? ([...ps.pose.rotationDeg] as [number, number, number])
                : undefined
            }
          : undefined
      };
    }
  }
  if (delta.cables) {
    for (const [cid, cs] of Object.entries(delta.cables)) {
      next.cables[cid] = { ...(next.cables[cid] || {}), ...cs };
    }
  }
  if (delta.latches) {
    for (const [k, v] of Object.entries(delta.latches)) {
      next.latches[k] = v;
    }
  }
  if (delta.switches) {
    for (const [k, v] of Object.entries(delta.switches)) {
      next.switches[k] = v;
    }
  }
  if (delta.fasteners) {
    for (const [k, v] of Object.entries(delta.fasteners)) {
      next.fasteners[k] = v;
    }
  }
  if (delta.leds) {
    for (const [k, v] of Object.entries(delta.leds)) {
      next.leds[k] = v;
    }
  }
  if (delta.screens) {
    for (const [k, v] of Object.entries(delta.screens)) {
      next.screens[k] = v;
    }
  }
  if (delta.isolatedSlot !== undefined) {
    next.isolatedSlot = delta.isolatedSlot;
  }
  if (delta.cpuDemoPose !== undefined) {
    next.cpuDemoPose = delta.cpuDemoPose;
  }
  if (delta.safetySafe !== undefined) {
    next.safetySafe = delta.safetySafe;
  }
  if (delta.highlights !== undefined) {
    next.highlights = delta.highlights.map((h) => ({ ...h, nodes: h.nodes ? [...h.nodes] : undefined }));
  }
  return next;
}

/**
 * Datagedreven, deterministische walkthrough-speler voor Orion3D Demo-modus.
 * - Vult tekstplaceholders ({{part.<slot>.name}}, {{part.<slot>.summary}}, ...) live in vanuit part.json.
 * - Compileert elke stap naar een volledige start- en eindtoestand zodat vooruit, achteruit en
 *   willekeurig springen naar elke fase of stap altijd 100% artefactvrij en deterministisch is.
 * - Ondersteunt een configureerbare startpauze (~2 s) met aftelindicator en 'Start nu'-knop.
 */
export class WalkthroughPlayer {
  private def: WalkthroughDefinition;
  private host: WalkthroughHost;
  private steps: CompiledStep[] = [];
  private currentStepIndex = 0;
  private isPlaying = false;
  private playbackPhase: DemoPlaybackPhase = 'idle';
  private countdownSec = 0;
  private skipDelayResolver: (() => void) | null = null;
  private runToken = 0;
  private activeCpuDemoPose: CpuDemoPose = 'assembled';
  private activeFaultId: string | null = null;
  private activeCableId: string | null = null;
  private checkedInventorySlots = new Set<string>();
  private checkedSelfCheckItems = new Set<number>();
  private checkedPhotoIds = new Set<string>();
  private checkedTaskIds = new Set<string>();
  private assignmentPhotos: DemoAssignmentSummaryPhoto[] = [];
  private assignmentTasks: DemoAssignmentSummaryTask[] = [];
  private blockedNotice: string | null = null;

  constructor(def: WalkthroughDefinition, host: WalkthroughHost) {
    this.def = def;
    this.host = host;
    this.compile();
    this.loadAssignmentProgress();
  }

  private getAssignmentStorageKey(): string {
    return `orion3d:assignment:${this.def.id}:v1`;
  }

  private loadAssignmentProgress(): void {
    this.checkedPhotoIds.clear();
    this.checkedTaskIds.clear();
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      const raw = window.localStorage.getItem(this.getAssignmentStorageKey());
      if (!raw) return;
      const parsed = JSON.parse(raw) as { checkedPhotos?: unknown; checkedTasks?: unknown };
      const validPhotos = new Set(this.assignmentPhotos.map((p) => p.id));
      const validTasks = new Set(this.assignmentTasks.map((t) => t.id));
      if (Array.isArray(parsed.checkedPhotos)) {
        for (const id of parsed.checkedPhotos) {
          if (typeof id === 'string' && validPhotos.has(id)) this.checkedPhotoIds.add(id);
        }
      }
      if (Array.isArray(parsed.checkedTasks)) {
        for (const id of parsed.checkedTasks) {
          if (typeof id === 'string' && validTasks.has(id)) this.checkedTaskIds.add(id);
        }
      }
    } catch {
      // Negeer opslagfouten (bv. geblokkeerde localStorage in privémodus)
    }
  }

  private saveAssignmentProgress(): void {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      window.localStorage.setItem(
        this.getAssignmentStorageKey(),
        JSON.stringify({
          checkedPhotos: [...this.checkedPhotoIds],
          checkedTasks: [...this.checkedTaskIds]
        })
      );
    } catch {
      // Negeer opslagfouten (bv. quotum of privémodus)
    }
  }

  private resolveText(text: string): string {
    return text.replace(/\{\{part\.([a-z0-9-]+)\.([a-zA-Z0-9]+)\}\}/g, (match, slot: string, field: string) => {
      const part = this.host.getPartBySlot(slot);
      if (!part) return match;
      if (field === 'name') return part.name;
      if (field === 'shortName') return part.shortName || part.name;
      if (field === 'summary') return part.summary || '';
      if (field === 'category') return part.category;
      if (field === 'dimensions') {
        const d = part.dimensionsMm;
        return `${d.width} × ${d.height} × ${d.depth} mm`;
      }
      if (field === 'datasheet') return part.datasheet?.title || '';
      return match;
    });
  }

  private compile(): void {
    const emptyState: ResolvedWalkthroughState = {
      parts: {},
      cables: {},
      latches: {},
      switches: {},
      fasteners: {},
      leds: {},
      screens: {},
      isolatedSlot: null,
      cpuDemoPose: 'assembled',
      safetySafe: false,
      highlights: []
    };

    let runningState = mergeDelta(emptyState, this.def.initialState);
    this.steps = [];
    this.assignmentPhotos = [];
    this.assignmentTasks = [];
    let flatIndex = 0;

    this.def.phases.forEach((phase, phaseIndex) => {
      for (const step of phase.steps) {
        const startState = cloneState(runningState);
        const endState = mergeDelta(startState, step.state);
        runningState = endState;

        const rawWidgets: WalkthroughWidget[] = [
          ...(step.widget ? [step.widget] : []),
          ...(step.widgets || [])
        ];
        const resolvedWidgets: WalkthroughWidget[] = rawWidgets.map((w) => ({
          ...w,
          title: w.title ? this.resolveText(w.title) : undefined,
          note: w.note ? this.resolveText(w.note) : undefined,
          photoHeading: w.photoHeading ? this.resolveText(w.photoHeading) : undefined,
          taskHeading: w.taskHeading ? this.resolveText(w.taskHeading) : undefined,
          checklist: w.checklist?.map((item) => this.resolveText(item)),
          groups: w.groups?.map((g) => ({
            title: this.resolveText(g.title),
            items: g.items.map((it) => ({
              ...it,
              summary: it.summary ? this.resolveText(it.summary) : undefined
            }))
          }))
        }));

        const resolvedTitle = this.resolveText(step.title);
        const resolvedAssignment: WalkthroughStepAssignment | undefined = step.assignment
          ? {
              section: step.assignment.section ? this.resolveText(step.assignment.section) : undefined,
              photos: step.assignment.photos?.map((ph) => ({
                ...ph,
                title: this.resolveText(ph.title),
                criteria: this.resolveText(ph.criteria),
                labOnly: ph.labOnly !== false
              })),
              tasks: step.assignment.tasks?.map((tk) => ({
                ...tk,
                topic: this.resolveText(tk.topic),
                hint: tk.hint ? this.resolveText(tk.hint) : undefined,
                datasheet: tk.datasheet ? this.resolveText(tk.datasheet) : undefined
              }))
            }
          : undefined;

        const stepIdx = flatIndex++;
        if (resolvedAssignment) {
          const sectionLabel = resolvedAssignment.section || resolvedTitle;
          for (const ph of resolvedAssignment.photos || []) {
            this.assignmentPhotos.push({
              ...ph,
              stepIndex: stepIdx,
              stepNumber: step.number,
              stepTitle: resolvedTitle,
              section: sectionLabel
            });
          }
          for (const tk of resolvedAssignment.tasks || []) {
            this.assignmentTasks.push({
              ...tk,
              stepIndex: stepIdx,
              stepNumber: step.number,
              stepTitle: resolvedTitle,
              section: sectionLabel
            });
          }
        }

        this.steps.push({
          index: stepIdx,
          phaseIndex,
          phaseId: phase.id,
          def: step,
          startState,
          endState,
          resolvedTitle,
          resolvedSummary: step.summary ? this.resolveText(step.summary) : undefined,
          resolvedBody: step.body.map((p) => this.resolveText(p)),
          resolvedInstructions: (step.instructions || []).map((i) => this.resolveText(i)),
          resolvedBullets: (step.bullets || []).map((b) => this.resolveText(b)),
          resolvedTip: step.tip ? this.resolveText(step.tip) : undefined,
          resolvedBanner: step.banner
            ? {
                ...step.banner,
                title: this.resolveText(step.banner.title),
                text: this.resolveText(step.banner.text)
              }
            : undefined,
          resolvedAssignment,
          resolvedWidgets
        });
      }
    });
  }

  public getStepCount(): number {
    return this.steps.length;
  }

  public getCurrentStepIndex(): number {
    return this.currentStepIndex;
  }

  public stop(): void {
    this.runToken++;
    this.isPlaying = false;
    this.playbackPhase = 'idle';
    this.countdownSec = 0;
    this.resolveSkipDelay();
  }

  private resolveSkipDelay(): void {
    if (this.skipDelayResolver) {
      const fn = this.skipDelayResolver;
      this.skipDelayResolver = null;
      fn();
    }
  }

  private stepHasBlockingGate(step: CompiledStep): boolean {
    if (step.resolvedAssignment?.photos?.some((p) => p.blocksProgress)) return true;
    if (step.resolvedAssignment?.tasks?.some((t) => t.blocksProgress)) return true;
    if (
      step.resolvedWidgets.some(
        (w) => (w.kind === 'lector-stop' || w.kind === 'lector-check') && w.blocksProgress
      )
    ) {
      return true;
    }
    return false;
  }

  private getStepBlockingItems(step: CompiledStep): DemoBlockingItem[] {
    const items: DemoBlockingItem[] = [];
    for (const ph of step.resolvedAssignment?.photos || []) {
      if (ph.blocksProgress && !this.checkedPhotoIds.has(ph.id)) {
        items.push({ kind: 'photo', id: ph.id, label: ph.title });
      }
    }
    for (const tk of step.resolvedAssignment?.tasks || []) {
      if (tk.blocksProgress && !this.checkedTaskIds.has(tk.id)) {
        items.push({ kind: 'task', id: tk.id, label: tk.topic });
      }
    }
    for (const w of step.resolvedWidgets) {
      if ((w.kind === 'lector-stop' || w.kind === 'lector-check') && w.blocksProgress) {
        const total = w.checklist?.length || 4;
        if (this.checkedSelfCheckItems.size < total) {
          items.push({
            kind: 'selfcheck',
            id: `selfcheck:${step.def.id}`,
            label: `Zelfcheck volledig afvinken (${this.checkedSelfCheckItems.size}/${total})`
          });
        }
      }
    }
    return items;
  }

  public start(stepIndex = 0): void {
    void this.goToStep(stepIndex, true, false);
  }

  public nextStep(): void {
    if (this.currentStepIndex < this.steps.length - 1) {
      void this.goToStep(this.currentStepIndex + 1, true, false);
    }
  }

  public prevStep(): void {
    if (this.currentStepIndex > 0) {
      void this.goToStep(this.currentStepIndex - 1, false, true);
    }
  }

  public replayCurrentStep(): void {
    void this.goToStep(this.currentStepIndex, true, true);
  }

  public startAnimationNow(): void {
    if (this.playbackPhase === 'countdown') {
      this.resolveSkipDelay();
    } else if (this.playbackPhase === 'idle') {
      this.replayCurrentStep();
    }
  }

  public goToPhase(phaseIndex: number): void {
    const first = this.steps.find((s) => s.phaseIndex === phaseIndex);
    if (first) {
      void this.goToStep(first.index, true, false);
    }
  }

  private waitStartDelay(seconds: number, token: number): Promise<boolean> {
    if (seconds <= 0) return Promise.resolve(this.runToken === token);

    return new Promise((resolve) => {
      let remainingMs = Math.round(seconds * 1000);
      this.playbackPhase = 'countdown';
      this.countdownSec = Math.ceil(remainingMs / 1000);
      this.host.notifyDemoChanged();

      let finished = false;
      let timerId: number | null = null;

      const finish = () => {
        if (finished) return;
        finished = true;
        if (timerId !== null) window.clearTimeout(timerId);
        if (this.skipDelayResolver === finish) {
          this.skipDelayResolver = null;
        }
        resolve(this.runToken === token);
      };

      this.skipDelayResolver = finish;

      const tick = () => {
        if (finished || this.runToken !== token) {
          finish();
          return;
        }
        if (remainingMs <= 0) {
          finish();
          return;
        }
        const chunk = Math.min(remainingMs, 1000);
        this.countdownSec = Math.max(1, Math.ceil(remainingMs / 1000));
        this.host.notifyDemoChanged();
        remainingMs -= chunk;
        timerId = window.setTimeout(tick, chunk);
      };

      const firstChunk = Math.min(remainingMs, 1000);
      remainingMs -= firstChunk;
      timerId = window.setTimeout(tick, firstChunk);
    });
  }

  public async goToStep(targetIndex: number, playAnimation = true, skipStartDelay = false): Promise<void> {
    if (this.steps.length === 0) return;
    const clamped = Math.max(0, Math.min(this.steps.length - 1, targetIndex));

    // Controleer of een verplichte actie (blocksProgress: true) op de huidige of een tussenliggende stap verdergaan blokkeert
    if (clamped > this.currentStepIndex) {
      for (let i = this.currentStepIndex; i < clamped; i++) {
        const gateStep = this.steps[i];
        const blocking = this.getStepBlockingItems(gateStep);
        if (blocking.length > 0) {
          const labels = blocking.map((b) => b.label).join(' • ');
          if (i === this.currentStepIndex) {
            this.blockedNotice = `Rond eerst de verplichte actie op Stap ${gateStep.def.number} af: ${labels}`;
            this.host.notifyDemoChanged();
            return;
          }
          // Student probeerde een blokkerende stap over te slaan: leid rechtstreeks naar die stap
          this.blockedNotice = `Stap ${gateStep.def.number} vereist eerst deze verplichte actie voor je verder kan: ${labels}`;
          await this.goToStep(i, playAnimation, skipStartDelay);
          this.blockedNotice = `Stap ${gateStep.def.number} vereist eerst deze verplichte actie voor je verder kan: ${labels}`;
          this.host.notifyDemoChanged();
          return;
        }
      }
    }

    const step = this.steps[clamped];
    this.blockedNotice = null;

    const token = ++this.runToken;
    this.resolveSkipDelay();
    this.currentStepIndex = clamped;
    this.activeFaultId = null;
    this.activeCableId = null;
    this.activeCpuDemoPose = step.endState.cpuDemoPose;

    const hasActions = Boolean(step.def.actions && step.def.actions.length > 0);
    if (playAnimation && hasActions) {
      this.isPlaying = true;
      this.playbackPhase = 'playing';
      this.countdownSec = 0;

      // Structurele voorbereidingsstaat: pas optionele prepState en een wissel van isolatedSlot
      // onmiddellijk toe vóór de 2s startpauze en acties zodat de student direct het juiste startbeeld ziet!
      let animStartState = cloneState(step.startState);
      if (step.def.prepState) {
        animStartState = mergeDelta(animStartState, step.def.prepState);
      }
      if (step.endState.isolatedSlot !== step.startState.isolatedSlot) {
        animStartState.isolatedSlot = step.endState.isolatedSlot;
        animStartState.highlights = step.endState.highlights.map((h) => ({
          ...h,
          nodes: h.nodes ? [...h.nodes] : undefined
        }));
      }

      const firstAction = step.def.actions![0];
      const openingCamera = firstAction?.type === 'camera' && firstAction.camera ? firstAction.camera : step.def.camera;
      this.host.applyDemoSceneState(animStartState, openingCamera);
      this.host.notifyDemoChanged();

      const startDelaySec = skipStartDelay
        ? 0
        : (step.def.startDelaySec ?? this.def.defaultStartDelaySec ?? 2.0);
      if (startDelaySec > 0) {
        const stillActive = await this.waitStartDelay(startDelaySec, token);
        if (!stillActive || this.runToken !== token) return;
      }

      this.playbackPhase = 'playing';
      this.countdownSec = 0;
      this.host.notifyDemoChanged();

      await this.host.playDemoActions(
        step.def.actions!,
        step.endState,
        step.def.camera,
        token,
        () => this.runToken === token
      );

      if (this.runToken !== token) return;
      // Verzeker dat de eindtoestand exact overeenkomt met de gedeclareerde eindstaat
      this.host.applyDemoSceneState(step.endState);
      this.activeCpuDemoPose = step.endState.cpuDemoPose;
      this.isPlaying = false;
      this.playbackPhase = 'idle';
      this.countdownSec = 0;
      this.host.notifyDemoChanged();
    } else {
      this.isPlaying = false;
      this.playbackPhase = 'idle';
      this.countdownSec = 0;
      this.host.applyDemoSceneState(step.endState, step.def.camera);
      this.host.notifyDemoChanged();
    }
  }

  public focusInspect(
    slot: string,
    inspectPointId?: string,
    detailId?: string,
    camera?: WalkthroughStepDef['camera']
  ): void {
    this.runToken++;
    this.resolveSkipDelay();
    this.isPlaying = false;
    this.playbackPhase = 'idle';
    this.countdownSec = 0;
    this.activeCableId = null;
    this.host.focusDemoInspect(slot, inspectPointId, detailId, camera);
    this.host.notifyDemoChanged();
  }

  public selectCable(cableId: string, focusEnd?: 'from' | 'to'): void {
    this.runToken++;
    this.resolveSkipDelay();
    this.isPlaying = false;
    this.playbackPhase = 'idle';
    this.countdownSec = 0;
    this.activeCableId = cableId;
    this.host.focusDemoCable(cableId, focusEnd);
    this.host.notifyDemoChanged();
  }

  public resetStepOverview(): void {
    const step = this.steps[this.currentStepIndex];
    if (!step) return;
    this.runToken++;
    this.resolveSkipDelay();
    this.isPlaying = false;
    this.playbackPhase = 'idle';
    this.countdownSec = 0;
    this.activeFaultId = null;
    this.activeCableId = null;
    this.host.resetDemoStepOverview(step.endState, step.def.camera);
    this.host.notifyDemoChanged();
  }

  public setCpuDemoPose(pose: CpuDemoPose): void {
    this.runToken++;
    this.resolveSkipDelay();
    this.isPlaying = false;
    this.playbackPhase = 'idle';
    this.countdownSec = 0;
    this.activeCableId = null;
    this.activeCpuDemoPose = pose;
    this.host.setCpuDemoPoseInteractive(pose);
    this.host.notifyDemoChanged();
  }

  public toggleInventorySlot(slot: string): void {
    if (this.checkedInventorySlots.has(slot)) {
      this.checkedInventorySlots.delete(slot);
    } else {
      this.checkedInventorySlots.add(slot);
    }
    this.host.focusDemoInspect(slot);
    this.host.notifyDemoChanged();
  }

  public toggleSelfCheckItem(index: number): void {
    if (this.checkedSelfCheckItems.has(index)) {
      this.checkedSelfCheckItems.delete(index);
    } else {
      this.checkedSelfCheckItems.add(index);
    }
    const cur = this.steps[this.currentStepIndex];
    if (cur && this.getStepBlockingItems(cur).length === 0) this.blockedNotice = null;
    this.host.notifyDemoChanged();
  }

  public toggleAssignmentPhoto(photoId: string): void {
    if (this.checkedPhotoIds.has(photoId)) {
      this.checkedPhotoIds.delete(photoId);
    } else {
      this.checkedPhotoIds.add(photoId);
    }
    this.saveAssignmentProgress();
    const cur = this.steps[this.currentStepIndex];
    if (cur && this.getStepBlockingItems(cur).length === 0) this.blockedNotice = null;
    this.host.notifyDemoChanged();
  }

  public toggleAssignmentTask(taskId: string): void {
    if (this.checkedTaskIds.has(taskId)) {
      this.checkedTaskIds.delete(taskId);
    } else {
      this.checkedTaskIds.add(taskId);
    }
    this.saveAssignmentProgress();
    const cur = this.steps[this.currentStepIndex];
    if (cur && this.getStepBlockingItems(cur).length === 0) this.blockedNotice = null;
    this.host.notifyDemoChanged();
  }

  public resetAssignmentProgress(): void {
    this.checkedPhotoIds.clear();
    this.checkedTaskIds.clear();
    this.blockedNotice = null;
    this.saveAssignmentProgress();
    this.host.notifyDemoChanged();
  }

  public selectFault(faultId: string): void {
    const step = this.steps[this.currentStepIndex];
    const faultWidget = step?.resolvedWidgets.find((w) => w.kind === 'troubleshoot-checklist');
    const fault = faultWidget?.faults?.find((f) => f.id === faultId);
    if (!fault) return;
    this.runToken++;
    this.resolveSkipDelay();
    this.isPlaying = false;
    this.playbackPhase = 'idle';
    this.countdownSec = 0;
    this.activeCableId = null;
    this.activeFaultId = faultId;
    this.host.focusDemoFault(fault);
    this.host.notifyDemoChanged();
  }

  public getSnapshot(): DemoStepSnapshot {
    const step = this.steps[this.currentStepIndex] || null;
    const phases: DemoStepSnapshot['phases'] = this.def.phases.map((p, phaseIndex) => {
      const phaseSteps = this.steps.filter((s) => s.phaseIndex === phaseIndex);
      return {
        id: p.id,
        number: p.number,
        title: this.resolveText(p.title),
        shortTitle: p.shortTitle || `Fase ${p.number}`,
        firstStepIndex: phaseSteps[0]?.index ?? 0,
        stepCount: phaseSteps.length,
        steps: phaseSteps.map((s) => {
          const photos = s.resolvedAssignment?.photos || [];
          const tasks = s.resolvedAssignment?.tasks || [];
          const hasBlockingGate = this.stepHasBlockingGate(s);
          const gateCleared = !hasBlockingGate || this.getStepBlockingItems(s).length === 0;
          return {
            index: s.index,
            id: s.def.id,
            number: s.def.number,
            title: s.resolvedTitle,
            hasPhotos: photos.length > 0,
            hasTasks: tasks.length > 0,
            photoCount: photos.length,
            taskCount: tasks.length,
            photosDone: photos.length > 0 && photos.every((ph) => this.checkedPhotoIds.has(ph.id)),
            tasksDone: tasks.length > 0 && tasks.every((tk) => this.checkedTaskIds.has(tk.id)),
            hasBlockingGate,
            gateCleared
          };
        })
      };
    });

    const hasActions = Boolean(step?.def.actions && step.def.actions.length > 0);
    const blockingItems = step ? this.getStepBlockingItems(step) : [];
    const nextBlocked = blockingItems.length > 0;

    return {
      available: this.steps.length > 0,
      walkthroughId: this.def.id,
      title: this.def.title,
      subtitle: this.def.subtitle || '',
      phaseIndex: step ? step.phaseIndex : 0,
      stepIndex: this.currentStepIndex,
      totalSteps: this.steps.length,
      isPlaying: this.isPlaying,
      playbackPhase: this.playbackPhase,
      countdownSec: this.countdownSec,
      hasActions,
      nextBlocked,
      blockingItems,
      blockedNotice: this.blockedNotice,
      cpuDemoPose: this.activeCpuDemoPose,
      activeFaultId: this.activeFaultId,
      activeCableId: this.activeCableId,
      checkedInventorySlots: [...this.checkedInventorySlots],
      checkedSelfCheckItems: [...this.checkedSelfCheckItems],
      checkedPhotoIds: [...this.checkedPhotoIds],
      checkedTaskIds: [...this.checkedTaskIds],
      assignmentSummary: {
        photos: this.assignmentPhotos,
        tasks: this.assignmentTasks
      },
      phases,
      currentStep: step
        ? {
            index: step.index,
            id: step.def.id,
            number: step.def.number,
            title: step.resolvedTitle,
            summary: step.resolvedSummary,
            body: step.resolvedBody,
            instructions: step.resolvedInstructions,
            bullets: step.resolvedBullets,
            tip: step.resolvedTip,
            banner: step.resolvedBanner,
            assignment: step.resolvedAssignment,
            inspectFocus: step.def.inspectFocus || [],
            widget: step.resolvedWidgets[0],
            widgets: step.resolvedWidgets,
            safetySafe: step.endState.safetySafe
          }
        : null
    };
  }
}
