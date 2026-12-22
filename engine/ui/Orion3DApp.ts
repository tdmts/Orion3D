import { Orion3DEngine, type ProjectedOverlay } from '../Orion3DEngine';
import type { EngineSnapshot, GlossaryEntry, PartInspectDetail, PartInspectPoint, WalkthroughWidget } from '../types';

const ICONS = {
  warning: `<svg viewBox="0 0 16 16" class="orion-ico" aria-hidden="true"><path d="M8.982 1.566a1.13 1.13 0 0 0-1.96 0L.165 13.233c-.457.778.091 1.767.98 1.767h13.713c.889 0 1.438-.99.98-1.767L8.982 1.566zM8 5c.535 0 .954.462.9.995l-.35 3.507a.552.552 0 0 1-1.1 0L7.1 5.995A.905.905 0 0 1 8 5zm.002 6a1 1 0 1 1 0 2 1 1 0 0 1 0-2z"/></svg>`,
  info: `<svg viewBox="0 0 16 16" class="orion-ico" aria-hidden="true"><path d="M8 16A8 8 0 1 0 8 0a8 8 0 0 0 0 16zm.93-9.412-1 4.705c-.07.34.029.533.304.533.194 0 .487-.07.686-.246l-.088.416c-.287.346-.92.598-1.465.598-.703 0-1.002-.422-.808-1.319l.738-3.468c.064-.293.006-.399-.287-.47l-.451-.081.082-.381 2.29-.287zM8 5.5a1 1 0 1 1 0-2 1 1 0 0 1 0 2z"/></svg>`,
  tip: `<svg viewBox="0 0 16 16" class="orion-ico" aria-hidden="true"><path d="M2 6a6 6 0 1 1 10.174 4.31c-.203.196-.359.4-.453.619l-.762 1.769A.5.5 0 0 1 10.5 13h-5a.5.5 0 0 1-.46-.302l-.761-1.77a1.964 1.964 0 0 0-.453-.618A5.984 5.984 0 0 1 2 6zm3 8.5a.5.5 0 0 1 .5-.5h5a.5.5 0 0 1 0 1l-.224.447a1 1 0 0 1-.894.553H6.618a1 1 0 0 1-.894-.553L5.5 15a.5.5 0 0 1-.5-.5z"/></svg>`,
  check: `<svg viewBox="0 0 16 16" class="orion-ico" aria-hidden="true"><path d="M10.854 7.146a.5.5 0 0 1 0 .708l-3 3a.5.5 0 0 1-.708 0l-1.5-1.5a.5.5 0 1 1 .708-.708L7.5 9.793l2.646-2.647a.5.5 0 0 1 .708 0z"/><path d="M4 1.5H3a2 2 0 0 0-2 2V14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V3.5a2 2 0 0 0-2-2h-1v1h1a1 1 0 0 1 1 1V14a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V3.5a1 1 0 0 1 1-1h1v-1z"/><path d="M9.5 1a.5.5 0 0 1 .5.5v1a.5.5 0 0 1-.5.5h-3a.5.5 0 0 1-.5-.5v-1a.5.5 0 0 1 .5-.5h3z"/></svg>`,
  camera: `<svg viewBox="0 0 16 16" class="orion-ico" aria-hidden="true"><path d="M10.5 8.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z"/><path d="M2 4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-1.172a2 2 0 0 1-1.414-.586l-.828-.828A2 2 0 0 0 9.172 2H6.828a2 2 0 0 0-1.414.586l-.828.828A2 2 0 0 1 3.172 4H2zm.5 2a.5.5 0 1 1 0-1 .5.5 0 0 1 0 1zm9 2.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0z"/></svg>`
};

export class Orion3DApp {
  private rootEl: HTMLElement;
  private engine: Orion3DEngine;
  private bodyEl: HTMLDivElement;
  private resizerEl: HTMLDivElement;
  private focusBtnEl: HTMLButtonElement;
  private overlayLayer: HTMLDivElement;
  private sidebarContent: HTMLDivElement;
  private headerSlot: HTMLDivElement;
  private feedbackEl: HTMLDivElement;
  private floatingBarEl: HTMLDivElement;
  private viewportControlsEl: HTMLDivElement;
  private vpAnimSlotEl!: HTMLSpanElement;
  private lastVpAnimMarkup = '';
  private stepDrawerEl: HTMLDivElement;
  private glossaryModalEl: HTMLDivElement;
  private glossaryTooltipEl: HTMLDivElement;
  private overlayElements = new Map<string, HTMLButtonElement>();
  private lastSnapshot: EngineSnapshot | null = null;
  private lastRenderedStepIndex: number | null = null;
  private glossaryEntries: GlossaryEntry[] = [];
  private glossaryByKey = new Map<string, GlossaryEntry>();
  private glossaryRegex: RegExp | null = null;
  private glossaryOpen = false;
  private glossaryQuery = '';
  private stepDrawerOpen = false;
  private splitPct = 55;
  private focus3D = false;

