import type { SpeechService } from '@agami/audio';
import {
  formatEquationString,
  formatEquationToSpeech,
  formatOperatorDisplay,
} from '../curriculum/evaluateEquation';
import type { MathConfigManager } from '../curriculum/mathConfigManager';
import type { MathEngine } from '../curriculum/mathEngine';
import {
  ALL_MISSING_SLOTS,
  ALL_OPERATORS,
  NUMBER_CEILINGS,
  ORIENTATION_MODES,
  ROUND_LENGTHS,
  type MissingSlotKind,
  type OrientationMode,
} from '../curriculum/mathTypes';

export interface TeacherOverlayOptions {
  engine: MathEngine;
  configManager: MathConfigManager;
  speech: SpeechService;
  onConfigUpdated: () => void;
  onEngineMutate: () => void;
  onGenerateNewRound: () => void;
  onSpeechSettingsChange?: () => void;
  isPersistent?: () => boolean;
}

type OverlayTab = 'machine' | 'debug';

const SLOT_TITLES: Record<MissingSlotKind, string> = {
  result: 'Result (= ?)',
  number: 'Number (? + N)',
  sign: 'Sign (op ?)',
};

const ORIENTATION_TITLES: Record<OrientationMode, string> = {
  mixed: 'Mixed (↔↕)',
  horizontal: 'Horizontal (↔)',
  vertical: 'Vertical (↕)',
};

export class TeacherOverlay {
  private readonly engine: MathEngine;
  private readonly configManager: MathConfigManager;
  private readonly speech: SpeechService;
  private readonly onConfigUpdated: () => void;
  private readonly onEngineMutate: () => void;
  private readonly onGenerateNewRound: () => void;
  private readonly onSpeechSettingsChange?: () => void;

  private readonly backdrop: HTMLDivElement;
  private readonly root: HTMLDivElement;
  private readonly machineTabBtn: HTMLButtonElement;
  private readonly debugTabBtn: HTMLButtonElement;
  private readonly machinePanel: HTMLDivElement;
  private readonly debugPanel: HTMLDivElement;

  // Machine tab elements
  private readonly opsGrid: HTMLDivElement;
  private readonly slotsGrid: HTMLDivElement;
  private readonly ceilingGrid: HTMLDivElement;
  private readonly roundLenGrid: HTMLDivElement;
  private readonly orientationGrid: HTMLDivElement;
  private readonly negativesCheckbox: HTMLInputElement;
  private readonly lockCheckbox: HTMLInputElement;
  private readonly statusMsgEl: HTMLDivElement;
  private readonly importInput: HTMLInputElement;

  // Debug & Audio tab elements
  private readonly stateEl: HTMLPreElement;
  private readonly problemSelect: HTMLSelectElement;
  private readonly voiceSelect: HTMLSelectElement;
  private readonly rateValueEl: HTMLSpanElement;
  private readonly pitchValueEl: HTMLSpanElement;

  private visible = false;

