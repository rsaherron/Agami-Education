import type { SoundEffects, SpeechService } from '@agami/audio';
import {
  formatEquationString,
  formatEquationToSpeech,
  formatOperandForDisplay,
  formatOperatorDisplay,
  formatSignedNumber,
  isMathOperator,
} from '../curriculum/evaluateEquation';
import type { MathConfigManager } from '../curriculum/mathConfigManager';
import type { MathEngine, MathInputOutcome, ProblemResult } from '../curriculum/mathEngine';
import {
  ALL_OPERATORS,
  NUMBER_CEILINGS,
  type MathMachineConfig,
  type MathOperator,
  type MaxNumberCeiling,
  type MissingSlotKind,
  type OrientationMode,
} from '../curriculum/mathTypes';
import {
  createCompanionRobotSvg,
  createHeaderRobotSvg,
  createMachineCornerAccentSvg,
  createSvgStar,
  createTrophySvg,
  createVictoryRobotSvg,
  type RobotMood,
} from './robotDecorations';

export interface MathViewDeps {
  root: HTMLElement;
  engine: MathEngine;
  configManager: MathConfigManager;
  sound: SoundEffects;
  speech: SpeechService;
  onStateChange: () => void;
  onApplyConfigChange: () => void;
  onGenerateNewRound: () => void;
  onToggleTeacher?: () => void;
  isTeacherOpen?: () => boolean;
  onMuteChange?: (muted: boolean) => void;
}

const STAR_COLORS = ['#ffd166', '#06d6a0', '#38bdf8', '#ff758f', '#a78bfa'];

const SLOT_LABELS: Record<MissingSlotKind, string> = {
  result: '= ?',
  number: '? + N',
  sign: 'op ?',
};

const ORIENTATION_PILL_LABELS: Record<OrientationMode, string> = {
  mixed: '↔↕ Mix',
  horizontal: '↔ Horiz',
  vertical: '↕ Vert',
};

const ORIENTATION_LOCK_LABELS: Record<OrientationMode, string> = {
  mixed: 'Mix',
  horizontal: 'Horiz',
  vertical: 'Vert',
};

export class MathView {
  private readonly engine: MathEngine;
  private readonly configManager: MathConfigManager;
  private readonly sfx: SoundEffects;
  private readonly speech: SpeechService;
  private readonly onStateChange: () => void;
  private readonly onApplyConfigChange: () => void;
  private readonly onGenerateNewRound: () => void;
  private readonly onToggleTeacher?: () => void;
  private readonly isTeacherOpen?: () => boolean;
  private readonly onMuteChange?: (muted: boolean) => void;

  private readonly progressEl: HTMLDivElement;
  private readonly muteBtn: HTMLButtonElement;
  private readonly quickBarEl: HTMLDivElement;
  private readonly cardEl: HTMLElement;
  private readonly cornerLayer: HTMLDivElement;
  private readonly celebrationLayer: HTMLDivElement;

  private tileButtons = new Map<string, HTMLButtonElement>();
  private autoAdvanceTimer: number | null = null;
  private feedbackMessage = '';
  private feedbackKind: 'error' | 'success' | '' = '';
  private robotMood: RobotMood = 'idle';
  private readonly boundKeyDown: (event: KeyboardEvent) => void;