  constructor(rootEl: HTMLElement) {
    this.rootEl = rootEl;
    this.rootEl.innerHTML = `
      <div class="orion3d-shell">
        <header class="orion3d-topbar" data-slot="header"></header>
        <div class="orion3d-body" data-slot="body" style="--split-3d: 55%;">
          <main class="orion3d-viewport" data-slot="viewport">
            <div class="orion3d-canvas" data-slot="canvas"></div>
            <div class="orion3d-overlays" data-slot="overlays"></div>
            <div class="orion3d-floating-bar" data-slot="floating-bar"></div>
            <div class="orion3d-viewport-controls" data-slot="viewport-controls"></div>
            <div class="orion3d-feedback" data-slot="feedback"></div>
          </main>
          <div class="orion3d-split-resizer" data-slot="resizer" role="separator" aria-orientation="horizontal" aria-label="Verhouding tussen 3D-model en uitleg aanpassen" title="Sleep om de verhouding 3D / uitleg aan te passen">
            <span class="split-grip" aria-hidden="true"></span>
            <button type="button" class="split-focus-btn" data-action="toggle-focus3d" title="Verberg de uitleg tijdelijk om het 3D-model groot te bekijken">▾ 3D focussen</button>
          </div>
          <aside class="orion3d-sidebar" data-slot="sidebar"></aside>
        </div>
        <div class="step-drawer-backdrop" data-slot="step-drawer" hidden></div>
        <div class="glossary-modal-backdrop" data-slot="glossary-modal" hidden></div>
        <div class="glossary-popover" data-slot="glossary-popover" role="tooltip" hidden></div>
      </div>
    `;

    this.headerSlot = this.rootEl.querySelector('[data-slot="header"]')!;
    this.bodyEl = this.rootEl.querySelector('[data-slot="body"]')!;
    this.resizerEl = this.rootEl.querySelector('[data-slot="resizer"]')!;
    this.focusBtnEl = this.rootEl.querySelector('[data-action="toggle-focus3d"]')!;
    this.overlayLayer = this.rootEl.querySelector('[data-slot="overlays"]')!;
    this.sidebarContent = this.rootEl.querySelector('[data-slot="sidebar"]')!;
    this.feedbackEl = this.rootEl.querySelector('[data-slot="feedback"]')!;
    this.floatingBarEl = this.rootEl.querySelector('[data-slot="floating-bar"]')!;
    this.viewportControlsEl = this.rootEl.querySelector('[data-slot="viewport-controls"]')!;
    this.stepDrawerEl = this.rootEl.querySelector('[data-slot="step-drawer"]')!;
    this.glossaryModalEl = this.rootEl.querySelector('[data-slot="glossary-modal"]')!;
    this.glossaryTooltipEl = this.rootEl.querySelector('[data-slot="glossary-popover"]')!;

    const canvasHost = this.rootEl.querySelector<HTMLElement>('[data-slot="canvas"]')!;
    this.engine = new Orion3DEngine(canvasHost);

    this.engine.onSnapshot((snap) => this.renderUI(snap));
    this.engine.onOverlays((overlays) => this.renderOverlays(overlays));
    this.initViewportControls();
    this.bindGlossaryTooltipEvents();
    this.bindSplitResizerEvents();

    document.addEventListener('fullscreenchange', () => {
      if (this.lastSnapshot) this.renderTopbar(this.lastSnapshot);
    });

    window.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape') {
        if (this.glossaryOpen) {
          this.glossaryOpen = false;
          this.renderGlossaryModal();
          return;
        }
        if (this.stepDrawerOpen) {
          this.stepDrawerOpen = false;
          this.renderStepDrawer();
          if (this.lastSnapshot) this.renderTopbar(this.lastSnapshot);
          return;
        }
      }
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
      if (this.glossaryOpen || this.stepDrawerOpen) return;
      if (
        ev.target instanceof HTMLInputElement ||
        ev.target instanceof HTMLTextAreaElement ||
        ev.target instanceof HTMLSelectElement ||
        (ev.target instanceof HTMLElement && ev.target.isContentEditable)
      ) {
        return;
      }
      if (ev.key === 'r' || ev.key === 'R') {
        this.engine.rotateHeldPart();
      } else if (ev.key === 'ArrowRight') {
        if (this.engine.getSnapshot().mode === 'demo') this.handleDemoNext();
      } else if (ev.key === 'ArrowLeft') {
        if (this.engine.getSnapshot().mode === 'demo') this.engine.demoPrevStep();
      } else if (ev.key === '+' || ev.key === '=' || ev.code === 'NumpadAdd') {
        ev.preventDefault();
        this.engine.zoomStep('in');
      } else if (ev.key === '-' || ev.code === 'NumpadSubtract') {
        ev.preventDefault();
        this.engine.zoomStep('out');
      }
    });
  }

  public async load(assemblyUrl: string): Promise<void> {
    try {
      await this.engine.loadAssembly(assemblyUrl);
      this.applyStepFromHash();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.feedbackEl.innerHTML = `<div class="toast toast-error"><strong>Fout bij laden</strong><p>${this.esc(msg)}</p></div>`;
    }
  }

  private applyStepFromHash(): void {
    const m = /^#step=([A-Za-z0-9._-]+)$/.exec(window.location.hash.trim());
    if (!m) return;
    const targetNum = m[1];
    const snap = this.engine.getSnapshot();
    if (!snap.demo) return;
    for (const ph of snap.demo.phases) {
      const found = ph.steps.find((st) => st.number === targetNum || st.id === targetNum);
      if (found) {
        this.engine.demoGoToStep(found.index);
        return;
      }
    }
  }

  private async toggleFullscreen(): Promise<void> {
    const openFallbackTab = () => {
      const url = new URL(window.location.href);
      const stepNum = this.lastSnapshot?.demo?.currentStep?.number;
      if (stepNum) url.hash = `step=${stepNum}`;
      window.open(url.toString(), '_blank', 'noopener');
    };

    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        return;
      }
      if (document.fullscreenEnabled && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
        return;
      }
      openFallbackTab();
    } catch {
      openFallbackTab();
    }
  }

  private bindSplitResizerEvents(): void {
    this.focusBtnEl.addEventListener('click', (ev) => {
      ev.stopPropagation();
      this.setFocus3D(!this.focus3D);
    });

    this.resizerEl.addEventListener('pointerdown', (ev) => {
      if ((ev.target as HTMLElement | null)?.closest('button')) return;
      ev.preventDefault();
      if (this.focus3D) {
        this.setFocus3D(false);
      }
      this.resizerEl.classList.add('dragging');
      this.bodyEl.classList.add('is-resizing');
      try {
        this.resizerEl.setPointerCapture(ev.pointerId);
      } catch {
        // Negeer als pointer capture niet ondersteund is
      }

      const rect = this.bodyEl.getBoundingClientRect();
      const onMove = (m: PointerEvent) => {
        if (rect.height <= 0) return;
        const pct = Math.round(((m.clientY - rect.top) / rect.height) * 100);
        this.splitPct = Math.max(28, Math.min(82, pct));
        this.bodyEl.style.setProperty('--split-3d', `${this.splitPct}%`);
      };
      const onUp = () => {
        this.resizerEl.classList.remove('dragging');
        this.bodyEl.classList.remove('is-resizing');
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
    });
  }

  private setFocus3D(active: boolean): void {
    this.focus3D = active;
    this.bodyEl.classList.toggle('is-focus-3d', active);
    this.focusBtnEl.textContent = active ? '▴ Toon uitleg' : '▾ 3D focussen';
    this.focusBtnEl.title = active
      ? 'Toon uitleg en opdrachten weer volledig'
      : 'Verberg de uitleg tijdelijk om het 3D-model groot te bekijken';
    if (this.lastSnapshot && this.lastSnapshot.mode === 'demo') {
      this.renderDemoSidebar(this.lastSnapshot);
    }
  }

  private handleDemoNext(): void {
    const wasBlocked = Boolean(this.lastSnapshot?.demo?.nextBlocked);
    if (wasBlocked && this.focus3D) {
      this.setFocus3D(false);
    }
    this.engine.demoNextStep();
    if (wasBlocked) {
      const target =
        this.sidebarContent.querySelector<HTMLElement>('.assignment-item.is-blocking') ||
        this.sidebarContent.querySelector<HTMLElement>('.demo-assignment-card') ||
        this.sidebarContent.querySelector<HTMLElement>('.lector-stop-card');
      target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  private esc(text: string): string {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  private ensureGlossaryCompiled(entries: GlossaryEntry[]): void {
    if (entries === this.glossaryEntries && this.glossaryRegex) return;
    this.glossaryEntries = entries;
    this.glossaryByKey.clear();
    if (!entries || entries.length === 0) {
      this.glossaryRegex = null;
      return;
    }
    const keys: string[] = [];
    for (const entry of entries) {
      for (const k of [entry.term, ...(entry.aliases || [])]) {
        if (!this.glossaryByKey.has(k)) {
          this.glossaryByKey.set(k, entry);
          keys.push(k);
        }
      }
    }
    keys.sort((a, b) => b.length - a.length);
    const pattern = keys.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
    this.glossaryRegex = new RegExp(`(?<![A-Za-z0-9_])(${pattern})(?![A-Za-z0-9_])`, 'g');
  }

  private richText(text: string): string {
    if (!this.glossaryRegex || !text) return this.esc(text);
    this.glossaryRegex.lastIndex = 0;
    let out = '';
    let lastIdx = 0;
    let match: RegExpExecArray | null;
    while ((match = this.glossaryRegex.exec(text)) !== null) {
      const idx = match.index;
      const token = match[0];
      const entry = this.glossaryByKey.get(token);
      if (!entry) continue;
      if (idx > lastIdx) {
        out += this.esc(text.slice(lastIdx, idx));
      }
      out += `<abbr class="glossary-term" tabindex="0" data-glossary-key="${this.esc(token)}" title="${this.esc(`${entry.fullName} — ${entry.explanation}`)}">${this.esc(token)}</abbr>`;
      lastIdx = idx + token.length;
    }
    if (lastIdx < text.length) {
      out += this.esc(text.slice(lastIdx));
    }
    return out;
  }

  private bindGlossaryTooltipEvents(): void {
    const showFor = (el: HTMLElement) => {
      const key = el.dataset.glossaryKey;
      const entry = key ? this.glossaryByKey.get(key) : undefined;
      if (!entry) return;
      this.glossaryTooltipEl.innerHTML = `
        <div class="glossary-popover-head">
          <strong>${this.esc(entry.term)}</strong>
          <span>${this.esc(entry.category)}</span>
        </div>
        <div class="glossary-popover-full">${this.esc(entry.fullName)}</div>
        <p>${this.esc(entry.explanation)}</p>
      `;
      this.glossaryTooltipEl.hidden = false;
      const rect = el.getBoundingClientRect();
      const popW = Math.min(310, window.innerWidth - 24);
      this.glossaryTooltipEl.style.maxWidth = `${popW}px`;
      const popRect = this.glossaryTooltipEl.getBoundingClientRect();
      let left = rect.left + rect.width / 2 - popRect.width / 2;
      left = Math.max(12, Math.min(window.innerWidth - popRect.width - 12, left));
      let top = rect.top - popRect.height - 8;
      if (top < 12) top = rect.bottom + 8;
      this.glossaryTooltipEl.style.left = `${left}px`;
      this.glossaryTooltipEl.style.top = `${top}px`;
    };

    const hide = () => {
      this.glossaryTooltipEl.hidden = true;
    };

    this.rootEl.addEventListener('mouseover', (ev) => {
      const target = (ev.target as HTMLElement | null)?.closest<HTMLElement>('.glossary-term');
      if (target) showFor(target);
    });
    this.rootEl.addEventListener('mouseout', (ev) => {
      const target = (ev.target as HTMLElement | null)?.closest<HTMLElement>('.glossary-term');
      if (target) hide();
    });
    this.rootEl.addEventListener('focusin', (ev) => {
      const target = (ev.target as HTMLElement | null)?.closest<HTMLElement>('.glossary-term');
      if (target) showFor(target);
    });
    this.rootEl.addEventListener('focusout', (ev) => {
      const target = (ev.target as HTMLElement | null)?.closest<HTMLElement>('.glossary-term');
      if (target) hide();
    });
    this.rootEl.addEventListener('click', (ev) => {
      const target = (ev.target as HTMLElement | null)?.closest<HTMLElement>('.glossary-term');
      if (target) {
        ev.stopPropagation();
        showFor(target);
      } else {
        hide();
      }
    });
  }

  private renderGlossaryModal(): void {
    if (!this.glossaryOpen) {
      this.glossaryModalEl.hidden = true;
      this.glossaryModalEl.innerHTML = '';
      return;
    }

    const q = this.glossaryQuery.trim().toLowerCase();
    const filtered = this.glossaryEntries.filter((e) => {
      if (!q) return true;
      return (
        e.term.toLowerCase().includes(q) ||
        e.fullName.toLowerCase().includes(q) ||
        e.explanation.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q) ||
        (e.aliases || []).some((a) => a.toLowerCase().includes(q))
      );
    });

    const grouped = new Map<string, GlossaryEntry[]>();
    for (const entry of filtered) {
      const list = grouped.get(entry.category) || [];
      list.push(entry);
      grouped.set(entry.category, list);
    }

    const sectionsMarkup =
      grouped.size > 0
        ? [...grouped.entries()]
            .map(
              ([cat, items]) => `
            <div class="glossary-cat">
              <h3>${this.esc(cat)} (${items.length})</h3>
              <dl class="glossary-list">
                ${items
                  .map(
                    (e) => `
                  <div class="glossary-row">
                    <dt>
                      <span class="glossary-term-badge">${this.esc(e.term)}</span>
                      <span class="glossary-full">${this.esc(e.fullName)}</span>
                    </dt>
                    <dd>${this.esc(e.explanation)}</dd>
                  </div>
                `
                  )
                  .join('')}
              </dl>
            </div>
          `
            )
            .join('')
        : `<p class="muted" style="padding: 16px 0;">Geen afkortingen gevonden voor "${this.esc(this.glossaryQuery)}".</p>`;

    this.glossaryModalEl.hidden = false;
    this.glossaryModalEl.innerHTML = `
      <div class="glossary-modal" role="dialog" aria-modal="true" aria-label="Begrippenlijst afkortingen">
        <div class="glossary-modal-head">
          <div>
            <h2>Begrippen &amp; Afkortingen</h2>
            <p class="muted" style="margin: 2px 0 0;">Klik of zweef in de app ook gerust over onderstreepte afkortingen voor directe uitleg.</p>
          </div>
          <button type="button" class="btn-ghost btn-sm" data-glossary-close aria-label="Sluiten">✕ Sluiten</button>
        </div>
        <div class="glossary-search-row">
          <input
            type="search"
            class="glossary-search-input"
            data-glossary-search
            placeholder="Zoek afkorting of term (bv. POST, ESD, DIMM, SATA, VRM, PWM)…"
            value="${this.esc(this.glossaryQuery)}"
          />
          <span class="glossary-count">${filtered.length}/${this.glossaryEntries.length}</span>
        </div>
        <div class="glossary-modal-body">${sectionsMarkup}</div>
      </div>
    `;

    this.glossaryModalEl.onclick = (ev) => {
      if (ev.target === this.glossaryModalEl) {
        this.glossaryOpen = false;
        this.renderGlossaryModal();
      }
    };
    this.glossaryModalEl.querySelector('[data-glossary-close]')?.addEventListener('click', () => {
      this.glossaryOpen = false;
      this.renderGlossaryModal();
    });
    const input = this.glossaryModalEl.querySelector<HTMLInputElement>('[data-glossary-search]');
    if (input) {
      input.addEventListener('input', () => {
        this.glossaryQuery = input.value;
        this.renderGlossaryModal();
        const nextInput = this.glossaryModalEl.querySelector<HTMLInputElement>('[data-glossary-search]');
        if (nextInput) {
          nextInput.focus();
          nextInput.setSelectionRange(nextInput.value.length, nextInput.value.length);
        }
      });
    }
  }

  private renderStepDrawer(): void {
    const demo = this.lastSnapshot?.demo;
    if (!this.stepDrawerOpen || !demo) {
      this.stepDrawerEl.hidden = true;
      this.stepDrawerEl.innerHTML = '';
      return;
    }

    const totalPhotos = demo.assignmentSummary.photos.length;
    const totalTasks = demo.assignmentSummary.tasks.length;
    const donePhotos = demo.checkedPhotoIds.length;
    const doneTasks = demo.checkedTaskIds.length;

    const phasesMarkup = demo.phases
      .map((ph, pIdx) => {
        const isCurPhase = pIdx === demo.phaseIndex;
        const pills = ph.steps
          .map((st) => {
            const hasAssign = st.hasPhotos || st.hasTasks;
            const allAssignDone =
              hasAssign && (!st.hasPhotos || st.photosDone) && (!st.hasTasks || st.tasksDone);
            const badges: string[] = [];
            const tipParts: string[] = [`Stap ${st.number}: ${st.title}`];
            if (st.hasBlockingGate && !st.gateCleared) {
              badges.push(`<span class="step-pill-badge lock" aria-hidden="true">🔒</span>`);
              tipParts.push('Verplicht vóór verdergaan');
            }
            if (st.hasPhotos) {
              badges.push(
                `<span class="step-pill-badge ${st.photosDone ? 'done' : ''}" aria-hidden="true">📷</span>`
              );
              tipParts.push(`${st.photoCount} labofoto${st.photosDone ? ' (afgevinkt)' : ''}`);
            }
            if (st.hasTasks) {
              badges.push(
                `<span class="step-pill-badge ${st.tasksDone ? 'done' : ''}" aria-hidden="true">📝</span>`
              );
              tipParts.push(`${st.taskCount} verslagpunt${st.taskCount === 1 ? '' : 'en'}${st.tasksDone ? ' (afgevinkt)' : ''}`);
            }
            return `
              <button type="button" class="demo-step-pill ${st.index === demo.stepIndex ? 'active' : ''} ${st.index < demo.stepIndex ? 'done' : ''} ${hasAssign ? 'has-assignment' : ''} ${allAssignDone ? 'assignment-done' : ''} ${st.hasBlockingGate && !st.gateCleared ? 'has-gate' : ''}" data-drawer-step="${st.index}" title="${this.esc(tipParts.join(' • '))}">
                <span class="step-pill-num">${this.esc(st.number)}</span>${badges.length > 0 ? `<span class="step-pill-badges">${badges.join('')}</span>` : ''}
              </button>
            `;
          })
          .join('');
        return `
          <div class="drawer-phase-block ${isCurPhase ? 'current' : ''}">
            <div class="drawer-phase-head">
              <span class="drawer-phase-name">${this.esc(ph.title)}</span>
              <span class="drawer-phase-count">${ph.steps.length} stappen</span>
            </div>
            <div class="demo-step-pills">${pills}</div>
          </div>
        `;
      })
      .join('');

    this.stepDrawerEl.hidden = false;
    this.stepDrawerEl.innerHTML = `
      <div class="step-drawer" role="dialog" aria-modal="true" aria-label="Alle fasen en stappen">
        <div class="step-drawer-head">
          <div class="step-drawer-titles">
            <strong>Alle fasen &amp; stappen (${demo.totalSteps})</strong>
            <span class="step-drawer-legend">
              🔒 verplicht • 📷 foto's (${donePhotos}/${totalPhotos}) • 📝 verslag (${doneTasks}/${totalTasks})
            </span>
          </div>
          <button type="button" class="btn-ghost btn-sm" data-drawer-close aria-label="Sluiten">✕</button>
        </div>
        <div class="step-drawer-body">${phasesMarkup}</div>
      </div>
    `;

    this.stepDrawerEl.onclick = (ev) => {
      if (ev.target === this.stepDrawerEl) {
        this.stepDrawerOpen = false;
        this.renderStepDrawer();
        if (this.lastSnapshot) this.renderTopbar(this.lastSnapshot);
      }
    };
    this.stepDrawerEl.querySelector('[data-drawer-close]')?.addEventListener('click', () => {
      this.stepDrawerOpen = false;
      this.renderStepDrawer();
      if (this.lastSnapshot) this.renderTopbar(this.lastSnapshot);
    });
    this.stepDrawerEl.querySelectorAll<HTMLButtonElement>('[data-drawer-step]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.drawerStep);
        this.stepDrawerOpen = false;
        this.renderStepDrawer();
        this.engine.demoGoToStep(idx);
      });
    });
  }

  private renderTopbar(snap: EngineSnapshot): void {
    const isFs = Boolean(document.fullscreenElement);
    const fsBtnTitle = isFs
      ? 'Verlaat volledig scherm'
      : 'Open op volledig scherm (of in nieuw venster als Brightspace volledig scherm blokkeert)';

    const demo = snap.mode === 'demo' ? snap.demo : null;
    const step = demo?.currentStep ?? null;

    if (demo && step) {
      const activePhase = demo.phases[demo.phaseIndex];
      const progressPct = Math.round(((demo.stepIndex + 1) / Math.max(1, demo.totalSteps)) * 100);
      const isFirst = demo.stepIndex <= 0;
      const isLast = demo.stepIndex >= demo.totalSteps - 1;

      const phaseStripMarkup = demo.phases
        .map(
          (ph, idx) => `
          <button type="button" class="topbar-phase-btn ${idx === demo.phaseIndex ? 'active' : ''}" data-demo-phase="${idx}" title="${this.esc(ph.title)}">
            ${this.esc(ph.shortTitle)}
          </button>
        `
        )
        .join('');

      this.headerSlot.innerHTML = `
        <div class="topbar-row">
          <div class="topbar-left">
            <button type="button" class="step-picker-btn ${this.stepDrawerOpen ? 'open' : ''}" data-action="toggle-step-drawer" aria-expanded="${this.stepDrawerOpen ? 'true' : 'false'}" title="Open overzicht van alle 5 fasen en ${demo.totalSteps} stappen">
              <span class="step-picker-dot" aria-hidden="true"></span>
              <span class="step-picker-phase">${this.esc(activePhase?.shortTitle || '')}</span>
              <span class="step-picker-sep" aria-hidden="true">•</span>
              <span class="step-picker-num">${this.esc(step.number)}</span>
              <span class="step-picker-caret" aria-hidden="true">${this.stepDrawerOpen ? '▴' : '▾'}</span>
            </button>
            <span class="topbar-counter" aria-label="Stap ${demo.stepIndex + 1} van ${demo.totalSteps}">${demo.stepIndex + 1}/${demo.totalSteps}</span>
            <nav class="topbar-phase-strip" aria-label="Fasen">${phaseStripMarkup}</nav>
          </div>

          <div class="topbar-right">
            <span class="demo-safety-pill ${step.safetySafe ? 'safe' : 'live'}" title="${step.safetySafe ? 'Computer is spanningsloos (230 VAC los / schakelaar op 0)' : 'Let op: 230 VAC netspanning is aangesloten'}">
              ${step.safetySafe ? 'Spanningsloos' : '230 VAC actief'}
            </span>
            ${
              this.glossaryEntries.length > 0
                ? `<button type="button" class="topbar-icon-btn" data-action="toggle-glossary" title="Open begrippenlijst met ${this.glossaryEntries.length} technische afkortingen">
                    <span class="topbar-btn-label">Begrippen</span>
                  </button>`
                : ''
            }
            <span class="topbar-divider" aria-hidden="true"></span>
            <button type="button" class="btn-nav-prev" data-demo-prev ${isFirst ? 'disabled' : ''} title="Vorige stap (←)">
              ← <span class="nav-lbl">Vorige</span>
            </button>
            <button type="button" class="btn-nav-next ${demo.nextBlocked ? 'btn-locked' : ''}" data-demo-next ${isLast ? 'disabled' : ''} ${demo.nextBlocked ? 'aria-disabled="true" title="Vink eerst de verplichte actie op deze stap af om verder te gaan"' : 'title="Volgende stap (→)"'}>
              ${demo.nextBlocked ? '🔒 Volgende →' : 'Volgende →'}
            </button>
            <button type="button" class="topbar-fs-btn" data-action="toggle-fullscreen" title="${this.esc(fsBtnTitle)}" aria-label="${this.esc(fsBtnTitle)}">
              ${isFs ? '⤡' : '⤢'}
            </button>
          </div>
        </div>
        <div class="topbar-progress-track" aria-hidden="true">
          <div class="topbar-progress-fill" style="width: ${progressPct}%"></div>
        </div>
      `;

      this.headerSlot.querySelector('[data-action="toggle-step-drawer"]')?.addEventListener('click', () => {
        this.stepDrawerOpen = !this.stepDrawerOpen;
        this.renderStepDrawer();
        this.renderTopbar(snap);
      });
      this.headerSlot.querySelectorAll<HTMLButtonElement>('[data-demo-phase]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.stepDrawerOpen = false;
          this.renderStepDrawer();
          this.engine.demoGoToPhase(Number(btn.dataset.demoPhase));
        });
      });
      this.headerSlot.querySelector('[data-demo-prev]')?.addEventListener('click', () => {
        this.engine.demoPrevStep();
      });
      this.headerSlot.querySelector('[data-demo-next]')?.addEventListener('click', () => {
        this.handleDemoNext();
      });
    } else {
      this.headerSlot.innerHTML = `
        <div class="topbar-row">
          <div class="topbar-left">
            <span class="brand-badge">Orion3D</span>
            <strong class="topbar-fallback-title">${this.esc(snap.assemblyTitle)}</strong>
          </div>
          <div class="topbar-right">
            ${
              this.glossaryEntries.length > 0
                ? `<button type="button" class="topbar-icon-btn" data-action="toggle-glossary" title="Open begrippenlijst">Begrippen</button>`
                : ''
            }
            <button type="button" class="topbar-fs-btn" data-action="toggle-fullscreen" title="${this.esc(fsBtnTitle)}" aria-label="${this.esc(fsBtnTitle)}">
              ${isFs ? '⤡' : '⤢'}
            </button>
          </div>
        </div>
      `;
    }

    this.headerSlot.querySelector('[data-action="toggle-glossary"]')?.addEventListener('click', () => {
      this.glossaryOpen = !this.glossaryOpen;
      this.renderGlossaryModal();
      const input = this.glossaryModalEl.querySelector<HTMLInputElement>('[data-glossary-search]');
      if (this.glossaryOpen && input) input.focus();
    });
    this.headerSlot.querySelector('[data-action="toggle-fullscreen"]')?.addEventListener('click', () => {
      void this.toggleFullscreen();
    });
  }

  private initViewportControls(): void {
    this.viewportControlsEl.innerHTML = `
      <div class="vp-controls-left">
        <div class="vp-zoom-group" role="group" aria-label="Zoombediening">
          <button
            type="button"
            class="vp-zoom-btn"
            data-vp-zoom="out"
            aria-label="Uitzoomen"
            title="Uitzoomen (−) • Ingedrukt houden om continu te zoomen"
          >
            <svg viewBox="0 0 16 16" class="vp-zoom-ico" aria-hidden="true">
              <path d="M3.5 8h9" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" />
            </svg>
          </button>
          <span class="vp-zoom-sep" aria-hidden="true"></span>
          <button
            type="button"
            class="vp-zoom-btn"
            data-vp-zoom="in"
            aria-label="Inzoomen"
            title="Inzoomen (+) • Ingedrukt houden om continu te zoomen"
          >
            <svg viewBox="0 0 16 16" class="vp-zoom-ico" aria-hidden="true">
              <path d="M8 3.5v9M3.5 8h9" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" />
            </svg>
          </button>
        </div>
        <button type="button" class="vp-pill" data-vp-reset title="Zet de 3D-camera terug naar het standaard standpunt">
          ⌖ Reset zicht
        </button>
        <span class="vp-anim-slot" data-slot="vp-anim"></span>
      </div>
      <div class="vp-hint" aria-hidden="true">Slepen = draaien • Scroll / +− = zoom</div>
    `;

    this.vpAnimSlotEl = this.viewportControlsEl.querySelector<HTMLSpanElement>('[data-slot="vp-anim"]')!;
    this.viewportControlsEl.querySelector('[data-vp-reset]')?.addEventListener('click', () => {
      this.engine.resetCamera(true);
    });

    const bindZoomButton = (btn: HTMLButtonElement, direction: 'in' | 'out') => {
      const dirNum: 1 | -1 = direction === 'in' ? 1 : -1;
      let activePointerId: number | null = null;
      let holdTimer: number | null = null;
      let isHolding = false;

      const clearHoldState = () => {
        if (holdTimer !== null) {
          window.clearTimeout(holdTimer);
          holdTimer = null;
        }
        if (isHolding) {
          isHolding = false;
          btn.classList.remove('is-holding');
          this.engine.setContinuousZoom(0);
        }
        activePointerId = null;
      };

      btn.addEventListener('pointerdown', (ev) => {
        if (ev.button !== 0) return;
        clearHoldState();
        activePointerId = ev.pointerId;
        try {
          btn.setPointerCapture(ev.pointerId);
        } catch {
          // Negeer als pointer capture niet ondersteund is
        }
        holdTimer = window.setTimeout(() => {
          holdTimer = null;
          isHolding = true;
          btn.classList.add('is-holding');
          this.engine.setContinuousZoom(dirNum);
        }, 170);
      });

      btn.addEventListener('pointerup', (ev) => {
        if (activePointerId !== ev.pointerId) return;
        const wasHolding = isHolding;
        clearHoldState();
        if (!wasHolding) {
          const rect = btn.getBoundingClientRect();
          const inside =
            ev.clientX >= rect.left &&
            ev.clientX <= rect.right &&
            ev.clientY >= rect.top &&
            ev.clientY <= rect.bottom;
          if (inside) {
            this.engine.zoomStep(direction);
          }
        }
      });

      btn.addEventListener('pointercancel', clearHoldState);
      btn.addEventListener('lostpointercapture', clearHoldState);
      window.addEventListener('blur', clearHoldState);

      btn.addEventListener('click', (ev) => {
        // Muis- en touch-klik worden via pointerup afgehandeld; vang hier toetsenbord (Enter/Spatie) op
        if (ev.detail === 0) {
          this.engine.zoomStep(direction);
        }
      });
    };

    const zoomOutBtn = this.viewportControlsEl.querySelector<HTMLButtonElement>('[data-vp-zoom="out"]');
    const zoomInBtn = this.viewportControlsEl.querySelector<HTMLButtonElement>('[data-vp-zoom="in"]');
    if (zoomOutBtn) bindZoomButton(zoomOutBtn, 'out');
    if (zoomInBtn) bindZoomButton(zoomInBtn, 'in');
  }

  private renderViewportControls(snap: EngineSnapshot): void {
    const demo = snap.mode === 'demo' ? snap.demo : null;
    let animBtn = '';
    if (demo) {
      if (demo.playbackPhase === 'countdown') {
        animBtn = `
          <button type="button" class="vp-pill vp-pill-primary" data-vp-start-now title="Start de 3D-animatie meteen zonder te wachten">
            ▶ Start nu (${demo.countdownSec}s)
          </button>
        `;
      } else if (demo.hasActions) {
        animBtn = `
          <button type="button" class="vp-pill" data-vp-replay ${demo.playbackPhase === 'playing' ? 'disabled' : ''} title="Speel de 3D-animatie van deze stap opnieuw af">
            ${demo.playbackPhase === 'playing' ? 'Animatie bezig…' : '↻ Animatie'}
          </button>
        `;
      }
    }

    if (animBtn === this.lastVpAnimMarkup) return;
    this.lastVpAnimMarkup = animBtn;
    this.vpAnimSlotEl.innerHTML = animBtn;

    this.vpAnimSlotEl.querySelector('[data-vp-start-now]')?.addEventListener('click', () => {
      this.engine.demoStartAnimationNow();
    });
    this.vpAnimSlotEl.querySelector('[data-vp-replay]')?.addEventListener('click', () => {
      this.engine.demoReplayStep();
    });
  }

  private renderUI(snap: EngineSnapshot): void {
    this.lastSnapshot = snap;
    this.ensureGlossaryCompiled(snap.glossary || []);
    this.glossaryTooltipEl.hidden = true;

    // 1. Slanke kopbalk (40px + 3px voortgangsstreep)
    this.renderTopbar(snap);

    // 2. Zwevende 3D-knoppen op het viewport
    this.renderViewportControls(snap);

    // 3. Zwevende werkbalk (enkel bij dringende waarschuwing of vastgehouden onderdeel in oefenmodus)
    if (snap.mode === 'practice' && snap.selectedPartId) {
      const held = snap.instances.find((i) => i.id === snap.selectedPartId);
      const showRotate = held?.partDef.category === 'ram';
      this.floatingBarEl.innerHTML = `
        <div class="held-banner">
          <span>Vastgehouden: <strong>${this.esc(held?.label || '')}</strong>${showRotate ? ` (${snap.heldRotationDeg}°)` : ''}</span>
          ${showRotate ? `<button type="button" class="btn-primary btn-sm" data-action="rotate-held">Draai 180° (R)</button>` : ''}
          <button type="button" class="btn-ghost btn-sm" data-action="cancel-held">
            Leg terug
          </button>
        </div>
      `;
      this.floatingBarEl.querySelector('[data-action="rotate-held"]')?.addEventListener('click', () => {
        this.engine.rotateHeldPart();
      });
      this.floatingBarEl.querySelector('[data-action="cancel-held"]')?.addEventListener('click', () => {
        if (snap.selectedPartId) this.engine.selectPartFromTray(snap.selectedPartId);
      });
    } else if (snap.mode === 'practice' && snap.selectedCableId) {
      const c = snap.cables.find((x) => x.id === snap.selectedCableId);
      const needsSplitJoin = Boolean(c?.hasSplitConnector && !c?.splitJoined);
      const bannerPrompt = needsSplitJoin
        ? `<strong>${this.esc(c?.label || '')}</strong> — klik eerst de 20-pin & 4-pin in elkaar (pijltjes ▶◀)`
        : `Kabel geselecteerd: <strong>${this.esc(c?.label || '')}</strong> — klik op een blauwe poort in 3D`;
      const splitBtn = c?.hasSplitConnector
        ? `<button type="button" class="${needsSplitJoin ? 'btn-primary' : 'btn-ghost'} btn-sm" data-action="toggle-split-cable">
            ${needsSplitJoin ? '▶◀ Klik 20+4 samen' : 'Splits 20+4 los'}
          </button>`
        : '';
      this.floatingBarEl.innerHTML = `
        <div class="held-banner">
          <span>${bannerPrompt}</span>
          ${splitBtn}
          <button type="button" class="btn-ghost btn-sm" data-action="cancel-cable">
            Annuleren
          </button>
        </div>
      `;
      this.floatingBarEl.querySelector('[data-action="toggle-split-cable"]')?.addEventListener('click', () => {
        if (snap.selectedCableId) this.engine.toggleCableSplitJoin(snap.selectedCableId);
      });
      this.floatingBarEl.querySelector('[data-action="cancel-cable"]')?.addEventListener('click', () => {
        if (snap.selectedCableId) this.engine.selectCable(snap.selectedCableId);
      });
    } else if (snap.mode === 'demo' && snap.demo?.currentStep?.banner?.kind === 'demo-warning') {
      this.floatingBarEl.innerHTML = `
        <div class="floating-stack">
          <div class="demo-viewport-warning">
            <span class="demo-warning-pill">DEMO-STAP</span>
            <strong>Niet zelf uitvoeren in het fysieke labo</strong>
          </div>
        </div>
      `;
    } else {
      this.floatingBarEl.innerHTML = '';
    }

    // 4. Feedback-toast (alleen in Oefen-modus)
    if (snap.mode === 'practice' && snap.lastFeedback) {
      this.feedbackEl.innerHTML = `
        <div class="toast toast-${snap.lastFeedback.level}">
          <strong>${this.esc(snap.lastFeedback.title)}</strong>
          <p>${this.richText(snap.lastFeedback.body)}</p>
        </div>
      `;
    } else {
      this.feedbackEl.innerHTML = '';
    }

    // 5. Lees-/actiepaneel
    if (snap.mode === 'inspect') {
      this.renderInspectSidebar(snap);
    } else if (snap.mode === 'demo') {
      this.renderDemoSidebar(snap);
    } else {
      this.renderPracticeSidebar(snap);
    }

    // 6. Stappenlade bijwerken als ze openstaat
    if (this.stepDrawerOpen) {
      this.renderStepDrawer();
    }
  }

  private renderInspectSidebar(snap: EngineSnapshot): void {
    const isolateButtons = [
      `<button type="button" class="chip ${snap.isolatedInstanceId === null ? 'active' : ''}" data-isolate="">Volledige opstelling</button>`,
      ...snap.instances.map(
        (inst) =>
          `<button type="button" class="chip ${snap.isolatedInstanceId === inst.id ? 'active' : ''}" data-isolate="${this.esc(inst.id)}">${this.esc(inst.partDef.shortName || inst.label)}</button>`
      )
    ].join('');

    const panelInstances = snap.instances.filter(
      (i) => i.partDef.category === 'case' && i.role === 'removable'
    );
    const casePanelsMarkup =
      snap.inspectLayout === 'case' && snap.isolatedInstanceId === null && panelInstances.length > 0
        ? `
      <div class="chip-row" style="margin-top: 8px;">
        ${panelInstances
          .map((p) => {
            const isClosed = p.state === 'installed';
            return `<button type="button" class="chip ${isClosed ? '' : 'active'}" data-toggle-panel="${this.esc(p.id)}">
              ${this.esc(p.partDef.shortName || p.label)}: ${isClosed ? 'Dicht' : 'Open'}
            </button>`;
          })
          .join('')}
      </div>
    `
        : '';

    const activeEntry = snap.inspectPoints.find(
      (entry) => `${entry.instanceId}:${entry.point.id}` === snap.activeInspectKey
    );
    const activeDetail =
      activeEntry && snap.activeDetailId
        ? activeEntry.point.details?.find((d) => d.id === snap.activeDetailId) || null
        : null;

    let infoCardMarkup = '';
    if (activeDetail && activeEntry) {
      infoCardMarkup = `
        <section class="panel-section info-card info-card-active">
          <div class="info-card-eyebrow">
            <span>${this.esc(activeEntry.point.title)}</span>
            <button type="button" class="btn-link" data-action="focus-parent-inspect">Zone-overzicht</button>
          </div>
          <div class="info-card-title-row">
            <h3>${this.esc(activeDetail.label)}</h3>
            ${activeDetail.badge ? `<span class="detail-badge">${this.esc(activeDetail.badge)}</span>` : ''}
          </div>
          <p class="info-card-body">${this.richText(activeDetail.description)}</p>
        </section>
      `;
    } else if (activeEntry) {
      infoCardMarkup = `
        <section class="panel-section info-card">
          <div class="info-card-eyebrow">
            <span>${this.esc(activeEntry.instanceLabel)}</span>
            <button type="button" class="btn-link" data-action="reset-overview">Terug naar overzicht</button>
          </div>
          <div class="info-card-title-row">
            <h3>${this.esc(activeEntry.point.title)}</h3>
          </div>
          <p class="info-card-body">${this.richText(activeEntry.point.hint)}</p>
        </section>
      `;
    } else {
      infoCardMarkup = `
        <section class="panel-section info-card info-card-empty">
          <h3>Klik op een component in 3D</h3>
          <p class="info-card-body">Beweeg met de muis over poorten, slots, chips of pinheaders op het 3D-model: klikbare onderdelen lichten subtiel op. Klik erop voor een close-up en technische uitleg uit de datasheet.</p>
        </section>
      `;
    }

    const detailSectionMarkup =
      activeEntry && activeEntry.point.details && activeEntry.point.details.length > 0
        ? `
      <section class="panel-section detail-panel">
        <div class="section-head">
          <h2>In deze zone (${activeEntry.point.details.length})</h2>
        </div>
        <div class="detail-list">
          ${activeEntry.point.details
            .map((det) => {
              const isActive = snap.activeDetailId === det.id;
              return `
                <button type="button" class="detail-item ${isActive ? 'active' : ''}" data-detail-id="${this.esc(det.id)}">
                  <div class="detail-item-head">
                    <span class="detail-label">${this.esc(det.label)}</span>
                    ${det.badge ? `<span class="detail-badge">${this.esc(det.badge)}</span>` : ''}
                  </div>
                </button>
              `;
            })
            .join('')}
        </div>
      </section>
    `
        : '';

    const visibleInspectPoints = snap.isolatedInstanceId
      ? snap.inspectPoints.filter((entry) => entry.instanceId === snap.isolatedInstanceId)
      : snap.inspectPoints;

    const hotspotItems = visibleInspectPoints
      .map((entry) => {
        const key = `${entry.instanceId}:${entry.point.id}`;
        const active = snap.activeInspectKey === key;
        const detCount = entry.point.details ? entry.point.details.length : 0;
        const countTag = detCount > 0 ? ` • ${detCount} ${detCount === 1 ? 'onderdeel' : 'onderdelen'}` : '';
        return `
          <button type="button" class="list-item ${active ? 'active' : ''}" data-inspect-inst="${this.esc(entry.instanceId)}" data-inspect-id="${this.esc(entry.point.id)}">
            <span class="list-item-title">${this.esc(entry.point.title)}</span>
            <span class="list-item-sub">${this.esc(entry.instanceLabel + countTag)}</span>
          </button>
        `;
      })
      .join('');

    this.sidebarContent.innerHTML = `
      <div class="sidebar-stack">
        ${infoCardMarkup}
        ${detailSectionMarkup}
        <section class="panel-section">
          <div class="section-head"><h2>Weergave</h2></div>
          <div class="scenario-switch">
            <button type="button" class="scenario-btn ${snap.inspectLayout === 'workbench' && !snap.isolatedInstanceId ? 'active' : ''}" data-inspect-layout="workbench">
              <span>Werkbank</span>
              <small>Losse onderdelen open naast elkaar</small>
            </button>
            <button type="button" class="scenario-btn ${snap.inspectLayout === 'case' && !snap.isolatedInstanceId ? 'active' : ''}" data-inspect-layout="case">
              <span>Gemonteerd in kast</span>
              <small>Volledige Sharkoon S1000</small>
            </button>
          </div>
          ${casePanelsMarkup}
        </section>
        <section class="panel-section">
          <div class="section-head"><h2>Onderdeel bekijken</h2></div>
          <div class="chip-row">${isolateButtons}</div>
        </section>
        <section class="panel-section">
          <div class="section-head"><h2>${snap.isolatedInstanceId ? 'Zones op dit onderdeel' : 'Zones op dit model'}</h2></div>
          <div class="list-stack">${hotspotItems}</div>
        </section>
      </div>
    `;

    this.sidebarContent.querySelector('[data-action="focus-parent-inspect"]')?.addEventListener('click', () => {
      if (activeEntry) this.engine.focusInspectPoint(activeEntry.instanceId, activeEntry.point);
    });
    this.sidebarContent.querySelector('[data-action="reset-overview"]')?.addEventListener('click', () => {
      this.engine.resetCamera(true);
    });
    this.sidebarContent.querySelectorAll<HTMLButtonElement>('[data-detail-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!activeEntry) return;
        const det = activeEntry.point.details?.find((d) => d.id === btn.dataset.detailId);
        if (det) this.engine.focusInspectDetail(activeEntry.instanceId, activeEntry.point, det);
      });
    });
    this.sidebarContent.querySelectorAll<HTMLButtonElement>('[data-inspect-layout]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = btn.dataset.inspectLayout as 'workbench' | 'case';
        this.engine.setInspectLayout(val);
      });
    });
    this.sidebarContent.querySelectorAll<HTMLButtonElement>('[data-toggle-panel]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.togglePanel) this.engine.toggleInspectSidePanel(btn.dataset.togglePanel);
      });
    });
    this.sidebarContent.querySelectorAll<HTMLButtonElement>('[data-isolate]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = btn.dataset.isolate || '';
        this.engine.setIsolatedInstance(val ? val : null);
      });
    });
    this.sidebarContent.querySelectorAll<HTMLButtonElement>('[data-inspect-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const instId = btn.dataset.inspectInst!;
        const id = btn.dataset.inspectId!;
        const found = snap.inspectPoints.find((p) => p.instanceId === instId && p.point.id === id);
        if (found) this.engine.focusInspectPoint(found.instanceId, found.point);
      });
    });
  }

  private renderDemoSidebar(snap: EngineSnapshot): void {
    const demo = snap.demo;
    if (!demo || !demo.currentStep) {
      this.sidebarContent.innerHTML = `
        <div class="sidebar-stack">
          <section class="panel-section">
            <h3>Geen walkthrough beschikbaar</h3>
            <p class="muted">Deze opstelling bevat nog geen gekoppeld walkthrough.json draaiboek.</p>
          </section>
        </div>
      `;
      return;
    }

    const step = demo.currentStep;
    const activePhase = demo.phases[demo.phaseIndex];
    const stepChanged = this.lastRenderedStepIndex !== demo.stepIndex;
    this.lastRenderedStepIndex = demo.stepIndex;

    // Compacte ingeklapte balk wanneer 3D-focus aan staat op Brightspace-formaat
    const collapsedBarMarkup = `
      <div class="demo-collapsed-bar">
        <div class="demo-collapsed-info">
          <span class="demo-collapsed-step">Stap ${this.esc(step.number)}</span>
          <span class="demo-collapsed-title">${this.esc(step.title)}</span>
          ${demo.nextBlocked ? `<span class="demo-collapsed-lock">🔒 Actie vereist</span>` : ''}
        </div>
        <button type="button" class="btn-link" data-action="expand-uitleg">Open uitleg ▴</button>
      </div>
    `;

    // OrionCSS .info-box banner
    let bannerMarkup = '';
    if (step.banner) {
      const kind = step.banner.kind;
      const isWarn = kind === 'safety' || kind === 'demo-warning';
      const icon = isWarn ? ICONS.warning : kind === 'lector-check' || kind === 'success' ? ICONS.check : ICONS.info;
      bannerMarkup = `
        <div class="orion-info-box orion-info-${this.esc(kind)}">
          <div class="orion-info-title">
            ${icon}
            <span>${this.esc(step.banner.title)}</span>
          </div>
          <p>${this.richText(step.banner.text)}</p>
        </div>
      `;
    }

    const navBlockedBanner = demo.nextBlocked && demo.blockedNotice
      ? `<div class="demo-gate-notice alert" role="status">
          <strong>🔒 Verplicht vóór je verdergaat:</strong>
          <span>${this.esc(demo.blockedNotice)}</span>
        </div>`
      : '';

    const instructionsMarkup =
      step.instructions.length > 0
        ? `<ol class="demo-instructions">${step.instructions.map((item) => `<li><span class="demo-instruction-text">${this.richText(item)}</span></li>`).join('')}</ol>`
        : '';

    const bulletsMarkup =
      step.bullets.length > 0
        ? `<ul class="demo-bullets">${step.bullets.map((b) => `<li>${this.richText(b)}</li>`).join('')}</ul>`
        : '';

    const tipMarkup = step.tip
      ? `<div class="demo-tip">${ICONS.tip}<div><strong>Labo-tip:</strong> ${this.richText(step.tip)}</div></div>`
      : '';

    // Rechterkolom: Opdracht Inventaris + eventuele stap-widgets
    const assignmentMarkup = step.assignment ? this.renderDemoAssignmentCard(step.assignment, snap) : '';
    const widgetsMarkup = step.widgets.map((w) => this.renderDemoWidget(w, snap)).join('');
    const hasActionsPanel = Boolean(assignmentMarkup || widgetsMarkup);

    this.sidebarContent.innerHTML = `
      ${collapsedBarMarkup}
      <div class="demo-reading-layout ${hasActionsPanel ? 'has-actions' : 'single-col'}">
        <div class="demo-col-explain">
          <div class="demo-step-head">
            <div class="demo-step-eyebrow">${this.esc(activePhase?.shortTitle || '')} • Stap ${this.esc(step.number)}</div>
            <h2 class="demo-step-title">${this.esc(step.title)}</h2>
          </div>
          ${navBlockedBanner}
          ${bannerMarkup}
          ${step.body.map((p) => `<p class="demo-body-p">${this.richText(p)}</p>`).join('')}
          ${instructionsMarkup}
          ${bulletsMarkup}
          ${tipMarkup}
        </div>
        ${
          hasActionsPanel
            ? `<div class="demo-col-actions">
                ${assignmentMarkup}
                ${widgetsMarkup}
              </div>`
            : ''
        }
      </div>
    `;

    if (stepChanged) {
      this.sidebarContent.scrollTop = 0;
    }

    this.sidebarContent.querySelector('[data-action="expand-uitleg"]')?.addEventListener('click', () => {
      this.setFocus3D(false);
    });
    this.sidebarContent.querySelectorAll<HTMLButtonElement>('[data-demo-step]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.engine.demoGoToStep(Number(btn.dataset.demoStep));
      });
    });
    this.sidebarContent.querySelectorAll<HTMLButtonElement>('[data-demo-focus-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const f = step.inspectFocus[Number(btn.dataset.demoFocusIdx)];
        if (f) this.engine.demoFocusInspect(f.slot, f.inspectPointId, f.detailId, f.camera);
      });
    });
    this.sidebarContent.querySelectorAll<HTMLButtonElement>('[data-demo-cpu-pose]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pose = btn.dataset.demoCpuPose as
          | 'assembled'
          | 'cooler-lifted'
          | 'cpu-lifted'
          | 'paste-apply'
          | 'paste-closeup';
        this.engine.demoSetCpuPose(pose);
      });
    });
    this.sidebarContent.querySelectorAll<HTMLButtonElement>('[data-demo-inv-slot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.demoInvSlot) this.engine.demoToggleInventorySlot(btn.dataset.demoInvSlot);
      });
    });
    this.sidebarContent.querySelectorAll<HTMLButtonElement>('[data-demo-selfcheck-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.engine.demoToggleSelfCheckItem(Number(btn.dataset.demoSelfcheckIdx));
      });
    });
    this.sidebarContent.querySelectorAll<HTMLButtonElement>('[data-demo-photo-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.demoPhotoId) this.engine.demoToggleAssignmentPhoto(btn.dataset.demoPhotoId);
      });
    });
    this.sidebarContent.querySelectorAll<HTMLButtonElement>('[data-demo-task-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.demoTaskId) this.engine.demoToggleAssignmentTask(btn.dataset.demoTaskId);
      });
    });
    this.sidebarContent.querySelector('[data-demo-assignment-reset]')?.addEventListener('click', () => {
      this.engine.demoResetAssignmentProgress();
    });
    this.sidebarContent.querySelectorAll<HTMLButtonElement>('[data-demo-fault]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.demoFault) this.engine.demoSelectFault(btn.dataset.demoFault);
      });
    });
    this.sidebarContent.querySelectorAll<HTMLButtonElement>('[data-demo-inspect-slot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const slot = btn.dataset.demoInspectSlot;
        const pointId = btn.dataset.demoInspectPoint || undefined;
        const detailId = btn.dataset.demoInspectDetail || undefined;
        if (slot) this.engine.demoFocusInspect(slot, pointId, detailId);
      });
    });
    this.sidebarContent.querySelectorAll<HTMLButtonElement>('[data-demo-cable-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cid = btn.dataset.demoCableId;
        const end = btn.dataset.demoCableEnd as 'from' | 'to' | undefined;
        if (cid) this.engine.demoSelectCable(cid, end);
      });
    });
    this.sidebarContent.querySelectorAll<HTMLButtonElement>('[data-demo-reset-overview]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.engine.demoResetStepOverview();
      });
    });
  }

  private renderDemoAssignmentCard(
    assignment: NonNullable<NonNullable<EngineSnapshot['demo']>['currentStep']>['assignment'],
    snap: EngineSnapshot
  ): string {
    const demo = snap.demo;
    if (!demo || !assignment) return '';
    const photos = assignment.photos || [];
    const tasks = assignment.tasks || [];
    if (photos.length === 0 && tasks.length === 0) return '';

    const checkedPhotos = new Set(demo.checkedPhotoIds);
    const checkedTasks = new Set(demo.checkedTaskIds);
    const donePhotos = photos.filter((p) => checkedPhotos.has(p.id)).length;
    const doneTasks = tasks.filter((t) => checkedTasks.has(t.id)).length;
    const hasBlockingPhoto = photos.some((p) => p.blocksProgress);
    const photoHeading = hasBlockingPhoto
      ? photos.length === 1
        ? 'Verplichte labofoto (nu in het labo)'
        : "Verplichte labofoto's (nu in het labo)"
      : photos.length === 1
        ? 'Labofoto'
        : "Labofoto's";

    const photosBlock =
      photos.length > 0
        ? `
        <div class="assignment-photos-block">
          <div class="assignment-tasks-head">
            <span class="orion-info-title evaluation">${ICONS.camera}<span>${this.esc(photoHeading)}</span></span>
            <span class="assignment-count">${donePhotos}/${photos.length}</span>
          </div>
          <div class="assignment-photo-stack">
            ${photos
              .map((ph) => {
                const isDone = checkedPhotos.has(ph.id);
                const isBlocking = Boolean(ph.blocksProgress && !isDone);
                const reqBadge = ph.blocksProgress
                  ? `<span class="assignment-required-badge ${isDone ? 'done' : ''}">${isDone ? 'Vrijgegeven' : '🔒 Verplicht'}</span>`
                  : '';
                return `
                <button type="button" class="assignment-item assignment-item-photo ${isDone ? 'done' : ''} ${isBlocking ? 'is-blocking' : ''}" data-demo-photo-id="${this.esc(ph.id)}" aria-pressed="${isDone ? 'true' : 'false'}">
                  <span class="assignment-checkbox" aria-hidden="true">${isDone ? '✓' : ''}</span>
                  <span class="assignment-item-body">
                    <span class="assignment-item-top">
                      <span class="assignment-item-title">${this.esc(ph.title)}</span>
                      ${reqBadge}
                    </span>
                    <span class="assignment-item-desc">${this.richText(ph.criteria)}</span>
                  </span>
                </button>
              `;
              })
              .join('')}
          </div>
        </div>
      `
        : '';

    const tasksBlock =
      tasks.length > 0
        ? `
        <div class="assignment-tasks-block">
          <div class="assignment-tasks-head">
            <span class="orion-info-title evaluation">${ICONS.check}<span>Verslagpunten (met datasheets)</span></span>
            <span class="assignment-count">${doneTasks}/${tasks.length}</span>
          </div>
          <div class="assignment-task-rows">
            ${tasks
              .map((tk) => {
                const isDone = checkedTasks.has(tk.id);
                const isBlocking = Boolean(tk.blocksProgress && !isDone);
                const reqBadge = tk.blocksProgress
                  ? `<span class="assignment-required-badge ${isDone ? 'done' : ''}">${isDone ? 'Vrijgegeven' : '🔒 Verplicht'}</span>`
                  : '';
                return `
                <button type="button" class="assignment-item assignment-item-task ${isDone ? 'done' : ''} ${isBlocking ? 'is-blocking' : ''}" data-demo-task-id="${this.esc(tk.id)}" aria-pressed="${isDone ? 'true' : 'false'}">
                  <span class="assignment-checkbox" aria-hidden="true">${isDone ? '✓' : ''}</span>
                  <span class="assignment-item-body">
                    <span class="assignment-item-top">
                      <span class="assignment-item-title">${this.richText(tk.topic)}</span>
                      ${reqBadge}
                    </span>
                    ${tk.hint ? `<span class="assignment-item-desc">${this.richText(tk.hint)}</span>` : ''}
                    ${tk.datasheet ? `<span class="assignment-datasheet">${this.esc(tk.datasheet)}</span>` : ''}
                  </span>
                </button>
              `;
              })
              .join('')}
          </div>
        </div>
      `
        : '';

    return `
      <section class="demo-assignment-card" aria-label="Opdracht Inventaris voor deze stap">
        ${photosBlock}
        ${tasksBlock}
      </section>
    `;
  }

  private renderDemoWidget(widget: WalkthroughWidget, snap: EngineSnapshot): string {
    const demo = snap.demo;
    if (!demo) return '';

    if (widget.kind === 'storage-formfactors') {
      return `
        <section class="demo-widget">
          <div class="section-head"><h3>${this.esc(widget.title || 'Vormfactoren & snelheid vergeleken')}</h3></div>
          <div class="ff-grid">
            <div class="ff-row">
              <div class="ff-head"><strong>M.2 (bv. 2280)</strong><span>22 × 80 mm • PCIe NVMe / SATA</span></div>
              <div class="ff-bar"><div class="ff-fill ff-m2" style="width: 100%">tot 3500+ MB/s</div></div>
            </div>
            <div class="ff-row ff-highlight">
              <div class="ff-head"><strong>2,5" SSD (in onze labo-PC)</strong><span>70 × 100 × 7 mm • SATA III</span></div>
              <div class="ff-bar"><div class="ff-fill ff-25" style="width: 44%">~500 MB/s (SATA III)</div></div>
            </div>
            <div class="ff-row">
              <div class="ff-head"><strong>3,5" HDD (mechanisch)</strong><span>101 × 147 × 26 mm • SATA III</span></div>
              <div class="ff-bar"><div class="ff-fill ff-35" style="width: 18%">~150 MB/s</div></div>
            </div>
          </div>
        </section>
      `;
    }

    if (widget.kind === 'cpu-demo-controls') {
      const poses: Array<{
        id: 'cooler-lifted' | 'cpu-lifted' | 'paste-apply' | 'paste-closeup' | 'assembled';
        label: string;
      }> = [
        { id: 'cooler-lifted', label: '1. Koeler los' },
        { id: 'cpu-lifted', label: '2. CPU & AM4-driehoekje' },
        { id: 'paste-apply', label: '3. Koelpasta aanbrengen' },
        { id: 'paste-closeup', label: '4. Koelpasta verspreid' },
        { id: 'assembled', label: '5. Terugplaatsen' }
      ];
      return `
        <section class="demo-widget">
          <div class="section-head"><h3>Interactieve sub-stappen (3D-demo)</h3></div>
          <p class="muted" style="margin: 0 0 8px;">Klik op een sub-stap om de 3D-demonstratie daar te bekijken en vrij rond te draaien:</p>
          <div class="chip-row">
            ${poses
              .map(
                (p) =>
                  `<button type="button" class="chip ${demo.cpuDemoPose === p.id ? 'active' : ''}" data-demo-cpu-pose="${p.id}">${this.esc(p.label)}</button>`
              )
              .join('')}
          </div>
          <div class="paste-diagram">
            <div class="paste-col">
              <small>Zonder koelpasta (luchtbellen)</small>
              <svg viewBox="0 0 150 56" width="100%" height="52" aria-label="Zonder koelpasta">
                <rect x="4" y="4" width="142" height="18" rx="3" fill="#64748b"/>
                <text x="75" y="16" text-anchor="middle" font-size="8.5" fill="#fff" font-family="Arial">Aluminium koelblok</text>
                <path d="M4,22 L28,26 L54,22 L80,27 L108,22 L134,26 L146,22 L146,34 L120,30 L94,34 L66,29 L40,34 L16,30 L4,34 Z" fill="#fef3c7"/>
                <text x="75" y="30" text-anchor="middle" font-size="7.5" fill="#92400e" font-weight="700" font-family="Arial">LUCHT = SLECHTE GELEIDER</text>
                <rect x="4" y="34" width="142" height="18" rx="3" fill="#94a3b8"/>
                <text x="75" y="46" text-anchor="middle" font-size="8.5" fill="#0f172a" font-family="Arial">CPU Heatspreader (IHS)</text>
              </svg>
            </div>
            <div class="paste-col">
              <small>Met koelpasta (volledig contact)</small>
              <svg viewBox="0 0 150 56" width="100%" height="52" aria-label="Met koelpasta">
                <rect x="4" y="4" width="142" height="18" rx="3" fill="#64748b"/>
                <text x="75" y="16" text-anchor="middle" font-size="8.5" fill="#fff" font-family="Arial">Aluminium koelblok</text>
                <rect x="4" y="22" width="142" height="12" fill="#475569"/>
                <text x="75" y="30.5" text-anchor="middle" font-size="7.5" fill="#e2e8f0" font-weight="700" font-family="Arial">KOELPASTA = WARMTEGELEIDING</text>
                <rect x="4" y="34" width="142" height="18" rx="3" fill="#94a3b8"/>
                <text x="75" y="46" text-anchor="middle" font-size="8.5" fill="#0f172a" font-family="Arial">CPU Heatspreader (IHS)</text>
              </svg>
            </div>
          </div>
        </section>
      `;
    }

    if (widget.kind === 'inspect-details') {
      const resolvedZones: Array<{
        slot: string;
        instanceId: string;
        instanceLabel: string;
        point: PartInspectPoint;
      }> = [];

      for (const z of widget.zones || []) {
        const inst = snap.instances.find((i) => i.slot === z.slot);
        if (!inst) continue;
        const pts = z.inspectPointId
          ? (inst.partDef.inspectPoints || []).filter((p) => p.id === z.inspectPointId)
          : inst.partDef.inspectPoints || [];
        for (const pt of pts) {
          resolvedZones.push({
            slot: z.slot,
            instanceId: inst.id,
            instanceLabel: inst.partDef.shortName || inst.label,
            point: pt
          });
        }
      }

      const totalDetails = resolvedZones.reduce((acc, z) => acc + (z.point.details?.length || 0), 0);

      let activeZone: (typeof resolvedZones)[number] | null = null;
      let activeDetail: PartInspectDetail | null = null;
      for (const rz of resolvedZones) {
        if (`${rz.instanceId}:${rz.point.id}` === snap.activeInspectKey) {
          activeZone = rz;
          if (snap.activeDetailId) {
            activeDetail = rz.point.details?.find((d) => d.id === snap.activeDetailId) || null;
          }
          break;
        }
      }

      const detailCardHtml = activeDetail && activeZone
        ? `
          <div class="demo-inspect-card active">
            <div class="demo-inspect-card-eyebrow">
              <span>${this.esc(activeZone.point.title)}</span>
              <button type="button" class="btn-link" data-demo-reset-overview>Overzicht</button>
            </div>
            <div class="info-card-title-row">
              <h3>${this.esc(activeDetail.label)}</h3>
              ${activeDetail.badge ? `<span class="detail-badge">${this.esc(activeDetail.badge)}</span>` : ''}
            </div>
            <p class="info-card-body">${this.richText(activeDetail.description)}</p>
          </div>
        `
        : activeZone
          ? `
            <div class="demo-inspect-card">
              <div class="demo-inspect-card-eyebrow">
                <span>${this.esc(activeZone.instanceLabel)}</span>
                <button type="button" class="btn-link" data-demo-reset-overview>Overzicht</button>
              </div>
              <div class="info-card-title-row">
                <h3>${this.esc(activeZone.point.title)}</h3>
              </div>
              <p class="info-card-body">${this.richText(activeZone.point.hint)}</p>
            </div>
          `
          : `
            <p class="demo-inspect-prompt">
              ${widget.allow3dPick !== false ? 'Klik rechtstreeks in 3D op een poort, chip of onderdeel — of kies een item hieronder — voor een close-up en volledige datasheetuitleg.' : 'Kies een item hieronder voor een close-up en volledige datasheetuitleg.'}
            </p>
          `;

      const showZoneHeaders = resolvedZones.length > 1;
      const zonesMarkup = resolvedZones
        .map((rz) => {
          const isZoneActive = `${rz.instanceId}:${rz.point.id}` === snap.activeInspectKey && !snap.activeDetailId;
          const detailsHtml = (rz.point.details || [])
            .map((det) => {
              const isActive =
                `${rz.instanceId}:${rz.point.id}` === snap.activeInspectKey && snap.activeDetailId === det.id;
              return `
                <button type="button" class="detail-item ${isActive ? 'active' : ''}" data-demo-inspect-slot="${this.esc(rz.slot)}" data-demo-inspect-point="${this.esc(rz.point.id)}" data-demo-inspect-detail="${this.esc(det.id)}">
                  <div class="detail-item-head">
                    <span class="detail-label">${this.esc(det.label)}</span>
                    ${det.badge ? `<span class="detail-badge">${this.esc(det.badge)}</span>` : ''}
                  </div>
                </button>
              `;
            })
            .join('');
          return `
            <div class="inspect-zone-block">
              ${
                showZoneHeaders
                  ? `<button type="button" class="inspect-zone-head ${isZoneActive ? 'active' : ''}" data-demo-inspect-slot="${this.esc(rz.slot)}" data-demo-inspect-point="${this.esc(rz.point.id)}">
                      <span>${this.esc(rz.point.title)}</span>
                      <span class="inspect-zone-count">${rz.point.details?.length || 0}</span>
                    </button>`
                  : ''
              }
              <div class="detail-list">${detailsHtml}</div>
            </div>
          `;
        })
        .join('');

      return `
        <section class="demo-widget inspect-details-widget">
          <div class="section-head">
            <h3>${this.esc(widget.title || `Onderdelen & poorten (${totalDetails})`)}</h3>
          </div>
          ${detailCardHtml}
          <div class="inspect-zones-stack">${zonesMarkup}</div>
          ${widget.note ? `<p class="pinout-note">${this.richText(widget.note)}</p>` : ''}
        </section>
      `;
    }

    if (widget.kind === 'cable-catalog') {
      const groups = widget.groups || [];
      const activeCable = demo.activeCableId ? snap.cables.find((c) => c.id === demo.activeCableId) || null : null;
      let activeItemSummary: string | undefined;
      if (activeCable) {
        for (const g of groups) {
          const found = g.items.find((it) => it.cableId === activeCable.id);
          if (found?.summary) {
            activeItemSummary = found.summary;
            break;
          }
        }
      }

      const activeCardHtml = activeCable
        ? `
          <div class="demo-inspect-card active">
            <div class="demo-inspect-card-eyebrow">
              <span>${this.esc(activeCable.connectorLabel)}</span>
              <button type="button" class="btn-link" data-demo-reset-overview>Overzicht</button>
            </div>
            <div class="info-card-title-row">
              <h3>${this.esc(activeCable.label)}</h3>
            </div>
            <div class="cable-route-meta">
              <span><strong>Van:</strong> ${this.esc(activeCable.fromPortLabel)}</span>
              <span><strong>Naar:</strong> ${this.esc(activeCable.toPortLabel)}</span>
            </div>
            <p class="info-card-body">${this.richText(activeItemSummary || activeCable.connectedFeedback || activeCable.missingOnPostMessage || '')}</p>
          </div>
        `
        : `<p class="demo-inspect-prompt">Klik op een kabel in de lijst of rechtstreeks in 3D om in te zoomen op de connector en de functie te lezen.</p>`;

      const groupsHtml = groups
        .map(
          (g) => `
          <div class="cable-cat-group">
            <div class="cable-cat-title">${this.esc(g.title)} (${g.items.length})</div>
            <div class="detail-list">
              ${g.items
                .map((it) => {
                  const c = snap.cables.find((x) => x.id === it.cableId);
                  if (!c) return '';
                  const isActive = demo.activeCableId === c.id;
                  return `
                    <button type="button" class="detail-item ${isActive ? 'active' : ''}" data-demo-cable-id="${this.esc(c.id)}" ${it.focusEnd ? `data-demo-cable-end="${this.esc(it.focusEnd)}"` : ''}>
                      <div class="detail-item-head">
                        <span class="cable-swatch-label">
                          <span class="cable-swatch" style="background:${this.esc(c.color)};"></span>
                          <span class="detail-label">${this.esc(c.label)}</span>
                        </span>
                        <span class="detail-badge">${this.esc(c.connectorLabel)}</span>
                      </div>
                    </button>
                  `;
                })
                .join('')}
            </div>
          </div>
        `
        )
        .join('');

      const totalCables = groups.reduce((acc, g) => acc + g.items.length, 0);
      return `
        <section class="demo-widget cable-catalog-widget">
          <div class="section-head">
            <h3>${this.esc(widget.title || `Alle kabels (${totalCables})`)}</h3>
          </div>
          ${activeCardHtml}
          <div class="inspect-zones-stack">${groupsHtml}</div>
          ${widget.note ? `<p class="pinout-note">${this.richText(widget.note)}</p>` : ''}
        </section>
      `;
    }

    if (widget.kind === 'assignment-summary') {
      const photos = demo.assignmentSummary.photos;
      const tasks = demo.assignmentSummary.tasks;
      const checkedPhotos = new Set(demo.checkedPhotoIds);
      const checkedTasks = new Set(demo.checkedTaskIds);
      const donePhotos = photos.filter((p) => checkedPhotos.has(p.id)).length;
      const doneTasks = tasks.filter((t) => checkedTasks.has(t.id)).length;
      const totalItems = photos.length + tasks.length;
      const totalDone = donePhotos + doneTasks;
      const pct = totalItems > 0 ? Math.round((totalDone / totalItems) * 100) : 0;

      const photoRows = photos
        .map((ph) => {
          const isDone = checkedPhotos.has(ph.id);
          return `
            <div class="assignment-summary-row ${isDone ? 'done' : ''}">
              <button type="button" class="assignment-summary-check" data-demo-photo-id="${this.esc(ph.id)}" aria-pressed="${isDone ? 'true' : 'false'}">
                <span class="assignment-checkbox photo-box" aria-hidden="true">${isDone ? '✓' : ''}</span>
                <span class="assignment-item-body">
                  <span class="assignment-item-title">${this.esc(ph.title)}</span>
                  <span class="assignment-item-desc">${this.richText(ph.criteria)}</span>
                </span>
              </button>
              <button type="button" class="assignment-jump-btn" data-demo-step="${ph.stepIndex}" title="Spring in 3D naar Stap ${this.esc(ph.stepNumber)}">
                Stap ${this.esc(ph.stepNumber)} →
              </button>
            </div>
          `;
        })
        .join('');

      const tasksBySection = new Map<string, typeof tasks>();
      for (const tk of tasks) {
        const list = tasksBySection.get(tk.section) || [];
        list.push(tk);
        tasksBySection.set(tk.section, list);
      }

      const taskSectionsMarkup = [...tasksBySection.entries()]
        .map(([sectionName, sectionTasks]) => {
          const secDone = sectionTasks.filter((t) => checkedTasks.has(t.id)).length;
          return `
            <div class="assignment-summary-section">
              <div class="assignment-summary-section-head">
                <strong>${this.esc(sectionName)}</strong>
                <span>${secDone}/${sectionTasks.length}</span>
              </div>
              <div class="assignment-summary-list">
                ${sectionTasks
                  .map((tk) => {
                    const isDone = checkedTasks.has(tk.id);
                    return `
                    <div class="assignment-summary-row ${isDone ? 'done' : ''}">
                      <button type="button" class="assignment-summary-check" data-demo-task-id="${this.esc(tk.id)}" aria-pressed="${isDone ? 'true' : 'false'}">
                        <span class="assignment-checkbox" aria-hidden="true">${isDone ? '✓' : ''}</span>
                        <span class="assignment-item-body">
                          <span class="assignment-item-title">${this.richText(tk.topic)}</span>
                          ${tk.datasheet ? `<span class="assignment-datasheet">${this.esc(tk.datasheet)}</span>` : ''}
                        </span>
                      </button>
                      <button type="button" class="assignment-jump-btn" data-demo-step="${tk.stepIndex}" title="Spring in 3D naar Stap ${this.esc(tk.stepNumber)}">
                        ${this.esc(tk.stepNumber)} →
                      </button>
                    </div>
                  `;
                  })
                  .join('')}
              </div>
            </div>
          `;
        })
        .join('');

      return `
        <section class="demo-widget assignment-summary-widget">
          <div class="assignment-card-head">
            <h3>${this.esc(widget.title || 'Overzicht Opdracht Inventaris')}</h3>
            ${
              totalDone > 0
                ? `<button type="button" class="btn-link" data-demo-assignment-reset title="Wis alle afgevinkte foto's en verslagpunten">Wis vinkjes</button>`
                : ''
            }
          </div>
          <div class="assignment-summary-stats">
            <span class="assignment-stat-pill photo ${donePhotos === photos.length && photos.length > 0 ? 'complete' : ''}">
              📷 Foto's: <strong>${donePhotos}/${photos.length}</strong>
            </span>
            <span class="assignment-stat-pill task ${doneTasks === tasks.length && tasks.length > 0 ? 'complete' : ''}">
              📝 Verslag: <strong>${doneTasks}/${tasks.length}</strong>
            </span>
          </div>
          <div class="assignment-summary-bar" aria-label="Totale voortgang ${pct}%">
            <div class="assignment-summary-bar-fill" style="width: ${pct}%"></div>
          </div>

          <div class="assignment-summary-group">
            <div class="assignment-tasks-head">
              <span class="orion-info-title evaluation">${ICONS.check}<span>${this.esc(widget.photoHeading || '1. Labo-fotocheck vóór herassemblage')}</span></span>
              <span class="assignment-count">${donePhotos}/${photos.length}</span>
            </div>
            <div class="assignment-summary-list">${photoRows}</div>
          </div>

          <div class="assignment-summary-group">
            <div class="assignment-tasks-head">
              <span class="orion-info-title remark">${ICONS.info}<span>${this.esc(widget.taskHeading || '2. Verslag- & datasheetchecklist per onderdeel')}</span></span>
              <span class="assignment-count">${doneTasks}/${tasks.length}</span>
            </div>
            <div class="assignment-summary-sections">${taskSectionsMarkup}</div>
          </div>

          ${widget.note ? `<p class="pinout-note">${this.richText(widget.note)}</p>` : ''}
        </section>
      `;
    }

    if (widget.kind === 'inventory-checklist') {
      const slotList = widget.slots || [];
      const checked = new Set(demo.checkedInventorySlots);
      const rows = slotList
        .map((slot) => {
          const inst = snap.instances.find((i) => i.slot === slot);
          const isChecked = checked.has(slot);
          const name = inst?.partDef.name || slot;
          const dims = inst
            ? `${inst.partDef.dimensionsMm.width} × ${inst.partDef.dimensionsMm.height} × ${inst.partDef.dimensionsMm.depth} mm`
            : '';
          return `
            <button type="button" class="list-item ${isChecked ? 'done' : ''}" data-demo-inv-slot="${this.esc(slot)}">
              <span class="list-item-title">${isChecked ? '✓ ' : '☐ '}${this.esc(name)}</span>
              <span class="list-item-sub">${this.esc(dims)}${inst?.partDef.summary ? ` — ${this.esc(inst.partDef.summary)}` : ''}</span>
            </button>
          `;
        })
        .join('');
      return `
        <section class="demo-widget">
          <div class="section-head"><h3>Inventarischecklist (${checked.size}/${slotList.length})</h3></div>
          <div class="list-stack">${rows}</div>
        </section>
      `;
    }

    if (widget.kind === 'lector-stop' || widget.kind === 'lector-check') {
      const checklist = widget.checklist || [
        'De 230 VAC netspanningskabel ligt nog los en de voedingsschakelaar staat op 0.',
        'Voeding (4 vijzen), moederbord (6 vijzen op standoffs), SSD en RAM (klemmen dicht) zitten stevig vast.',
        'Alle interne kabels zitten recht en diep vast (ATX 20+4-pin met ▶◀, ATX_12V 8-pin, CPU_FAN, SYS_FAN1, SATA-voeding & -data, F_PANEL, F_U32, F_AUDIO).',
        'Geen enkele kabel kan de processorventilator of kastventilatoren raken.'
      ];
      const checkedSet = new Set(demo.checkedSelfCheckItems);
      return `
        <section class="demo-widget lector-stop-card">
          <div class="orion-controle">
            ${ICONS.check}
            <div class="orion-controle-body">
              <div class="orion-controle-title">STOP — Controlemoment door de lector</div>
              <p class="orion-controle-note">
                Roep nu de lector bij je werktafel. Sluit 230 VAC pas aan nadat de lector jouw fysieke opstelling heeft goedgekeurd.
              </p>
            </div>
          </div>
          <div class="lector-selfcheck-head">
            <span>Zelfcheck vóór je de lector roept</span>
            <span>${checkedSet.size}/${checklist.length}</span>
          </div>
          <div class="selfcheck-rows">
            ${checklist
              .map((item, idx) => {
                const isDone = checkedSet.has(idx);
                return `
                  <button type="button" class="selfcheck-item ${isDone ? 'done' : ''}" data-demo-selfcheck-idx="${idx}" aria-pressed="${isDone ? 'true' : 'false'}">
                    <span class="selfcheck-box" aria-hidden="true">${isDone ? '✓' : ''}</span>
                    <span>${this.richText(item)}</span>
                  </button>
                `;
              })
              .join('')}
          </div>
        </section>
      `;
    }

    if (widget.kind === 'pinout-diagram') {
      const rows = widget.rows || [];
      const legend = widget.legend || [];
      const rowsHtml = rows
        .map(
          (row) => `
          <div class="pinout-row" style="grid-template-columns: repeat(${Math.max(1, row.length)}, minmax(0, 1fr));">
            ${row
              .map(
                (cell) => `
              <div class="pinout-cell ${cell.missing ? 'missing' : ''} ${cell.nc ? 'nc' : ''}" style="${cell.color ? `--pin-accent:${this.esc(cell.color)};` : ''}">
                <span class="pinout-num">${cell.pin}</span>
                <span class="pinout-dot"></span>
                <span class="pinout-lbl">${this.esc(cell.label)}</span>
              </div>
            `
              )
              .join('')}
          </div>
        `
        )
        .join('');
      const legendHtml = legend
        .map(
          (item) => `
          <div class="pinout-legend-item">
            <span class="pinout-swatch" style="background:${this.esc(item.color)};"></span>
            <div class="pinout-legend-body">
              <div class="pinout-legend-head">
                <strong>${this.esc(item.name)}</strong>
                <span class="pinout-pins-badge">${this.esc(item.pins)}</span>
                ${item.polarity ? `<span class="pinout-pol-badge">${this.esc(item.polarity)}</span>` : ''}
              </div>
              ${item.description ? `<span class="pinout-legend-desc">${this.richText(item.description)}</span>` : ''}
            </div>
          </div>
        `
        )
        .join('');
      return `
        <section class="demo-widget pinout-widget">
          <div class="section-head"><h3>${this.esc(widget.title || 'Pinout-schema')}</h3></div>
          <div class="pinout-board">${rowsHtml}</div>
          ${legendHtml ? `<div class="pinout-legend">${legendHtml}</div>` : ''}
          ${widget.note ? `<p class="pinout-note">${this.richText(widget.note)}</p>` : ''}
        </section>
      `;
    }

    if (widget.kind === 'troubleshoot-checklist') {
      const faults = widget.faults || [];
      const activeFault = faults.find((f) => f.id === demo.activeFaultId) || null;
      return `
        <section class="demo-widget">
          <div class="section-head"><h3>Foutopsporingschecklist (klik om te testen)</h3></div>
          <div class="list-stack">
            ${faults
              .map(
                (f) => `
              <button type="button" class="list-item ${demo.activeFaultId === f.id ? 'active' : ''}" data-demo-fault="${this.esc(f.id)}">
                <span class="list-item-title">${this.esc(f.title)}</span>
                ${f.beepCode ? `<span class="list-item-sub">${this.esc(f.beepCode)}</span>` : ''}
              </button>
            `
              )
              .join('')}
          </div>
          ${
            activeFault
              ? `
            <div class="fault-detail-box">
              <strong>${this.esc(activeFault.title)}</strong>
              <p><b>Oorzaak:</b> ${this.richText(activeFault.symptom)}</p>
              <p><b>Oplossing:</b> ${this.richText(activeFault.fix)}</p>
            </div>
          `
              : ''
          }
        </section>
      `;
    }

    return '';
  }

  private renderPracticeSidebar(snap: EngineSnapshot): void {
    const safetyMarkup = snap.safetyStates
      .map(
        ({ def, isSafe }) => `
        <button type="button" class="safety-btn ${isSafe ? 'safe' : 'unsafe'}" data-safety-id="${this.esc(def.id)}">
          <span class="safety-dot"></span>
          <span>
            <strong>${this.esc(isSafe ? def.safeLabel : def.unsafeLabel)}</strong>
            <small>${isSafe ? 'Klik om netspanning weer aan te sluiten' : 'Klik om veilig spanningsloos te schakelen'}</small>
          </span>
        </button>
      `
      )
      .join('');

    const trayParts = snap.instances
      .filter((i) => i.effectiveRemovable)
      .map((inst) => {
        const selected = snap.selectedPartId === inst.id;
        const blocked = inst.blockedByLabels.length > 0;
        const statusText = blocked
          ? `Geblokkeerd door ${inst.blockedByLabels.join(', ')}`
          : inst.state === 'installed'
            ? `Gemonteerd (${inst.mountedOn?.node.replace(/^mount_/, '').toUpperCase() || 'KAST'}) — klik om uit te nemen`
            : selected
              ? 'Vastgehouden — klik op blauwe doelpositie in 3D'
              : 'Op werktafel — klik om vast te nemen';
        return `
          <button type="button" class="list-item ${selected ? 'active' : ''} ${inst.state === 'installed' ? 'done' : ''} ${blocked ? 'blocked' : ''}" data-part-id="${this.esc(inst.id)}">
            <span class="list-item-title">${this.esc(inst.label)}</span>
            <span class="list-item-sub">${this.esc(statusText)}</span>
          </button>
        `;
      })
      .join('');

    const latchMarkup = snap.latches
      .map(
        (l) => `
        <button type="button" class="chip ${l.isOpen ? 'active' : ''}" data-latch-key="${this.esc(l.key)}">
          ${this.esc(l.label)}: ${l.isOpen ? 'Open' : 'Dicht'}
        </button>
      `
      )
      .join('');

    const cableMarkup = snap.cables
      .map((c) => {
        const selected = snap.selectedCableId === c.id;
        const blocked = c.blockedByLabels.length > 0;
        const sub = !c.available
          ? 'Monteer eerst het bijhorende onderdeel in de kast'
          : blocked
            ? `Geblokkeerd door ${c.blockedByLabels.join(', ')}`
            : c.connected
              ? c.fromFixed
                ? `Aangesloten op ${c.connectedNode?.replace(/^port_/, '').toUpperCase()} — klik om los te maken`
                : `Aangesloten (${c.fromConnectedNode?.replace(/^port_/, '').toUpperCase()} ↔ ${c.connectedNode?.replace(/^port_/, '').toUpperCase()}) — klik om los te maken`
              : !c.fromFixed && (c.fromConnected || c.toConnected)
                ? `1/2 aangesloten (${(c.fromConnected ? c.fromConnectedNode : c.connectedNode)?.replace(/^port_/, '').toUpperCase()}) — klik op het 2e uiteinde in 3D`
                : selected
                  ? c.hasSplitConnector && !c.splitJoined
                    ? 'Klik eerst 20+4-pin in elkaar (▶◀) in 3D of bovenaan'
                    : c.fromFixed
                      ? 'Klik op een blauwe poort in 3D'
                      : 'Klik in 3D op beide blauwe poorten (SSD & moederbord)'
                  : c.hasSplitConnector && !c.splitJoined
                    ? 'Los (20+4 nog gesplitst) — klik om te koppelen'
                    : c.fromFixed
                      ? 'Los — klik om aan te sluiten'
                      : 'Los op werktafel — klik om aan te sluiten';
        return `
          <button type="button" class="list-item ${selected ? 'active' : ''} ${c.connected ? 'done' : ''} ${blocked || !c.available ? 'blocked' : ''}" data-cable-id="${this.esc(c.id)}">
            <span class="list-item-title">${this.esc(c.label)}</span>
            <span class="list-item-sub">${this.esc(sub)}</span>
          </button>
        `;
      })
      .join('');

    const postMarkup = snap.postResult
      ? `
        <div class="post-box ${snap.postResult.ok ? 'post-ok' : 'post-fail'}">
          <strong>${snap.postResult.ok ? 'Alles correct gemonteerd' : 'Controlepunten'}</strong>
          <ul>
            ${snap.postResult.items
              .map(
                (item) => `
                <li class="${item.ok ? 'ok' : 'fail'}">
                  <span class="check-icon">${item.ok ? '✓' : '✕'}</span>
                  <div>
                    <strong>${this.esc(item.label)}</strong>
                    <p>${this.richText(item.detail)}</p>
                  </div>
                </li>`
              )
              .join('')}
          </ul>
        </div>
      `
      : '';

    this.sidebarContent.innerHTML = `
      <div class="sidebar-stack">
        <section class="panel-section">
          <h2>Oefenscenario</h2>
          <div class="scenario-switch">
            <button type="button" class="scenario-btn ${snap.practiceScenario === 'workbench' ? 'active' : ''}" data-practice-scenario="workbench">
              <span>Werkbank</span>
              <small>Kabels, connectoren &amp; RAM</small>
            </button>
            <button type="button" class="scenario-btn ${snap.practiceScenario === 'case' ? 'active' : ''}" data-practice-scenario="case">
              <span>Volledige PC-kast</span>
              <small>Inbouwen in S1000 + bekabelen</small>
            </button>
          </div>
        </section>

        <section class="panel-section">
          <h2>1. Veiligheid</h2>
          ${safetyMarkup}
        </section>

        <section class="panel-section">
          <h2>2. Vergrendelklemmen</h2>
          <p class="muted">Klik in 3D op de grijze klemmen of schakel ze hier open/dicht.</p>
          <div class="chip-row">${latchMarkup}</div>
        </section>

        <section class="panel-section">
          <h2>3. ${snap.practiceScenario === 'workbench' ? 'Onderdelen op werktafel' : 'Onderdelen & zijpanelen'}</h2>
          <div class="list-stack">${trayParts}</div>
        </section>

        <section class="panel-section">
          <h2>4. Kabels (${snap.cables.filter((c) => c.connected).length}/${snap.cables.length})</h2>
          <div class="list-stack">${cableMarkup}</div>
        </section>

        <section class="panel-section">
          <div class="action-row">
            <button type="button" class="btn-primary" data-action="post-check">Controleer assemblage</button>
            <button type="button" class="btn-ghost" data-action="reset-practice">Herstart</button>
          </div>
          ${postMarkup}
        </section>
      </div>
    `;

    this.sidebarContent.querySelectorAll<HTMLButtonElement>('[data-practice-scenario]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = btn.dataset.practiceScenario as 'workbench' | 'case';
        this.engine.setPracticeScenario(val);
      });
    });
    this.sidebarContent.querySelectorAll<HTMLButtonElement>('[data-safety-id]').forEach((btn) => {
      btn.addEventListener('click', () => this.engine.toggleSafetyCheck(btn.dataset.safetyId!));
    });
    this.sidebarContent.querySelectorAll<HTMLButtonElement>('[data-latch-key]').forEach((btn) => {
      btn.addEventListener('click', () => this.engine.toggleLatch(btn.dataset.latchKey!));
    });
    this.sidebarContent.querySelectorAll<HTMLButtonElement>('[data-part-id]').forEach((btn) => {
      btn.addEventListener('click', () => this.engine.selectPartFromTray(btn.dataset.partId!));
    });
    this.sidebarContent.querySelectorAll<HTMLButtonElement>('[data-cable-id]').forEach((btn) => {
      btn.addEventListener('click', () => this.engine.selectCable(btn.dataset.cableId!));
    });
    this.sidebarContent.querySelector('[data-action="post-check"]')?.addEventListener('click', () => {
      this.engine.runPostCheck();
    });
    this.sidebarContent.querySelector('[data-action="reset-practice"]')?.addEventListener('click', () => {
      this.engine.resetPractice();
    });
  }

  private renderOverlays(overlays: ProjectedOverlay[]): void {
    const activeIds = new Set<string>();
    const placed: Array<{ x: number; y: number; w: number; h: number }> = [];
    const calloutCount = overlays.filter((o) => o.kind === 'demo-callout' && o.visible).length;
    const isDense = calloutCount >= 6;

    const ordered = overlays
      .map((ov, i) => ({ ov, i }))
      .sort((a, b) => (a.ov.y - b.ov.y) || (a.ov.x - b.ov.x) || (a.i - b.i));

    for (const { ov } of ordered) {
      activeIds.add(ov.id);
      let el = this.overlayElements.get(ov.id);
      if (!el) {
        el = document.createElement('button');
        el.type = 'button';
        el.className = `overlay-pin overlay-${ov.kind}`;
        if (ov.kind === 'inspect-detail' && ov.index !== undefined) {
          el.innerHTML = `<span class="pin-num">${ov.index}</span><span>${this.esc(ov.label)}</span>`;
        } else if (ov.kind === 'demo-callout') {
          el.innerHTML = `<span class="callout-dot" style="background:${this.esc(ov.color || '#004d40')};"></span><span>${this.esc(ov.label)}</span>`;
          if (ov.color) {
            el.style.borderColor = ov.color;
          }
        } else {
          el.textContent = ov.label;
        }
        this.overlayLayer.appendChild(el);
        this.overlayElements.set(ov.id, el);
      }
      el.onclick = ov.onClick;
      el.classList.toggle('active', Boolean(ov.active));
      el.classList.toggle('overlay-compact', isDense && ov.kind === 'demo-callout');
      if (!ov.visible) {
        el.style.display = 'none';
      } else {
        el.style.display = 'inline-flex';
        const curW = el.offsetWidth || (ov.kind === 'inspect-detail' ? 86 : 112);
        const curH = el.offsetHeight || (isDense ? 21 : 24);
        const collides = (cx: number, cy: number) =>
          placed.some(
            (prev) =>
              Math.abs(cx - prev.x) < (curW + prev.w) * 0.5 + 6 &&
              Math.abs(cy - prev.y) < (curH + prev.h) * 0.5 + 4
          );

        let y = ov.y;
        if (collides(ov.x, y)) {
          const step = curH + 5;
          let found = false;
          for (let k = 1; k <= 12; k++) {
            const up = ov.y - k * step;
            const down = ov.y + k * step;
            if (up >= 26 && !collides(ov.x, up)) {
              y = up;
              found = true;
              break;
            }
            if (!collides(ov.x, down)) {
              y = down;
              found = true;
              break;
            }
          }
          if (!found) {
            while (collides(ov.x, y)) y += step;
          }
        }
        placed.push({ x: ov.x, y, w: curW, h: curH });
        el.style.transform = `translate(-50%, -50%) translate(${ov.x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      }
    }

    for (const [id, el] of this.overlayElements.entries()) {
      if (!activeIds.has(id)) {
        el.remove();
        this.overlayElements.delete(id);
      }
    }
  }
}