  constructor(options: TeacherOverlayOptions) {
    this.engine = options.engine;
    this.configManager = options.configManager;
    this.speech = options.speech;
    this.onConfigUpdated = options.onConfigUpdated;
    this.onEngineMutate = options.onEngineMutate;
    this.onGenerateNewRound = options.onGenerateNewRound;
    this.onSpeechSettingsChange = options.onSpeechSettingsChange;

    this.backdrop = document.createElement('div');
    this.backdrop.id = 'teacher-overlay-backdrop';
    this.backdrop.className = 'to-backdrop';
    this.backdrop.style.display = 'none';
    this.backdrop.addEventListener('click', (event) => {
      if (event.target === this.backdrop) {
        this.setVisible(false);
      }
    });

    this.root = document.createElement('div');
    this.root.id = 'teacher-overlay';
    this.root.className = 'to-panel';
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.setAttribute('aria-label', 'Teacher Studio');
    for (const evtName of [
      'pointerdown',
      'mousedown',
      'touchstart',
      'click',
    ] as const) {
      this.root.addEventListener(evtName, (event) => {
        event.stopPropagation();
      });
    }

    window.addEventListener('keydown', (event) => {
      if (this.visible && event.key === 'Escape') {
        event.preventDefault();
        this.setVisible(false);
      }
    });

    // Header
    const header = document.createElement('div');
    header.className = 'to-header';

    const title = document.createElement('div');
    title.className = 'to-title';
    title.textContent = 'Teacher Studio (~)';

    const headerRight = document.createElement('div');
    headerRight.className = 'to-header-right';

    const storageBadge = document.createElement('span');
    const persistent = options.isPersistent?.() ?? false;
    storageBadge.className = `to-storage-badge ${persistent ? 'is-persistent' : 'is-session'}`;
    storageBadge.textContent = persistent ? 'IndexedDB' : 'Session Only';
    storageBadge.title = persistent
      ? 'Changes are saved automatically to IndexedDB.'
      : 'Browser storage is restricted; changes apply to this session only.';

    const closeBtn = this.makeButton(
      '×',
      () => this.setVisible(false),
      'to-btn to-close-btn',
    );
    closeBtn.setAttribute('aria-label', 'Close Teacher Studio');
    headerRight.append(storageBadge, closeBtn);
    header.append(title, headerRight);
    this.root.appendChild(header);

    // Tabs
    const tabRow = document.createElement('div');
    tabRow.className = 'to-tabs';
    this.machineTabBtn = this.makeButton('Machine & Rules', () =>
      this.switchTab('machine'),
    );
    this.debugTabBtn = this.makeButton('Audio & Debug', () =>
      this.switchTab('debug'),
    );
    tabRow.append(this.machineTabBtn, this.debugTabBtn);
    this.root.appendChild(tabRow);

    // Machine & Rules Panel
    this.machinePanel = document.createElement('div');
    this.machinePanel.className = 'to-panel-body';

    const opsSection = this.makeSection('Operations (select one or more)');
    this.opsGrid = document.createElement('div');
    this.opsGrid.className = 'to-chip-grid';
    opsSection.appendChild(this.opsGrid);
    this.machinePanel.appendChild(opsSection);

    const slotsSection = this.makeSection('Missing Equation Parts');
    this.slotsGrid = document.createElement('div');
    this.slotsGrid.className = 'to-chip-grid is-3col';
    slotsSection.appendChild(this.slotsGrid);
    this.machinePanel.appendChild(slotsSection);

    const ceilingSection = this.makeSection('Maximum Number Ceiling');
    this.ceilingGrid = document.createElement('div');
    this.ceilingGrid.className = 'to-chip-grid is-5col';
    ceilingSection.appendChild(this.ceilingGrid);
    this.machinePanel.appendChild(ceilingSection);

    const roundSection = this.makeSection('Equations Per Round');
    this.roundLenGrid = document.createElement('div');
    this.roundLenGrid.className = 'to-chip-grid is-5col';
    roundSection.appendChild(this.roundLenGrid);
    this.machinePanel.appendChild(roundSection);

    const orientationSection = this.makeSection('Equation Orientation');
    this.orientationGrid = document.createElement('div');
    this.orientationGrid.className = 'to-chip-grid is-3col';
    orientationSection.appendChild(this.orientationGrid);
    this.machinePanel.appendChild(orientationSection);

    const optionsSection = this.makeSection('Additional Options');

    const negRow = document.createElement('label');
    negRow.className = 'to-check-row';
    const negSpan = document.createElement('span');
    negSpan.textContent = 'Allow Negative Numbers (±)';
    this.negativesCheckbox = document.createElement('input');
    this.negativesCheckbox.type = 'checkbox';
    this.negativesCheckbox.className = 'to-check-input';
    this.negativesCheckbox.addEventListener('change', () => {
      this.configManager.setAllowNegatives(this.negativesCheckbox.checked);
      this.onConfigUpdated();
      this.renderMachineControls();
    });
    negRow.append(negSpan, this.negativesCheckbox);

    const lockRow = document.createElement('label');
    lockRow.className = 'to-check-row';
    const lockSpan = document.createElement('span');
    lockSpan.textContent = 'Lock Main-Screen Quick Controls';
    this.lockCheckbox = document.createElement('input');
    this.lockCheckbox.type = 'checkbox';
    this.lockCheckbox.className = 'to-check-input';
    this.lockCheckbox.addEventListener('change', () => {
      this.configManager.setLockMainControls(this.lockCheckbox.checked);
      this.onEngineMutate();
      this.renderMachineControls();
    });
    lockRow.append(lockSpan, this.lockCheckbox);

    optionsSection.append(negRow, lockRow);
    this.machinePanel.appendChild(optionsSection);

    this.statusMsgEl = document.createElement('div');
    this.statusMsgEl.className = 'to-status';
    this.machinePanel.appendChild(this.statusMsgEl);

    const backupRow = document.createElement('div');
    backupRow.className = 'to-backup-row';

    this.importInput = document.createElement('input');
    this.importInput.type = 'file';
    this.importInput.accept = '.json,application/json';
    this.importInput.style.display = 'none';
    this.importInput.addEventListener('change', () => {
      void this.handleImportFile();
    });

    backupRow.append(
      this.makeButton('Export JSON', () => this.handleExportJson()),
      this.makeButton('Import JSON', () => this.importInput.click()),
      this.makeButton('Reset Defaults', () => this.handleResetDefaults()),
    );
    this.machinePanel.append(backupRow, this.importInput);

    // Debug & Audio Panel
    this.debugPanel = document.createElement('div');
    this.debugPanel.className = 'to-debug-body';
    this.debugPanel.style.display = 'none';

    this.stateEl = document.createElement('pre');
    this.stateEl.className = 'to-debug-state';
    this.debugPanel.appendChild(this.stateEl);

    const actions = document.createElement('div');
    actions.className = 'to-debug-actions';
    actions.append(
      this.makeButton('Reveal Answer', () => {
        this.engine.revealCurrentProblem();
        this.onEngineMutate();
      }),
      this.makeButton('Skip Problem', () => {
        this.engine.skipProblem();
        this.onEngineMutate();
      }),
      this.makeButton('Prev Problem', () => {
        const idx = this.engine.getSnapshot().problemIndex;
        this.engine.jumpToProblem(Math.max(0, idx - 1));
        this.onEngineMutate();
      }),
      this.makeButton('New Round', () => {
        this.speech.cancel();
        this.onGenerateNewRound();
      }),
    );
    this.debugPanel.appendChild(actions);

    const jumpRow = document.createElement('div');
    jumpRow.className = 'to-debug-row';
    const jumpLabel = document.createElement('span');
    jumpLabel.textContent = 'Jump:';
    this.problemSelect = document.createElement('select');
    this.problemSelect.className = 'to-select';
    this.problemSelect.addEventListener('change', () => {
      this.engine.jumpToProblem(Number(this.problemSelect.value));
      this.onEngineMutate();
      this.problemSelect.blur();
    });
    jumpRow.append(jumpLabel, this.problemSelect);
    this.debugPanel.appendChild(jumpRow);

    const speechSection = document.createElement('div');
    speechSection.className = 'to-speech-section';

    const speechTitle = document.createElement('div');
    speechTitle.className = 'to-speech-title';
    speechTitle.textContent = 'Speech Voice & Clarity';
    speechSection.appendChild(speechTitle);

    const voiceRow = document.createElement('div');
    voiceRow.className = 'to-debug-row';
    const voiceLabel = document.createElement('span');
    voiceLabel.textContent = 'Voice:';
    this.voiceSelect = document.createElement('select');
    this.voiceSelect.className = 'to-select';
    this.voiceSelect.addEventListener('change', () => {
      const val = this.voiceSelect.value;
      this.speech.updateSettings({ voiceURI: val === '' ? null : val });
      this.onSpeechSettingsChange?.();
      this.voiceSelect.blur();
    });
    voiceRow.append(voiceLabel, this.voiceSelect);
    speechSection.appendChild(voiceRow);

    const settings = this.speech.getSettings();
    const rateRow = this.makeSliderRow(
      'Rate:',
      0.6,
      1.2,
      0.05,
      settings.rate,
      (val) => {
        this.speech.updateSettings({ rate: val });
        this.rateValueEl.textContent = val.toFixed(2);
        this.onSpeechSettingsChange?.();
      },
    );
    this.rateValueEl = rateRow.valueEl;

    const pitchRow = this.makeSliderRow(
      'Pitch:',
      0.8,
      1.4,
      0.05,
      settings.pitch,
      (val) => {
        this.speech.updateSettings({ pitch: val });
        this.pitchValueEl.textContent = val.toFixed(2);
        this.onSpeechSettingsChange?.();
      },
    );
    this.pitchValueEl = pitchRow.valueEl;

    speechSection.append(
      rateRow.row,
      pitchRow.row,
      this.makeButton('Test Voice', () => {
        const snap = this.engine.getSnapshot();
        this.speech.speakText(formatEquationToSpeech(snap.currentProblem));
      }),
    );
    this.debugPanel.appendChild(speechSection);

    this.root.append(this.machinePanel, this.debugPanel);
    this.backdrop.appendChild(this.root);
    document.body.appendChild(this.backdrop);

    this.speech.onVoicesChanged(() => {
      this.populateVoices();
    });

    this.switchTab('machine');
    this.renderMachineControls();
    this.populateVoices();
    this.sync();
  }