  constructor(deps: MathViewDeps) {
    this.engine = deps.engine;
    this.configManager = deps.configManager;
    this.sfx = deps.sound;
    this.speech = deps.speech;
    this.onStateChange = deps.onStateChange;
    this.onApplyConfigChange = deps.onApplyConfigChange;
    this.onGenerateNewRound = deps.onGenerateNewRound;
    this.onToggleTeacher = deps.onToggleTeacher;
    this.isTeacherOpen = deps.isTeacherOpen;
    this.onMuteChange = deps.onMuteChange;

    const shell = document.createElement('div');
    shell.className = 'mm-shell';

    // Header
    const header = document.createElement('header');
    header.className = 'mm-header';

    const title = document.createElement('h1');
    title.className = 'mm-title';
    const titleText = document.createElement('span');
    titleText.textContent = 'Math Machine';
    title.append(createHeaderRobotSvg(), titleText);

    const headerRight = document.createElement('div');
    headerRight.className = 'mm-header-right';

    this.progressEl = document.createElement('div');
    this.progressEl.className = 'mm-progress-pill';

    this.muteBtn = document.createElement('button');
    this.muteBtn.type = 'button';
    this.muteBtn.className = 'mm-icon-btn';
    this.muteBtn.setAttribute('aria-label', 'Toggle sound');
    this.muteBtn.textContent = this.sfx.isMuted() ? '🔇' : '🔊';
    this.muteBtn.addEventListener('click', () => {
      const muted = this.sfx.toggleMute();
      this.speech.setMuted(muted);
      this.muteBtn.textContent = muted ? '🔇' : '🔊';
      this.onMuteChange?.(muted);
      this.muteBtn.blur();
    });

    const teacherBtn = document.createElement('button');
    teacherBtn.type = 'button';
    teacherBtn.className = 'mm-icon-btn';
    teacherBtn.setAttribute('aria-label', 'Open Teacher Studio');
    teacherBtn.textContent = '⚙️';
    teacherBtn.addEventListener('click', () => {
      this.onToggleTeacher?.();
      teacherBtn.blur();
    });

    headerRight.append(this.progressEl, this.muteBtn, teacherBtn);
    header.append(title, headerRight);

    // Quick-Control Strip
    this.quickBarEl = document.createElement('div');
    this.quickBarEl.className = 'mm-quick-bar';

    // Main Card
    this.cardEl = document.createElement('main');
    this.cardEl.className = 'mm-card';

    this.cornerLayer = document.createElement('div');
    this.cornerLayer.className = 'mm-corner-layer';
    this.cornerLayer.setAttribute('aria-hidden', 'true');
    const topLeftAccent = createMachineCornerAccentSvg();
    topLeftAccent.classList.add('is-top-left');
    const bottomRightAccent = createMachineCornerAccentSvg();
    bottomRightAccent.classList.add('is-bottom-right');
    this.cornerLayer.append(topLeftAccent, bottomRightAccent);

    this.celebrationLayer = document.createElement('div');
    this.celebrationLayer.className = 'mm-celebration-layer';

    // Footer
    const footer = document.createElement('footer');
    footer.className = 'mm-footer';
    footer.textContent =
      'Tap a tile or type answer + Enter  •  Space: Hear Problem  •  ~ Teacher';

    shell.append(header, this.quickBarEl, this.cardEl, footer);
    deps.root.replaceChildren(shell);

    this.boundKeyDown = (event: KeyboardEvent) => this.handleKeyDown(event);
    window.addEventListener('keydown', this.boundKeyDown);

    this.renderQuickBar();
    this.renderState();
  }

  public refreshFromEngine(): void {
    this.cancelAutoAdvance();
    this.celebrationLayer.replaceChildren();
    this.feedbackMessage = '';
    this.feedbackKind = '';
    this.robotMood = 'idle';
    this.renderQuickBar();
    this.renderState();
  }

  public destroy(): void {
    this.cancelAutoAdvance();
    window.removeEventListener('keydown', this.boundKeyDown);
  }