  public isVisible(): boolean {
    return this.visible;
  }

  public toggle(): void {
    this.setVisible(!this.visible);
  }

  public setVisible(visible: boolean): void {
    this.visible = visible;
    this.backdrop.style.display = visible ? 'flex' : 'none';
    this.backdrop.classList.toggle('is-open', visible);
    if (visible) {
      this.renderMachineControls();
      this.populateVoices();
      this.sync();
    }
  }

  public sync(): void {
    const snap = this.engine.getSnapshot();
    const queue = this.engine.getProblems();

    this.problemSelect.replaceChildren();
    queue.forEach((problem, index) => {
      const opt = document.createElement('option');
      opt.value = String(index);
      opt.textContent = `${index + 1}. ${formatEquationString(problem, '?')}`;
      opt.selected = index === snap.problemIndex;
      this.problemSelect.appendChild(opt);
    });

    this.stateEl.textContent = [
      `problem:  ${snap.problemIndex + 1} / ${snap.totalProblems} (queue ${snap.queueLength})`,
      `equation: ${formatEquationString(snap.currentProblem, '?')}`,
      `layout:   ${snap.currentProblem.orientation}`,
      `typed:    "${snap.typedBuffer}"`,
      `strikes:  ${snap.consecutiveMistakes} / ${snap.maxStrikes} (total: ${snap.totalMistakes})`,
      `score:    ${snap.score}`,
      `state:    ${
        snap.isRoundComplete
          ? 'round-complete'
          : snap.isProblemComplete
            ? 'problem-complete'
            : snap.isProblemFailed
              ? 'problem-failed'
              : 'active'
      }`,
    ].join('\n');
  }