  private renderQuickBar(): void {
    const config = this.configManager.getConfig();
    this.quickBarEl.replaceChildren();

    if (config.lockMainControls) {
      const lockedPill = document.createElement('div');
      lockedPill.className = 'mm-locked-banner';
      const opsText = config.operations.map((op) => formatOperatorDisplay(op)).join(' ');
      const negText = config.allowNegatives ? ' • ± Negatives' : '';
      const orientText = ORIENTATION_LOCK_LABELS[config.orientationMode];
      lockedPill.textContent = `🔒 Teacher Lock: ${opsText}  •  Up to ${config.maxCeiling}  •  ${orientText}${negText}`;
      this.quickBarEl.appendChild(lockedPill);
      return;
    }

    // Operations group
    const opsGroup = document.createElement('div');
    opsGroup.className = 'mm-quick-group';
    opsGroup.setAttribute('role', 'group');
    opsGroup.setAttribute('aria-label', 'Math operations');
    for (const op of ALL_OPERATORS) {
      const active = config.operations.includes(op);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `mm-toggle-pill is-op${active ? ' is-active' : ''}`;
      btn.textContent = formatOperatorDisplay(op);
      btn.setAttribute('aria-pressed', String(active));
      btn.title = `Toggle ${op}`;
      btn.addEventListener('click', () => {
        if (this.configManager.toggleOperation(op)) {
          this.onApplyConfigChange();
        } else {
          this.shakeElement(btn);
        }
        btn.blur();
      });
      opsGroup.appendChild(btn);
    }

    // Missing parts group
    const slotsGroup = document.createElement('div');
    slotsGroup.className = 'mm-quick-group';
    slotsGroup.setAttribute('role', 'group');
    slotsGroup.setAttribute('aria-label', 'Missing equation parts');
    (['result', 'number', 'sign'] as MissingSlotKind[]).forEach((slot) => {
      const active = config.missingSlots.includes(slot);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `mm-toggle-pill${active ? ' is-active' : ''}`;
      btn.textContent = SLOT_LABELS[slot];
      btn.setAttribute('aria-pressed', String(active));
      btn.title =
        slot === 'result'
          ? 'Missing Result (A + B = ?)'
          : slot === 'number'
            ? 'Missing Number (? + B = C)'
            : 'Missing Sign (A ? B = C)';
      btn.addEventListener('click', () => {
        if (this.configManager.toggleMissingSlot(slot)) {
          this.onApplyConfigChange();
        } else {
          this.shakeElement(btn);
        }
        btn.blur();
      });
      slotsGroup.appendChild(btn);
    });

    // Ceiling + Negatives group
    const rangeGroup = document.createElement('div');
    rangeGroup.className = 'mm-quick-group';

    const ceilingSelect = document.createElement('select');
    ceilingSelect.className = 'mm-quick-select';
    ceilingSelect.setAttribute('aria-label', 'Maximum number ceiling');
    for (const cap of NUMBER_CEILINGS) {
      const opt = document.createElement('option');
      opt.value = String(cap);
      opt.textContent = `≤ ${cap.toLocaleString()}`;
      opt.selected = config.maxCeiling === cap;
      ceilingSelect.appendChild(opt);
    }
    ceilingSelect.addEventListener('change', () => {
      const nextCap = Number(ceilingSelect.value) as MaxNumberCeiling;
      this.configManager.setMaxCeiling(nextCap);
      this.onApplyConfigChange();
      ceilingSelect.blur();
    });

    const layoutBtn = document.createElement('button');
    layoutBtn.type = 'button';
    layoutBtn.className = 'mm-toggle-pill is-layout is-active';
    layoutBtn.textContent = ORIENTATION_PILL_LABELS[config.orientationMode];
    layoutBtn.title = 'Cycle equation layout (Mixed / Horizontal / Vertical)';
    layoutBtn.addEventListener('click', () => {
      this.configManager.cycleOrientationMode();
      this.onApplyConfigChange();
      layoutBtn.blur();
    });

    const negBtn = document.createElement('button');
    negBtn.type = 'button';
    negBtn.className = `mm-toggle-pill${config.allowNegatives ? ' is-active is-neg' : ''}`;
    negBtn.textContent = '± Neg';
    negBtn.setAttribute('aria-pressed', String(config.allowNegatives));
    negBtn.title = 'Allow negative numbers';
    negBtn.addEventListener('click', () => {
      this.configManager.toggleAllowNegatives();
      this.onApplyConfigChange();
      negBtn.blur();
    });

    rangeGroup.append(ceilingSelect, layoutBtn, negBtn);
    this.quickBarEl.append(opsGroup, slotsGroup, rangeGroup);
  }

  private renderState(animateSolved = false): void {
    const snap = this.engine.getSnapshot();
    const config = this.configManager.getConfig();

    this.progressEl.textContent = `Problem ${Math.min(
      snap.completedProblems + 1,
      snap.totalProblems,
    )} / ${snap.totalProblems}  •  Score: ${snap.score}`;

    this.tileButtons.clear();
    this.cardEl.classList.toggle(
      'is-problem-complete',
      snap.isProblemComplete && !snap.isRoundComplete,
    );
    this.cardEl.classList.toggle(
      'is-problem-failed',
      snap.isProblemFailed && !snap.isRoundComplete,
    );
    this.cardEl.classList.toggle('is-round-complete', snap.isRoundComplete);

    if (snap.isRoundComplete) {
      this.renderVictoryScreen(
        snap.score,
        snap.totalMistakes,
        snap.totalProblems,
        snap.roundResults,
        config,
      );
      this.onStateChange();
      return;
    }

    const fragment = document.createDocumentFragment();

    // 3-strike indicator (top-left)
    const strikesEl = document.createElement('div');
    strikesEl.className = 'mm-strikes';
    if (snap.isProblemFailed) {
      strikesEl.classList.add('is-failed');
    }
    strikesEl.setAttribute(
      'aria-label',
      `Strikes: ${snap.consecutiveMistakes} of ${snap.maxStrikes}`,
    );
    const strikesLabel = document.createElement('span');
    strikesLabel.className = 'mm-strikes-label';
    strikesLabel.textContent = 'Strikes';
    const strikesDots = document.createElement('span');
    strikesDots.className = 'mm-strikes-dots';
    strikesDots.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < snap.maxStrikes; i += 1) {
      const pip = document.createElement('span');
      pip.className = 'mm-strike-pip';
      if (i < snap.consecutiveMistakes) {
        pip.classList.add('is-active');
      }
      strikesDots.appendChild(pip);
    }
    strikesEl.append(strikesLabel, strikesDots);
    fragment.appendChild(strikesEl);