  private switchTab(tab: OverlayTab): void {
    const isMachine = tab === 'machine';
    this.machinePanel.style.display = isMachine ? 'flex' : 'none';
    this.debugPanel.style.display = isMachine ? 'none' : 'flex';
    this.machineTabBtn.classList.toggle('is-active', isMachine);
    this.debugTabBtn.classList.toggle('is-active', !isMachine);
  }

  private renderMachineControls(): void {
    const config = this.configManager.getConfig();

    // Operations
    this.opsGrid.replaceChildren();
    for (const op of ALL_OPERATORS) {
      const active = config.operations.includes(op);
      const btn = this.makeButton(
        formatOperatorDisplay(op),
        () => {
          if (this.configManager.toggleOperation(op)) {
            this.setStatus('Updated operations.', false);
            this.onConfigUpdated();
            this.renderMachineControls();
          } else {
            this.setStatus('Keep at least one operation active.', true);
          }
        },
        `to-btn${active ? ' is-active' : ''}`,
      );
      this.opsGrid.appendChild(btn);
    }

    // Missing Slots
    this.slotsGrid.replaceChildren();
    for (const slot of ALL_MISSING_SLOTS) {
      const active = config.missingSlots.includes(slot);
      const btn = this.makeButton(
        SLOT_TITLES[slot],
        () => {
          if (this.configManager.toggleMissingSlot(slot)) {
            this.setStatus('Updated missing equation parts.', false);
            this.onConfigUpdated();
            this.renderMachineControls();
          } else {
            this.setStatus('Keep at least one missing part active.', true);
          }
        },
        `to-btn${active ? ' is-active' : ''}`,
      );
      this.slotsGrid.appendChild(btn);
    }

    // Max Ceiling
    this.ceilingGrid.replaceChildren();
    for (const ceiling of NUMBER_CEILINGS) {
      const active = config.maxCeiling === ceiling;
      const btn = this.makeButton(
        `≤ ${ceiling}`,
        () => {
          this.configManager.setMaxCeiling(ceiling);
          this.setStatus(`Set max number to ${ceiling}.`, false);
          this.onConfigUpdated();
          this.renderMachineControls();
        },
        `to-btn${active ? ' is-active' : ''}`,
      );
      this.ceilingGrid.appendChild(btn);
    }

    // Round Length
    this.roundLenGrid.replaceChildren();
    for (const len of ROUND_LENGTHS) {
      const active = config.roundLength === len;
      const btn = this.makeButton(
        String(len),
        () => {
          this.configManager.setRoundLength(len);
          this.setStatus(`Set round length to ${len} equations.`, false);
          this.onConfigUpdated();
          this.renderMachineControls();
        },
        `to-btn${active ? ' is-active' : ''}`,
      );
      this.roundLenGrid.appendChild(btn);
    }

    // Equation Orientation
    this.orientationGrid.replaceChildren();
    for (const mode of ORIENTATION_MODES) {
      const active = config.orientationMode === mode;
      const btn = this.makeButton(
        ORIENTATION_TITLES[mode],
        () => {
          this.configManager.setOrientationMode(mode);
          this.setStatus(`Set orientation to ${mode}.`, false);
          this.onConfigUpdated();
          this.renderMachineControls();
        },
        `to-btn${active ? ' is-active' : ''}`,
      );
      this.orientationGrid.appendChild(btn);
    }

    this.negativesCheckbox.checked = config.allowNegatives;
    this.lockCheckbox.checked = config.lockMainControls;
  }