    // Ceiling / mode badge (top-right)
    const modeBadge = document.createElement('span');
    modeBadge.className = 'mm-mode-badge';
    modeBadge.textContent = config.allowNegatives
      ? `≤ ${config.maxCeiling} • ±`
      : `≤ ${config.maxCeiling}`;
    fragment.appendChild(modeBadge);

    // Companion Robot Stage + Hear Problem button
    const robotStage = document.createElement('div');
    robotStage.className = 'mm-robot-stage';

    const robotWrap = document.createElement('div');
    robotWrap.className = 'mm-robot-wrap';
    robotWrap.appendChild(createCompanionRobotSvg(this.robotMood));

    const promptSide = document.createElement('div');
    promptSide.className = 'mm-prompt-side';

    const promptText = document.createElement('p');
    promptText.className = 'mm-prompt-text';
    promptText.textContent =
      snap.currentProblem.missingPosition === 'operator'
        ? 'Pick the missing sign!'
        : 'Fill in the missing number!';

    const hearBtn = document.createElement('button');
    hearBtn.type = 'button';
    hearBtn.className = 'mm-pill-btn';
    hearBtn.textContent = '🔊 Hear Problem';
    hearBtn.addEventListener('click', () => {
      this.speech.speakText(formatEquationToSpeech(snap.currentProblem));
      hearBtn.blur();
    });

    promptSide.append(promptText, hearBtn);
    robotStage.append(robotWrap, promptSide);
    fragment.appendChild(robotStage);

    // Math Machine Console (horizontal, vertical stacked, or vertical division house)
    const consoleWrap = document.createElement('div');
    consoleWrap.className = 'mm-console-wrap';

    const consoleBox = document.createElement('div');
    consoleBox.className = 'mm-console';

    const p = snap.currentProblem;
    const renderSlot = (
      pos: 'operandA' | 'operator' | 'operandB' | 'result',
      actual: number | MathOperator,
      wrapNegative: boolean,
    ): HTMLDivElement => {
      const el = document.createElement('div');
      const isMissing = p.missingPosition === pos;

      if (!isMissing) {
        el.className = `mm-eq-token ${pos === 'operator' ? 'is-op' : 'is-num'}`;
        el.textContent = isMathOperator(actual)
          ? formatOperatorDisplay(actual)
          : formatOperandForDisplay(actual, wrapNegative);
        return el;
      }

      el.className = 'mm-eq-token is-target';
      if (snap.isProblemComplete && snap.solvedValue !== null) {
        el.classList.add('is-complete');
        const valSpan = document.createElement('span');
        valSpan.className = 'mm-target-val';
        if (animateSolved) {
          valSpan.classList.add('is-pop');
        }
        valSpan.textContent = isMathOperator(snap.solvedValue)
          ? formatOperatorDisplay(snap.solvedValue)
          : formatOperandForDisplay(snap.solvedValue, wrapNegative);
        el.appendChild(valSpan);
      } else if (snap.typedBuffer.length > 0) {
        el.classList.add('is-typing');
        el.textContent = snap.typedBuffer.replace('-', '−');
      } else {
        el.textContent = '?';
      }
      return el;
    };

    if (p.orientation === 'vertical' && p.operator === '÷') {
      consoleBox.classList.add('is-division-house');

      const spacer = document.createElement('span');
      spacer.className = 'mm-v-spacer';
      spacer.setAttribute('aria-hidden', 'true');

      const quotientToken = renderSlot('result', p.result, false);
      quotientToken.classList.add('mm-div-quotient');

      const divisorToken = renderSlot('operandB', p.operandB, false);
      divisorToken.classList.add('mm-div-divisor');

      const houseCell = document.createElement('div');
      houseCell.className = 'mm-div-house-cell';
      houseCell.appendChild(renderSlot('operandA', p.operandA, false));

      consoleBox.append(spacer, quotientToken, divisorToken, houseCell);
    } else if (p.orientation === 'vertical') {
      consoleBox.classList.add('is-vertical');

      const spacerTop = document.createElement('span');
      spacerTop.className = 'mm-v-spacer';
      spacerTop.setAttribute('aria-hidden', 'true');
      const tokenA = renderSlot('operandA', p.operandA, false);
      tokenA.classList.add('mm-v-num');

      const tokenOp = renderSlot('operator', p.operator, false);
      tokenOp.classList.add('mm-v-op');
      const tokenB = renderSlot('operandB', p.operandB, false);
      tokenB.classList.add('mm-v-num');

      const bar = document.createElement('div');
      bar.className = 'mm-v-bar';
      bar.setAttribute('aria-hidden', 'true');

      const spacerBottom = document.createElement('span');
      spacerBottom.className = 'mm-v-spacer';
      spacerBottom.setAttribute('aria-hidden', 'true');
      const tokenResult = renderSlot('result', p.result, false);
      tokenResult.classList.add('mm-v-num');

      consoleBox.append(
        spacerTop,
        tokenA,
        tokenOp,
        tokenB,
        bar,
        spacerBottom,
        tokenResult,
      );
    } else {
      const equalsEl = document.createElement('div');
      equalsEl.className = 'mm-eq-token is-eq';
      equalsEl.textContent = '=';

      consoleBox.append(
        renderSlot('operandA', p.operandA, false),
        renderSlot('operator', p.operator, false),
        renderSlot('operandB', p.operandB, true),
        equalsEl,
        renderSlot('result', p.result, false),
      );
    }
    consoleWrap.appendChild(consoleBox);

    if (
      snap.typedBuffer.length > 0 &&
      !snap.isProblemComplete &&
      !snap.isProblemFailed
    ) {
      const bufferControls = document.createElement('div');
      bufferControls.className = 'mm-buffer-controls';

      const backBtn = document.createElement('button');
      backBtn.type = 'button';
      backBtn.className = 'mm-backspace-btn';
      backBtn.setAttribute('aria-label', 'Backspace');
      backBtn.textContent = '⌫';
      backBtn.addEventListener('click', () => {
        if (this.engine.backspace()) {
          this.robotMood =
            this.engine.getSnapshot().typedBuffer.length > 0 ? 'typing' : 'idle';
          this.feedbackMessage = '';
          this.feedbackKind = '';
          this.renderState();
        }
        backBtn.blur();
      });

      const enterBtn = document.createElement('button');
      enterBtn.type = 'button';
      enterBtn.className = 'mm-submit-btn';
      enterBtn.setAttribute('aria-label', 'Submit typed answer');
      enterBtn.textContent = '↵';
      enterBtn.disabled = snap.typedBuffer === '-';
      enterBtn.addEventListener('click', () => {
        const outcome = this.engine.submitTypedBuffer();
        this.handleInputOutcome(outcome);
        enterBtn.blur();
      });

      bufferControls.append(backBtn, enterBtn);
      consoleWrap.appendChild(bufferControls);
    }

    fragment.appendChild(consoleWrap);

    // Feedback
    const feedbackEl = document.createElement('div');
    feedbackEl.className = 'mm-feedback';
    if (this.feedbackKind === 'error') {
      feedbackEl.classList.add('is-error');
    } else if (this.feedbackKind === 'success') {
      feedbackEl.classList.add('is-success');
    }
    feedbackEl.textContent = this.feedbackMessage;
    fragment.appendChild(feedbackEl);

    // Choice Tiles
    const tilesRow = document.createElement('div');
    tilesRow.className = 'mm-tiles-row';
    const tilesLocked = snap.isProblemComplete || snap.isProblemFailed;

    for (const tile of snap.choices) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mm-tile';
      if (snap.currentProblem.missingPosition === 'operator') {
        btn.classList.add('is-operator');
      }
      btn.textContent = tile.label;
      btn.disabled = tilesLocked;

      if (
        snap.isProblemComplete &&
        snap.solvedValue !== null &&
        tile.value === snap.solvedValue
      ) {
        btn.classList.add('is-chosen');
      }

      if (!tilesLocked) {
        btn.addEventListener('click', () => {
          const outcome = this.engine.submitTile(tile.id);
          this.handleInputOutcome(outcome, tile.id);
          btn.blur();
        });
      }