  private handleExportJson(): void {
    const json = this.configManager.exportJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'agami-math-machine-config.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    this.setStatus('Exported Math Machine preset JSON.', false);
  }

  private async handleImportFile(): Promise<void> {
    const file = this.importInput.files?.[0];
    this.importInput.value = '';
    if (!file) {
      return;
    }

    try {
      const text = await file.text();
      this.configManager.importJson(text);
      this.renderMachineControls();
      this.onConfigUpdated();
      this.setStatus('Imported Math Machine preset.', false);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to import JSON.';
      this.setStatus(message, true);
    }
  }

  private handleResetDefaults(): void {
    this.configManager.resetDefaults();
    this.renderMachineControls();
    this.onConfigUpdated();
    this.setStatus('Restored default Math Machine settings.', false);
  }

  private populateVoices(): void {
    const currentURI = this.speech.getSettings().voiceURI ?? '';
    const voices = this.speech.getAvailableVoices('');

    this.voiceSelect.replaceChildren();
    const autoOpt = document.createElement('option');
    autoOpt.value = '';
    const best = this.speech.getSelectedVoice();
    autoOpt.textContent = best
      ? `Auto (Best: ${best.name})`
      : 'Auto (Browser Default)';
    this.voiceSelect.appendChild(autoOpt);

    voices.forEach((voice) => {
      const opt = document.createElement('option');
      opt.value = voice.voiceURI;
      opt.textContent = `${voice.name} (${voice.lang})`;
      if (voice.voiceURI === currentURI) {
        opt.selected = true;
      }
      this.voiceSelect.appendChild(opt);
    });
  }

  private setStatus(message: string, isError: boolean): void {
    this.statusMsgEl.textContent = message;
    this.statusMsgEl.classList.toggle('is-error', isError);
  }

  private makeSection(titleText: string): HTMLDivElement {
    const section = document.createElement('div');
    section.className = 'to-section';
    const title = document.createElement('div');
    title.className = 'to-section-title';
    title.textContent = titleText;
    section.appendChild(title);
    return section;
  }

  private makeButton(
    label: string,
    onClick: () => void,
    className = 'to-btn',
  ): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = className;
    btn.textContent = label;
    btn.addEventListener('click', () => {
      onClick();
      btn.blur();
    });
    return btn;
  }

  private makeSliderRow(
    labelText: string,
    min: number,
    max: number,
    step: number,
    initial: number,
    onInput: (val: number) => void,
  ): { row: HTMLDivElement; valueEl: HTMLSpanElement } {
    const row = document.createElement('div');
    row.className = 'to-slider-row';

    const label = document.createElement('span');
    label.className = 'to-slider-label';
    label.textContent = labelText;

    const slider = document.createElement('input');
    slider.type = 'range';
    slider.className = 'to-slider-input';
    slider.min = String(min);
    slider.max = String(max);
    slider.step = String(step);
    slider.value = String(initial);
    slider.addEventListener('input', () => {
      onInput(Number(slider.value));
    });

    const valueEl = document.createElement('span');
    valueEl.className = 'to-slider-val';
    valueEl.textContent = initial.toFixed(2);

    row.append(label, slider, valueEl);
    return { row, valueEl };
  }
}