      this.tileButtons.set(tile.id, btn);
      tilesRow.appendChild(btn);
    }
    fragment.appendChild(tilesRow);

    this.cardEl.replaceChildren(
      this.cornerLayer,
      fragment,
      this.celebrationLayer,
    );
    this.onStateChange();
  }

  private renderVictoryScreen(
    score: number,
    mistakes: number,
    totalProblems: number,
    roundResults: readonly ProblemResult[],
    _config: MathMachineConfig,
  ): void {
    const perfectProblems = roundResults.filter(
      (r) => !r.skipped && r.mistakes === 0,
    );
    const missedProblems = roundResults
      .filter((r) => !r.skipped && r.mistakes > 0)
      .sort((a, b) => b.mistakes - a.mistakes);
    const skippedProblems = roundResults.filter((r) => r.skipped);

    const completedCount = perfectProblems.length + missedProblems.length;
    const accuracyPct =
      completedCount > 0
        ? Math.round((perfectProblems.length / completedCount) * 100)
        : 0;

    const victory = document.createElement('div');
    victory.className = 'mm-victory';

    // 1. Hero header
    const hero = document.createElement('div');
    hero.className = 'mm-victory-header';

    const titleWrap = document.createElement('div');
    titleWrap.className = 'mm-victory-title-wrap';

    const title = document.createElement('h2');
    title.className = 'mm-victory-title';
    title.textContent = 'Round Complete!';

    const subtitle = document.createElement('p');
    subtitle.className = 'mm-victory-subtitle';
    subtitle.textContent =
      accuracyPct === 100 && completedCount > 0
        ? 'Math Machine Master! 🤖'
        : accuracyPct >= 80
          ? 'Awesome Calculating! ⭐'
          : 'Great Practice! 💪';

    titleWrap.append(title, subtitle);
    hero.append(createTrophySvg(), titleWrap, createVictoryRobotSvg());
    victory.appendChild(hero);

    // 2. KPI grid
    const kpis = document.createElement('div');
    kpis.className = 'mm-report-kpis';
    kpis.append(
      this.makeKpiCard('Accuracy', `${accuracyPct}%`, 'is-sky'),
      this.makeKpiCard(
        'Perfect',
        `${perfectProblems.length} / ${completedCount || totalProblems}`,
        'is-mint',
      ),
      this.makeKpiCard(
        'Errors',
        String(mistakes),
        mistakes > 0 ? 'is-coral' : 'is-mint',
      ),
      this.makeKpiCard('Score', String(score), 'is-gold'),
    );
    victory.appendChild(kpis);

    // 3. Visual accuracy bar
    const barWrap = document.createElement('div');
    barWrap.className = 'mm-report-bar-wrap';

    const barTrack = document.createElement('div');
    barTrack.className = 'mm-report-bar';
    const barFill = document.createElement('div');
    barFill.className = 'mm-report-bar-fill';
    barFill.style.width = `${accuracyPct}%`;
    barTrack.appendChild(barFill);

    const barCaption = document.createElement('div');
    barCaption.className = 'mm-report-bar-caption';
    barCaption.textContent =
      completedCount > 0
        ? `${perfectProblems.length} solved first-try • ${missedProblems.length} needed practice`
        : `${totalProblems} equations in round`;

    barWrap.append(barTrack, barCaption);
    victory.appendChild(barWrap);

    // 4. Scrollable equation breakdown
    const sections = document.createElement('div');
    sections.className = 'mm-report-sections';

    if (missedProblems.length > 0) {
      const sectionTitle = document.createElement('h3');
      sectionTitle.className = 'mm-report-section-title is-missed';
      sectionTitle.textContent = `Needs Practice (${missedProblems.length})`;

      const missedList = document.createElement('div');
      missedList.className = 'mm-report-missed-list';

      for (const item of missedProblems) {
        const row = document.createElement('div');
        row.className = 'mm-report-missed-item';

        const eqEl = document.createElement('strong');
        eqEl.className = 'mm-report-eq-text';
        eqEl.textContent = formatEquationString(
          item.problem,
          item.solvedValue ?? undefined,
        );

        const errMeta = document.createElement('div');
        errMeta.className = 'mm-report-err-meta';

        const dots = document.createElement('span');
        dots.className = 'mm-error-dots';
        dots.setAttribute('aria-hidden', 'true');
        const visibleDots = Math.min(item.mistakes, 5);
        for (let i = 0; i < visibleDots; i += 1) {
          const dot = document.createElement('span');
          dot.className = 'mm-error-dot';
          dots.appendChild(dot);
        }
        if (item.mistakes > 5) {
          const overflow = document.createElement('span');
          overflow.className = 'mm-error-overflow';
          overflow.textContent = `+${item.mistakes - 5}`;
          dots.appendChild(overflow);
        }

        const pill = document.createElement('span');
        pill.className = 'mm-error-pill';
        const errorText = `${item.mistakes} ${item.mistakes === 1 ? 'error' : 'errors'}`;
        const retryText =
          item.failures > 0
            ? ` • ${item.failures} ${item.failures === 1 ? 'retry' : 'retries'}`
            : '';
        pill.textContent = `${errorText}${retryText}`;

        errMeta.append(dots, pill);
        row.append(eqEl, errMeta);
        missedList.appendChild(row);
      }

      sections.append(sectionTitle, missedList);
    }

    if (perfectProblems.length > 0) {
      const sectionTitle = document.createElement('h3');
      sectionTitle.className = 'mm-report-section-title is-perfect';
      sectionTitle.textContent = `Solved Perfectly ✨ (${perfectProblems.length})`;

      const grid = document.createElement('div');
      grid.className = 'mm-report-perfect-grid';
      for (const item of perfectProblems) {
        const pill = document.createElement('span');
        pill.className = 'mm-perfect-pill';
        pill.textContent = `${formatEquationString(
          item.problem,
          item.solvedValue ?? undefined,
        )} ✓`;
        grid.appendChild(pill);
      }

      sections.append(sectionTitle, grid);
    }

    if (skippedProblems.length > 0) {
      const sectionTitle = document.createElement('h3');
      sectionTitle.className = 'mm-report-section-title is-skipped';
      sectionTitle.textContent = `Skipped (${skippedProblems.length})`;

      const grid = document.createElement('div');
      grid.className = 'mm-report-perfect-grid';
      for (const item of skippedProblems) {
        const pill = document.createElement('span');
        pill.className = 'mm-skipped-pill';
        const errSuffix =
          item.mistakes > 0
            ? ` (${item.mistakes} ${item.mistakes === 1 ? 'error' : 'errors'})`
            : '';
        pill.textContent = `${formatEquationString(item.problem)}${errSuffix}`;
        grid.appendChild(pill);
      }

      sections.append(sectionTitle, grid);
    }

    if (sections.childElementCount > 0) {
      victory.appendChild(sections);
    }

    // 5. Play Again button
    const playBtn = document.createElement('button');
    playBtn.type = 'button';
    playBtn.className = 'mm-play-again-btn';
    playBtn.textContent = 'Play Again';
    playBtn.addEventListener('click', () => {
      this.speech.cancel();
      this.celebrationLayer.replaceChildren();
      this.onGenerateNewRound();
    });

    victory.appendChild(playBtn);
    this.cardEl.replaceChildren(
      this.cornerLayer,
      victory,
      this.celebrationLayer,
    );
    this.spawnCelebrationBurst(14);
  }

  private makeKpiCard(
    label: string,
    value: string,
    accentClass: 'is-sky' | 'is-mint' | 'is-coral' | 'is-gold',
  ): HTMLDivElement {
    const card = document.createElement('div');
    card.className = `mm-kpi-card ${accentClass}`;

    const valEl = document.createElement('div');
    valEl.className = 'mm-kpi-value';
    valEl.textContent = value;

    const lblEl = document.createElement('div');
    lblEl.className = 'mm-kpi-label';
    lblEl.textContent = label;

    card.append(valEl, lblEl);
    return card;
  }

  private handleKeyDown(event: KeyboardEvent): void {
    if (this.isTeacherOpen?.()) {
      return;
    }
    const target = event.target;
    if (
      target instanceof HTMLInputElement ||
      target instanceof HTMLSelectElement ||
      target instanceof HTMLTextAreaElement
    ) {
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    if (event.key === '`' || event.key === '~') {
      return;
    }

    const snap = this.engine.getSnapshot();

    if (snap.isRoundComplete) {
      if (event.key === 'Enter') {
        this.speech.cancel();
        this.onGenerateNewRound();
      }
      return;
    }

    if (snap.isProblemComplete || snap.isProblemFailed) {
      if (event.key === 'Enter') {
        this.advanceToNextProblem();
      }
      return;
    }

    if (event.key === ' ') {
      event.preventDefault();
      this.speech.speakText(formatEquationToSpeech(snap.currentProblem));
      return;
    }

    if (event.key === 'Backspace') {
      if (this.engine.backspace()) {
        this.robotMood =
          this.engine.getSnapshot().typedBuffer.length > 0 ? 'typing' : 'idle';
        this.feedbackMessage = '';
        this.feedbackKind = '';
        this.renderState();
      }
      return;
    }

    if (event.key === 'Enter') {
      const outcome = this.engine.submitTypedBuffer();
      if (outcome !== 'ignored') {
        this.handleInputOutcome(outcome);
      }
      return;
    }

    const keyRes = this.engine.handleKeyChar(event.key);
    if (keyRes.bufferChanged) {
      this.sfx.playRobotBlip();
      this.robotMood = 'typing';
      this.feedbackMessage = '';
      this.feedbackKind = '';
      this.renderState();
      return;
    }
    if (keyRes.outcome !== 'ignored') {
      this.handleInputOutcome(keyRes.outcome);
    }
  }

  private handleInputOutcome(
    outcome: MathInputOutcome,
    clickedTileId?: string,
  ): void {
    if (outcome === 'ignored') {
      return;
    }

    if (outcome === 'wrong-answer') {
      this.sfx.playWrong();
      this.robotMood = 'oops';
      this.feedbackMessage = 'Not quite — try another answer!';
      this.feedbackKind = 'error';
      this.renderState();
      this.flashMistake();
      if (clickedTileId) {
        const btn = this.tileButtons.get(clickedTileId);
        if (btn) {
          this.shakeElement(btn);
        }
      }
      return;
    }

    if (outcome === 'problem-failed') {
      this.sfx.playWrong();
      this.robotMood = 'oops';
      this.feedbackMessage =
        "3 strikes! We'll try this equation again later 🤖";
      this.feedbackKind = 'error';
      this.renderState();
      this.flashMistake();
      this.cancelAutoAdvance();
      this.autoAdvanceTimer = window.setTimeout(() => {
        this.advanceToNextProblem();
      }, 1350);
      return;
    }

    if (outcome === 'problem-complete') {
      this.sfx.playProblemComplete();
      this.robotMood = 'happy';
      this.feedbackMessage = 'Beep boop — great job! ✨';
      this.feedbackKind = 'success';
      this.renderState(true);
      this.spawnCelebrationBurstAtTarget(10);
      this.cancelAutoAdvance();
      this.autoAdvanceTimer = window.setTimeout(() => {
        this.advanceToNextProblem();
      }, 950);
    }
  }

  private flashMistake(): void {
    this.cardEl.classList.remove('is-mistake');
    void this.cardEl.offsetWidth;
    this.cardEl.classList.add('is-mistake');
  }

  private shakeElement(el: HTMLElement): void {
    el.classList.remove('is-shake');
    void el.offsetWidth;
    el.classList.add('is-shake');
  }

  private spawnCelebrationBurstAtTarget(count: number): void {
    const targetEl = this.cardEl.querySelector('.mm-eq-token.is-target');
    const cardRect = this.cardEl.getBoundingClientRect();
    if (targetEl && cardRect.width > 0 && cardRect.height > 0) {
      const targetRect = targetEl.getBoundingClientRect();
      const ox =
        ((targetRect.left + targetRect.width / 2 - cardRect.left) /
          cardRect.width) *
        100;
      const oy =
        ((targetRect.top + targetRect.height / 2 - cardRect.top) /
          cardRect.height) *
        100;
      this.spawnCelebrationBurst(count, ox, oy, false);
      return;
    }
    this.spawnCelebrationBurst(count);
  }

  private spawnCelebrationBurst(
    count: number,
    originX = 20 + Math.random() * 60,
    originY = 22 + Math.random() * 52,
    clearExisting = true,
  ): void {
    if (clearExisting) {
      this.celebrationLayer.replaceChildren();
    }

    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.3;
      const dist = 48 + Math.random() * 52;
      const tx = Math.round(Math.cos(angle) * dist);
      const ty = Math.round(Math.sin(angle) * dist - 14);
      const star = createSvgStar(
        STAR_COLORS[i % STAR_COLORS.length],
        14 + Math.floor(Math.random() * 10),
      );
      star.classList.add('mm-confetti-star');
      star.style.setProperty('--ox', `${originX.toFixed(1)}%`);
      star.style.setProperty('--oy', `${originY.toFixed(1)}%`);
      star.style.setProperty('--tx', `${tx}px`);
      star.style.setProperty('--ty', `${ty}px`);
      star.style.animationDelay = `${(i * 18).toFixed(0)}ms`;
      this.celebrationLayer.appendChild(star);
    }
  }

  private advanceToNextProblem(): void {
    this.cancelAutoAdvance();
    this.celebrationLayer.replaceChildren();
    this.feedbackMessage = '';
    this.feedbackKind = '';
    this.robotMood = 'idle';
    const moved = this.engine.advanceToNextProblem();
    if (moved) {
      const snap = this.engine.getSnapshot();
      if (snap.isRoundComplete) {
        this.sfx.playRoundComplete();
      }
      this.renderState();
    }
  }

  private cancelAutoAdvance(): void {
    if (this.autoAdvanceTimer !== null) {
      window.clearTimeout(this.autoAdvanceTimer);
      this.autoAdvanceTimer = null;
    }
  }

  // Keep formatSignedNumber referenced cleanly for any future inline formatting helpers
  protected formatValue(val: number | MathOperator): string {
    return isMathOperator(val)
      ? formatOperatorDisplay(val)
      : formatSignedNumber(val);
  }
}
