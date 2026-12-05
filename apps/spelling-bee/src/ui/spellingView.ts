import type { SoundEffects, SpeechService } from '@agami/audio';
import {
  ROUND_LENGTH_OPTIONS,
  type InputOutcome,
  type RoundLength,
  type SpellingEngine,
  type WordResult,
} from '../curriculum/spellingEngine';
import type { DifficultyTier } from '../curriculum/wordList';
import { ALL_DIFFICULTIES } from '../curriculum/wordManager';
import {
  createCompanionBeeSvg,
  createHeaderBeeSvg,
  createHoneycombAccentSvg,
  createVictoryBeeSvg,
  type BeeMood,
} from './beeDecorations';

export interface SpellingViewDeps {
  root: HTMLElement;
  engine: SpellingEngine;
  sound: SoundEffects;
  speech: SpeechService;
  onStateChange: () => void;
  onToggleTeacher?: () => void;
  isTeacherOpen?: () => boolean;
  onMuteChange?: (muted: boolean) => void;
  onRoundLengthChange?: (length: RoundLength) => void;
  getEnabledTiers?: () => DifficultyTier[];
  onToggleTier?: (tier: DifficultyTier) => boolean;
}

const STAR_COLORS = ['#ffd166', '#06d6a0', '#38bdf8', '#ff758f', '#a78bfa'];

const TIER_LABELS: Record<DifficultyTier, string> = {
  easy: 'Easy',
  medium: 'Medium',
  hard: 'Hard',
};

function createSvgStar(color: string, size: number): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('aria-hidden', 'true');

  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute(
    'd',
    'M12 2l2.9 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l7.1-1.01L12 2z',
  );
  path.setAttribute('fill', color);
  svg.appendChild(path);
  return svg;
}

function createTrophySvg(): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 64 64');
  svg.setAttribute('class', 'sq-victory-trophy');
  svg.setAttribute('aria-hidden', 'true');

  svg.innerHTML = [
    '<path d="M18 12h28v16c0 8.8-6.3 16-14 16s-14-7.2-14-16V12z" fill="#ffd166" stroke="#f59e0b" stroke-width="2.5"/>',
    '<path d="M18 16h-7c0 9 3.5 14 7 15M46 16h7c0 9-3.5 14-7 15" fill="none" stroke="#f59e0b" stroke-width="3" stroke-linecap="round"/>',
    '<rect x="28" y="44" width="8" height="8" rx="2" fill="#f59e0b"/>',
    '<rect x="20" y="52" width="24" height="6" rx="3" fill="#ffd166" stroke="#f59e0b" stroke-width="2"/>',
    '<path d="M32 19l2.2 4.5 5 .7-3.6 3.5.9 5-4.5-2.3-4.5 2.3.9-5-3.6-3.5 5-.7z" fill="#fffbeb"/>',
  ].join('');
  return svg;
}

export class SpellingView {
  private readonly engine: SpellingEngine;
  private readonly sfx: SoundEffects;
  private readonly speech: SpeechService;
  private readonly onStateChange: () => void;
  private readonly onToggleTeacher?: () => void;
  private readonly isTeacherOpen?: () => boolean;
  private readonly onMuteChange?: (muted: boolean) => void;
  private readonly onRoundLengthChange?: (length: RoundLength) => void;
  private readonly getEnabledTiers?: () => DifficultyTier[];
  private readonly onToggleTier?: (tier: DifficultyTier) => boolean;

  private readonly progressEl: HTMLDivElement;
  private readonly roundSelect: HTMLSelectElement;
  private readonly muteBtn: HTMLButtonElement;
  private readonly quickBarEl: HTMLDivElement;
  private readonly cardEl: HTMLElement;
  private readonly honeycombLayer: HTMLDivElement;
  private readonly celebrationLayer: HTMLDivElement;

  private tileButtons = new Map<string, HTMLButtonElement>();
  private beeBtnEl: HTMLButtonElement | null = null;
  private hearWordBtn: HTMLButtonElement | null = null;
  private beeMood: BeeMood = 'idle';
  private beeMoodTimer: number | null = null;
  private isSpeaking = false;
  private autoAdvanceTimer: number | null = null;
  private pendingAutoSpeak = false;
  private awaitingFirstGesture = false;
  private initialAutoSpeakSucceeded = false;
  private initialVoiceUnsub: (() => void) | null = null;
  private initialSpeakTimer: number | null = null;
  private firstGestureAttached = false;
  private feedbackMessage = '';
  private feedbackKind: 'error' | 'success' | '' = '';
  private readonly boundKeyDown: (event: KeyboardEvent) => void;
  private readonly boundFirstGesture: (event: Event) => void;

  constructor(deps: SpellingViewDeps) {
    this.engine = deps.engine;
    this.sfx = deps.sound;
    this.speech = deps.speech;
    this.onStateChange = deps.onStateChange;
    this.onToggleTeacher = deps.onToggleTeacher;
    this.isTeacherOpen = deps.isTeacherOpen;
    this.onMuteChange = deps.onMuteChange;
    this.onRoundLengthChange = deps.onRoundLengthChange;
    this.getEnabledTiers = deps.getEnabledTiers;
    this.onToggleTier = deps.onToggleTier;

    const shell = document.createElement('div');
    shell.className = 'sq-shell';

    // Header
    const header = document.createElement('header');
    header.className = 'sq-header';

    const title = document.createElement('h1');
    title.className = 'sq-title';
    const titleText = document.createElement('span');
    titleText.textContent = 'Spelling Bee';
    title.append(createHeaderBeeSvg(), titleText);

    const headerRight = document.createElement('div');
    headerRight.className = 'sq-header-right';

    this.progressEl = document.createElement('div');
    this.progressEl.className = 'sq-progress-pill';

    this.roundSelect = document.createElement('select');
    this.roundSelect.className = 'sq-round-select';
    this.roundSelect.setAttribute('aria-label', 'Words per round');
    this.roundSelect.title = 'Words per round';
    for (const option of ROUND_LENGTH_OPTIONS) {
      const optEl = document.createElement('option');
      optEl.value = String(option);
      optEl.textContent = option === 'all' ? 'All words' : `${option} words`;
      this.roundSelect.appendChild(optEl);
    }
    this.roundSelect.value = String(this.engine.getRoundLength());
    this.roundSelect.addEventListener('change', () => {
      const raw = this.roundSelect.value;
      const nextLength: RoundLength =
        raw === 'all' ? 'all' : (Number(raw) as RoundLength);
      this.roundSelect.blur();
      if (this.onRoundLengthChange) {
        this.onRoundLengthChange(nextLength);
      } else {
        this.speech.cancel();
        this.engine.setRoundLength(nextLength);
        this.refreshFromEngine();
      }
    });

    this.muteBtn = document.createElement('button');
    this.muteBtn.type = 'button';
    this.muteBtn.className = 'sq-icon-btn sq-mute-btn';
    this.syncMuteButton(this.sfx.isMuted());
    this.muteBtn.addEventListener('click', () => {
      this.cancelInitialAutoSpeakWait();
      const muted = this.sfx.toggleMute();
      this.speech.setMuted(muted);
      this.syncMuteButton(muted);
      if (muted) {
        this.clearFirstGestureWait();
        this.isSpeaking = false;
        if (this.beeMood === 'listening') {
          this.setBeeMood('idle');
        }
      }
      this.onMuteChange?.(muted);
      this.muteBtn.blur();
    });

    const teacherBtn = document.createElement('button');
    teacherBtn.type = 'button';
    teacherBtn.className = 'sq-icon-btn sq-teacher-btn';
    teacherBtn.setAttribute('aria-label', 'Open Teacher Studio');
    teacherBtn.textContent = '⚙️';
    teacherBtn.addEventListener('click', () => {
      this.onToggleTeacher?.();
      teacherBtn.blur();
    });

    headerRight.append(this.progressEl, this.roundSelect, this.muteBtn, teacherBtn);
    header.append(title, headerRight);

    // Quick-Switch Difficulty Bar
    this.quickBarEl = document.createElement('div');
    this.quickBarEl.className = 'sq-quick-bar';

    // Main Card
    this.cardEl = document.createElement('main');
    this.cardEl.className = 'sq-card';

    this.honeycombLayer = document.createElement('div');
    this.honeycombLayer.className = 'sq-honeycomb-layer';
    this.honeycombLayer.setAttribute('aria-hidden', 'true');
    const topLeftComb = createHoneycombAccentSvg();
    topLeftComb.classList.add('is-top-left');
    const bottomRightComb = createHoneycombAccentSvg();
    bottomRightComb.classList.add('is-bottom-right');
    this.honeycombLayer.append(topLeftComb, bottomRightComb);

    this.celebrationLayer = document.createElement('div');
    this.celebrationLayer.className = 'sq-celebration-layer';

    // Footer
    const footer = document.createElement('footer');
    footer.className = 'sq-footer';
    footer.textContent =
      'Type or tap letters  •  Space: Hear Word  •  Shift+Space: Hear Sentence  •  ~ Teacher';

    shell.append(header, this.quickBarEl, this.cardEl, footer);
    deps.root.replaceChildren(shell);

    this.boundKeyDown = (event: KeyboardEvent) => this.handleKeyDown(event);
    this.boundFirstGesture = (event: Event) => this.handleFirstGesture(event);
    window.addEventListener('keydown', this.boundKeyDown);

    this.renderQuickBar();
    this.renderState();
    this.scheduleInitialAutoSpeak();
  }

  public refreshFromEngine(): void {
    this.cancelAutoAdvance();
    this.cancelInitialAutoSpeakWait();
    this.clearFirstGestureWait();
    this.clearBeeMoodTimer();
    this.isSpeaking = false;
    this.beeMood = 'idle';
    this.celebrationLayer.replaceChildren();
    this.feedbackMessage = '';
    this.feedbackKind = '';
    this.renderQuickBar();
    this.renderState();
    if (this.isTeacherOpen?.()) {
      this.pendingAutoSpeak = true;
    } else {
      this.autoSpeakCurrentWord();
    }
  }

  public onTeacherClosed(): void {
    if (this.pendingAutoSpeak) {
      this.pendingAutoSpeak = false;
      this.autoSpeakCurrentWord();
    }
  }

  public destroy(): void {
    this.cancelAutoAdvance();
    this.clearBeeMoodTimer();
    this.cancelInitialAutoSpeakWait();
    this.removeFirstGestureListeners();
    window.removeEventListener('keydown', this.boundKeyDown);
  }

  private renderQuickBar(): void {
    const enabledTiers =
      this.getEnabledTiers?.() ?? this.engine.getAllowedTiers();
    this.quickBarEl.replaceChildren();

    const label = document.createElement('span');
    label.className = 'sq-quick-label';
    label.textContent = 'Levels';

    const group = document.createElement('div');
    group.className = 'sq-quick-group';
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', 'Difficulty levels');

    for (const tier of ALL_DIFFICULTIES) {
      const active = enabledTiers.includes(tier);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `sq-tier-pill is-${tier}${active ? ' is-active' : ''}`;
      btn.textContent = TIER_LABELS[tier];
      btn.setAttribute('aria-pressed', String(active));
      btn.title = active
        ? `Hide ${TIER_LABELS[tier]} words`
        : `Include ${TIER_LABELS[tier]} words`;
      btn.addEventListener('click', () => {
        if (this.onToggleTier) {
          const ok = this.onToggleTier(tier);
          if (!ok) {
            this.shakeElement(btn);
          }
        }
        btn.blur();
      });
      group.appendChild(btn);
    }

    this.quickBarEl.append(label, group);
  }

  private renderState(animateLastSlot = false): void {
    const snap = this.engine.getSnapshot();
    this.progressEl.textContent = `Word ${Math.min(snap.completedWords + 1, snap.totalWords)} / ${snap.totalWords}  •  Score: ${snap.score}`;
    this.roundSelect.value = String(snap.roundLength);

    this.tileButtons.clear();
    this.beeBtnEl = null;
    this.hearWordBtn = null;
    this.cardEl.classList.toggle('is-word-complete', snap.isWordComplete && !snap.isRoundComplete);
    this.cardEl.classList.toggle('is-word-failed', snap.isWordFailed && !snap.isRoundComplete);
    this.cardEl.classList.toggle('is-round-complete', snap.isRoundComplete);

    if (snap.isRoundComplete) {
      this.renderVictoryScreen(
        snap.score,
        snap.totalMistakes,
        snap.totalWords,
        snap.roundResults,
        snap.allowedTiers,
      );
      this.onStateChange();
      return;
    }

    const fragment = document.createDocumentFragment();

    // 3-strike indicator (top-left of card)
    const strikesEl = document.createElement('div');
    strikesEl.className = 'sq-strikes';
    if (snap.isWordFailed) {
      strikesEl.classList.add('is-failed');
    }
    strikesEl.setAttribute(
      'aria-label',
      `Strikes: ${snap.consecutiveMistakes} of ${snap.maxStrikes}`,
    );
    const strikesLabel = document.createElement('span');
    strikesLabel.className = 'sq-strikes-label';
    strikesLabel.textContent = 'Strikes';
    const strikesDots = document.createElement('span');
    strikesDots.className = 'sq-strikes-dots';
    strikesDots.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < snap.maxStrikes; i += 1) {
      const pip = document.createElement('span');
      pip.className = 'sq-strike-pip';
      if (i < snap.consecutiveMistakes) {
        pip.classList.add('is-active');
      }
      strikesDots.appendChild(pip);
    }
    strikesEl.append(strikesLabel, strikesDots);
    fragment.appendChild(strikesEl);

    const tierBadge = document.createElement('span');
    tierBadge.className = 'sq-tier-badge';
    tierBadge.dataset.tier = snap.currentEntry.difficulty;
    tierBadge.textContent = snap.currentEntry.difficulty;
    fragment.appendChild(tierBadge);

    // Companion Bee Mascot + Word Emoji Stage
    const mascotStage = document.createElement('div');
    mascotStage.className = 'sq-mascot-stage';

    const beeBtn = document.createElement('button');
    beeBtn.type = 'button';
    beeBtn.className = 'sq-bee-btn';
    beeBtn.setAttribute('aria-label', 'Hear word');
    beeBtn.title = 'Tap bee to hear the word';
    beeBtn.appendChild(createCompanionBeeSvg(this.beeMood));
    beeBtn.addEventListener('click', () => {
      this.speakCurrentWord(true);
      beeBtn.blur();
    });
    this.beeBtnEl = beeBtn;

    const visual = document.createElement('div');
    visual.className = 'sq-visual';
    visual.textContent = snap.currentEntry.emoji;

    mascotStage.append(beeBtn, visual);
    fragment.appendChild(mascotStage);

    const hintText = snap.currentEntry.hint.trim();
    if (hintText) {
      const hint = document.createElement('p');
      hint.className = 'sq-hint';
      hint.textContent = hintText;
      fragment.appendChild(hint);
    }

    const audioRow = document.createElement('div');
    audioRow.className = 'sq-audio-row';

    const hearWordBtn = this.makePillButton('🔊', 'Hear Word', () => {
      this.speakCurrentWord(true);
    });
    hearWordBtn.classList.add('sq-hear-word-btn');
    this.hearWordBtn = hearWordBtn;
    this.syncHearWordAttention();

    const hearSentenceBtn = this.makePillButton('📖', 'Hear Sentence', () => {
      this.speakCurrentSentenceOrWord(true);
    });
    hearSentenceBtn.classList.add('sq-hear-sentence-btn');
    audioRow.append(hearWordBtn, hearSentenceBtn);
    fragment.appendChild(audioRow);

    // Letter slots + Backspace button
    const slotsRow = document.createElement('div');
    slotsRow.className = 'sq-slots-row';
    const word = snap.currentEntry.word;

    for (let i = 0; i < word.length; i += 1) {
      const slot = document.createElement('div');
      slot.className = 'sq-slot';
      const isFilled = i < snap.typedLetters.length;
      const isCurrent =
        i === snap.typedLetters.length &&
        !snap.isWordComplete &&
        !snap.isWordFailed;

      if (snap.isWordComplete) {
        slot.classList.add('is-complete');
      } else if (isFilled) {
        slot.classList.add('is-filled');
      } else if (isCurrent) {
        slot.classList.add('is-current');
      }

      if (isFilled) {
        const charSpan = document.createElement('span');
        charSpan.className = 'sq-slot-char';
        if (animateLastSlot && i === snap.typedLetters.length - 1) {
          charSpan.classList.add('is-pop');
        }
        charSpan.textContent = snap.typedLetters[i].toUpperCase();
        slot.appendChild(charSpan);
      }

      slotsRow.appendChild(slot);
    }

    const backspaceBtn = document.createElement('button');
    backspaceBtn.type = 'button';
    backspaceBtn.className = 'sq-backspace-btn';
    backspaceBtn.setAttribute('aria-label', 'Backspace');
    backspaceBtn.textContent = '⌫';
    backspaceBtn.disabled =
      snap.isWordComplete || snap.isWordFailed || snap.typedLetters.length === 0;
    backspaceBtn.addEventListener('click', () => {
      if (this.engine.backspace()) {
        this.feedbackMessage = '';
        this.feedbackKind = '';
        this.renderState();
      }
      backspaceBtn.blur();
    });
    slotsRow.appendChild(backspaceBtn);
    fragment.appendChild(slotsRow);

    // Feedback
    const feedbackEl = document.createElement('div');
    feedbackEl.className = 'sq-feedback';
    if (this.feedbackKind === 'error') {
      feedbackEl.classList.add('is-error');
    } else if (this.feedbackKind === 'success') {
      feedbackEl.classList.add('is-success');
    }
    feedbackEl.textContent = this.feedbackMessage;
    fragment.appendChild(feedbackEl);

    // Letter Tiles
    const tilesRow = document.createElement('div');
    tilesRow.className = 'sq-tiles-row';
    const tilesLocked = snap.isWordComplete || snap.isWordFailed;
    for (const tile of snap.tiles) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sq-tile';
      btn.textContent = tile.letter.toUpperCase();
      btn.disabled = tile.used || tilesLocked;
      if (tile.used) {
        btn.classList.add('is-used');
      } else if (!tilesLocked) {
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
      this.honeycombLayer,
      fragment,
      this.celebrationLayer,
    );
    this.onStateChange();
  }

  private renderVictoryScreen(
    score: number,
    mistakes: number,
    totalWords: number,
    roundResults: readonly WordResult[],
    allowedTiers: readonly DifficultyTier[],
  ): void {
    const perfectWords = roundResults.filter((r) => !r.skipped && r.mistakes === 0);
    const missedWords = roundResults
      .filter((r) => !r.skipped && r.mistakes > 0)
      .sort((a, b) => b.mistakes - a.mistakes);
    const skippedWords = roundResults.filter((r) => r.skipped);

    const completedCount = perfectWords.length + missedWords.length;
    const accuracyPct =
      completedCount > 0
        ? Math.round((perfectWords.length / completedCount) * 100)
        : 0;

    const victory = document.createElement('div');
    victory.className = 'sq-victory';

    // 1. Compact hero header
    const hero = document.createElement('div');
    hero.className = 'sq-victory-header';

    const titleWrap = document.createElement('div');
    titleWrap.className = 'sq-victory-title-wrap';

    const title = document.createElement('h2');
    title.className = 'sq-victory-title';
    title.textContent = 'Round Complete!';

    const subtitle = document.createElement('p');
    subtitle.className = 'sq-victory-subtitle';
    subtitle.textContent =
      accuracyPct === 100 && completedCount > 0
        ? 'Flawless Spelling Star! 🌟'
        : accuracyPct >= 80
          ? 'Awesome Work! ⭐'
          : 'Great Practice! 💪';

    titleWrap.append(title, subtitle);
    hero.append(createTrophySvg(), titleWrap, createVictoryBeeSvg());
    victory.appendChild(hero);

    // 1b. Categories Allowed note
    const categoriesBar = document.createElement('div');
    categoriesBar.className = 'sq-report-categories';
    const categoriesLabel = document.createElement('span');
    categoriesLabel.className = 'sq-report-categories-label';
    categoriesLabel.textContent = 'Categories Allowed:';
    categoriesBar.appendChild(categoriesLabel);

    const tiersToShow =
      allowedTiers.length > 0 ? allowedTiers : ALL_DIFFICULTIES;
    for (const tier of tiersToShow) {
      const pill = document.createElement('span');
      pill.className = 'sq-report-tier-pill';
      pill.dataset.tier = tier;
      pill.textContent = TIER_LABELS[tier];
      categoriesBar.appendChild(pill);
    }
    if (tiersToShow.length === ALL_DIFFICULTIES.length) {
      const allNote = document.createElement('span');
      allNote.className = 'sq-report-categories-note';
      allNote.textContent = '(All Levels)';
      categoriesBar.appendChild(allNote);
    }
    victory.appendChild(categoriesBar);

    // 2. KPI summary grid
    const kpis = document.createElement('div');
    kpis.className = 'sq-report-kpis';
    kpis.append(
      this.makeKpiCard('Accuracy', `${accuracyPct}%`, 'is-sky'),
      this.makeKpiCard(
        'Perfect',
        `${perfectWords.length} / ${completedCount || totalWords}`,
        'is-mint',
      ),
      this.makeKpiCard('Errors', String(mistakes), mistakes > 0 ? 'is-coral' : 'is-mint'),
      this.makeKpiCard('Score', String(score), 'is-gold'),
    );
    victory.appendChild(kpis);

    // 3. Visual accuracy bar
    const barWrap = document.createElement('div');
    barWrap.className = 'sq-report-bar-wrap';

    const barTrack = document.createElement('div');
    barTrack.className = 'sq-report-bar';
    const barFill = document.createElement('div');
    barFill.className = 'sq-report-bar-fill';
    barFill.style.width = `${accuracyPct}%`;
    barTrack.appendChild(barFill);

    const barCaption = document.createElement('div');
    barCaption.className = 'sq-report-bar-caption';
    barCaption.textContent =
      completedCount > 0
        ? `${perfectWords.length} perfect first-try • ${missedWords.length} needed practice`
        : `${totalWords} words in round`;

    barWrap.append(barTrack, barCaption);
    victory.appendChild(barWrap);

    // 4. Scrollable word-by-word breakdown
    const sections = document.createElement('div');
    sections.className = 'sq-report-sections';

    if (missedWords.length > 0) {
      const sectionTitle = document.createElement('h3');
      sectionTitle.className = 'sq-report-section-title is-missed';
      sectionTitle.textContent = `Needs Practice (${missedWords.length})`;

      const missedList = document.createElement('div');
      missedList.className = 'sq-report-missed-list';

      for (const item of missedWords) {
        const row = document.createElement('div');
        row.className = 'sq-report-missed-item';

        const wordInfo = document.createElement('div');
        wordInfo.className = 'sq-report-word-info';
        const emojiEl = document.createElement('span');
        emojiEl.className = 'sq-report-word-emoji';
        emojiEl.textContent = item.entry.emoji;
        const wordEl = document.createElement('strong');
        wordEl.className = 'sq-report-word-text';
        wordEl.textContent = item.entry.word;
        wordInfo.append(emojiEl, wordEl);

        const errMeta = document.createElement('div');
        errMeta.className = 'sq-report-err-meta';

        const dots = document.createElement('span');
        dots.className = 'sq-error-dots';
        dots.setAttribute('aria-hidden', 'true');
        const visibleDots = Math.min(item.mistakes, 5);
        for (let i = 0; i < visibleDots; i += 1) {
          const dot = document.createElement('span');
          dot.className = 'sq-error-dot';
          dots.appendChild(dot);
        }
        if (item.mistakes > 5) {
          const overflow = document.createElement('span');
          overflow.className = 'sq-error-overflow';
          overflow.textContent = `+${item.mistakes - 5}`;
          dots.appendChild(overflow);
        }

        const pill = document.createElement('span');
        pill.className = 'sq-error-pill';
        const errorText = `${item.mistakes} ${item.mistakes === 1 ? 'error' : 'errors'}`;
        const retryText =
          item.failures > 0
            ? ` • ${item.failures} ${item.failures === 1 ? 'retry' : 'retries'}`
            : '';
        pill.textContent = `${errorText}${retryText}`;

        errMeta.append(dots, pill);
        row.append(wordInfo, errMeta);
        missedList.appendChild(row);
      }

      sections.append(sectionTitle, missedList);
    }

    if (perfectWords.length > 0) {
      const sectionTitle = document.createElement('h3');
      sectionTitle.className = 'sq-report-section-title is-perfect';
      sectionTitle.textContent = `Spelled Perfectly ✨ (${perfectWords.length})`;

      const grid = document.createElement('div');
      grid.className = 'sq-report-perfect-grid';
      for (const item of perfectWords) {
        const pill = document.createElement('span');
        pill.className = 'sq-perfect-pill';
        pill.textContent = `${item.entry.emoji} ${item.entry.word} ✓`;
        grid.appendChild(pill);
      }

      sections.append(sectionTitle, grid);
    }

    if (skippedWords.length > 0) {
      const sectionTitle = document.createElement('h3');
      sectionTitle.className = 'sq-report-section-title is-skipped';
      sectionTitle.textContent = `Skipped (${skippedWords.length})`;

      const grid = document.createElement('div');
      grid.className = 'sq-report-perfect-grid';
      for (const item of skippedWords) {
        const pill = document.createElement('span');
        pill.className = 'sq-skipped-pill';
        const errSuffix =
          item.mistakes > 0
            ? ` (${item.mistakes} ${item.mistakes === 1 ? 'error' : 'errors'})`
            : '';
        pill.textContent = `${item.entry.emoji} ${item.entry.word}${errSuffix}`;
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
    playBtn.className = 'sq-play-again-btn';
    playBtn.textContent = 'Play Again';
    playBtn.addEventListener('click', () => {
      this.speech.cancel();
      this.isSpeaking = false;
      this.clearBeeMoodTimer();
      this.beeMood = 'idle';
      this.celebrationLayer.replaceChildren();
      this.engine.reset();
      this.feedbackMessage = '';
      this.feedbackKind = '';
      this.renderState();
      this.autoSpeakCurrentWord();
    });

    victory.appendChild(playBtn);
    this.cardEl.replaceChildren(
      this.honeycombLayer,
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
    card.className = `sq-kpi-card ${accentClass}`;

    const valEl = document.createElement('div');
    valEl.className = 'sq-kpi-value';
    valEl.textContent = value;

    const lblEl = document.createElement('div');
    lblEl.className = 'sq-kpi-label';
    lblEl.textContent = label;

    card.append(valEl, lblEl);
    return card;
  }

  private makePillButton(
    icon: string,
    label: string,
    onClick: () => void,
  ): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sq-pill-btn';
    btn.textContent = `${icon} ${label}`;
    btn.addEventListener('click', () => {
      onClick();
      btn.blur();
    });
    return btn;
  }

  private syncMuteButton(muted: boolean): void {
    this.muteBtn.textContent = muted ? '🔇' : '🔊';
    this.muteBtn.setAttribute(
      'aria-label',
      muted ? 'Unmute auto-play and sound effects' : 'Mute auto-play and sound effects',
    );
    this.muteBtn.title = muted
      ? 'Auto-play & SFX muted (speaker buttons still play)'
      : 'Mute auto-play & sound effects';
  }

  private scheduleInitialAutoSpeak(): void {
    if (!this.speech.isSupported() || this.speech.isMuted()) {
      return;
    }
    if (this.isTeacherOpen?.()) {
      this.pendingAutoSpeak = true;
      return;
    }
    if (this.speech.getAvailableVoices().length > 0) {
      this.autoSpeakCurrentWord(true);
      return;
    }

    let fired = false;
    const trigger = (): void => {
      if (fired) {
        return;
      }
      fired = true;
      this.cancelInitialAutoSpeakWait();
      this.autoSpeakCurrentWord(true);
    };

    this.initialVoiceUnsub = this.speech.onVoicesChanged(() => {
      if (this.speech.getAvailableVoices().length > 0) {
        trigger();
      }
    });
    this.initialSpeakTimer = window.setTimeout(() => {
      trigger();
    }, 250);
  }

  private cancelInitialAutoSpeakWait(): void {
    if (this.initialVoiceUnsub) {
      this.initialVoiceUnsub();
      this.initialVoiceUnsub = null;
    }
    if (this.initialSpeakTimer !== null) {
      window.clearTimeout(this.initialSpeakTimer);
      this.initialSpeakTimer = null;
    }
  }

  private armFirstGestureFallback(): void {
    if (this.initialAutoSpeakSucceeded || this.speech.isMuted() || !this.speech.isSupported()) {
      return;
    }
    this.awaitingFirstGesture = true;
    if (!this.firstGestureAttached) {
      this.firstGestureAttached = true;
      window.addEventListener('pointerdown', this.boundFirstGesture, true);
      window.addEventListener('keydown', this.boundFirstGesture, true);
    }
    this.syncHearWordAttention();
  }

  private clearFirstGestureWait(): void {
    this.awaitingFirstGesture = false;
    this.removeFirstGestureListeners();
    this.syncHearWordAttention();
  }

  private removeFirstGestureListeners(): void {
    if (this.firstGestureAttached) {
      this.firstGestureAttached = false;
      window.removeEventListener('pointerdown', this.boundFirstGesture, true);
      window.removeEventListener('keydown', this.boundFirstGesture, true);
    }
  }

  private handleFirstGesture(event: Event): void {
    if (!this.awaitingFirstGesture) {
      this.removeFirstGestureListeners();
      return;
    }
    if (event instanceof KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }
      if (
        event.key === 'Shift' ||
        event.key === 'Control' ||
        event.key === 'Alt' ||
        event.key === 'Meta'
      ) {
        return;
      }
      this.clearFirstGestureWait();
      if (
        event.key === ' ' ||
        event.key === '`' ||
        event.key === '~' ||
        this.isTeacherOpen?.()
      ) {
        return;
      }
      this.autoSpeakCurrentWord();
      return;
    }

    const target = event.target instanceof Element ? event.target : null;
    if (
      target?.closest(
        '.sq-mute-btn, .sq-teacher-btn, .sq-hear-word-btn, .sq-hear-sentence-btn, .sq-bee-btn, .sq-tier-pill, .sq-round-select, #teacher-overlay-backdrop',
      )
    ) {
      this.clearFirstGestureWait();
      return;
    }
    this.clearFirstGestureWait();
    if (!this.isTeacherOpen?.()) {
      this.autoSpeakCurrentWord();
    }
  }

  private shouldPulseHearWord(): boolean {
    const snap = this.engine.getSnapshot();
    return (
      this.awaitingFirstGesture &&
      !this.speech.isMuted() &&
      this.speech.isSupported() &&
      snap.completedWords === 0 &&
      snap.wordIndex === 0 &&
      !snap.isRoundComplete &&
      !snap.isWordComplete &&
      !snap.isWordFailed
    );
  }

  private syncHearWordAttention(): void {
    if (!this.hearWordBtn) {
      return;
    }
    this.hearWordBtn.classList.toggle('is-attention', this.shouldPulseHearWord());
  }

  private makeSpeechCallbacks(isInitial = false): {
    onStart: () => void;
    onEnd: () => void;
    onError: () => void;
  } {
    return {
      onStart: () => {
        this.initialAutoSpeakSucceeded = true;
        this.clearFirstGestureWait();
        this.isSpeaking = true;
        const snap = this.engine.getSnapshot();
        if (!snap.isRoundComplete && !snap.isWordComplete && !snap.isWordFailed) {
          this.setBeeMood('listening');
        }
      },
      onEnd: () => {
        this.isSpeaking = false;
        if (this.beeMood === 'listening') {
          this.setBeeMood('idle');
        }
      },
      onError: () => {
        this.isSpeaking = false;
        if (this.beeMood === 'listening') {
          this.setBeeMood('idle');
        }
        if (
          isInitial &&
          !this.initialAutoSpeakSucceeded &&
          !this.speech.isMuted() &&
          this.speech.isSupported()
        ) {
          this.armFirstGestureFallback();
        }
      },
    };
  }

  private setBeeMood(mood: BeeMood, revertAfterMs?: number): void {
    this.clearBeeMoodTimer();
    const changed = this.beeMood !== mood;
    this.beeMood = mood;
    if (this.beeBtnEl && (changed || mood === 'typing' || mood === 'oops')) {
      this.beeBtnEl.replaceChildren(createCompanionBeeSvg(mood));
    }
    if (revertAfterMs && revertAfterMs > 0) {
      this.scheduleBeeMoodRevert(revertAfterMs);
    }
  }

  private scheduleBeeMoodRevert(delayMs: number): void {
    this.clearBeeMoodTimer();
    this.beeMoodTimer = window.setTimeout(() => {
      this.beeMoodTimer = null;
      const snap = this.engine.getSnapshot();
      if (snap.isRoundComplete || snap.isWordComplete || snap.isWordFailed) {
        return;
      }
      this.setBeeMood(this.isSpeaking ? 'listening' : 'idle');
    }, delayMs);
  }

  private clearBeeMoodTimer(): void {
    if (this.beeMoodTimer !== null) {
      window.clearTimeout(this.beeMoodTimer);
      this.beeMoodTimer = null;
    }
  }

  private shakeElement(el: HTMLElement): void {
    el.classList.remove('is-shake');
    void el.offsetWidth;
    el.classList.add('is-shake');
  }

  private autoSpeakCurrentWord(isInitial = false): void {
    const snap = this.engine.getSnapshot();
    if (snap.isRoundComplete || snap.isWordComplete || snap.isWordFailed) {
      return;
    }
    if (this.isTeacherOpen?.()) {
      this.pendingAutoSpeak = true;
      return;
    }
    this.pendingAutoSpeak = false;
    if (this.speech.isMuted() || !this.speech.isSupported()) {
      return;
    }
    if (isInitial && !this.initialAutoSpeakSucceeded) {
      this.armFirstGestureFallback();
    }
    this.speech.speakWordAndSentence(
      snap.currentEntry.word,
      snap.currentEntry.sentence,
      this.makeSpeechCallbacks(isInitial),
    );
  }

  private speakCurrentWord(ignoreMute = false): void {
    const snap = this.engine.getSnapshot();
    if (snap.isRoundComplete) {
      return;
    }
    this.cancelInitialAutoSpeakWait();
    this.initialAutoSpeakSucceeded = true;
    this.clearFirstGestureWait();
    this.speech.speakWord(snap.currentEntry.word, {
      ignoreMute,
      ...this.makeSpeechCallbacks(false),
    });
  }

  private speakCurrentSentenceOrWord(ignoreMute = false): void {
    const snap = this.engine.getSnapshot();
    if (snap.isRoundComplete) {
      return;
    }
    this.cancelInitialAutoSpeakWait();
    this.initialAutoSpeakSucceeded = true;
    this.clearFirstGestureWait();
    const { word, sentence } = snap.currentEntry;
    const opts = { ignoreMute, ...this.makeSpeechCallbacks(false) };
    if (sentence && sentence.trim()) {
      this.speech.speakSentence(sentence, opts);
    } else {
      this.speech.speakWord(word, opts);
    }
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
        this.isSpeaking = false;
        this.clearBeeMoodTimer();
        this.beeMood = 'idle';
        this.engine.reset();
        this.feedbackMessage = '';
        this.feedbackKind = '';
        this.renderState();
        this.autoSpeakCurrentWord();
      }
      return;
    }

    if (snap.isWordComplete || snap.isWordFailed) {
      if (event.key === 'Enter') {
        this.advanceToNextWord();
      }
      return;
    }

    if (event.key === ' ') {
      event.preventDefault();
      if (event.shiftKey) {
        this.speakCurrentSentenceOrWord(true);
      } else {
        this.speakCurrentWord(true);
      }
      return;
    }

    if (event.key === 'Backspace') {
      if (this.engine.backspace()) {
        this.feedbackMessage = '';
        this.feedbackKind = '';
        this.renderState();
      }
      return;
    }

    if (/^[a-zA-Z']$/.test(event.key)) {
      const outcome = this.engine.submitLetter(event.key);
      this.handleInputOutcome(outcome);
    }
  }

  private handleInputOutcome(
    outcome: InputOutcome,
    clickedTileId?: string,
  ): void {
    if (outcome === 'ignored') {
      return;
    }

    if (outcome === 'wrong-letter') {
      const snap = this.engine.getSnapshot();
      this.sfx.playWrongLetter();
      this.feedbackMessage = 'Try another letter!';
      this.feedbackKind = 'error';
      const feedbackEl = this.cardEl.querySelector('.sq-feedback');
      if (feedbackEl) {
        feedbackEl.className = 'sq-feedback is-error';
        feedbackEl.textContent = this.feedbackMessage;
      }
      this.updateStrikeIndicator(snap.consecutiveMistakes, snap.maxStrikes, false);
      this.setBeeMood('oops', 650);
      this.cardEl.classList.remove('is-mistake');
      void this.cardEl.offsetWidth;
      this.cardEl.classList.add('is-mistake');
      if (clickedTileId) {
        const btn = this.tileButtons.get(clickedTileId);
        if (btn) {
          this.shakeElement(btn);
        }
      }
      this.onStateChange();
      return;
    }

    if (outcome === 'word-failed') {
      this.speech.cancel();
      this.isSpeaking = false;
      this.clearBeeMoodTimer();
      this.beeMood = 'oops';
      this.sfx.playWrongLetter();
      this.feedbackMessage = "3 strikes! We'll try this word again later 🐝";
      this.feedbackKind = 'error';
      this.renderState();
      this.cardEl.classList.remove('is-mistake');
      void this.cardEl.offsetWidth;
      this.cardEl.classList.add('is-mistake');
      this.cancelAutoAdvance();
      this.autoAdvanceTimer = window.setTimeout(() => {
        this.advanceToNextWord();
      }, 1350);
      return;
    }

    if (outcome === 'correct-letter') {
      const snap = this.engine.getSnapshot();
      const slotIndex = snap.typedLetters.length - 1;
      this.sfx.playCorrectLetter(slotIndex);
      this.feedbackMessage = '';
      this.feedbackKind = '';
      this.beeMood = 'typing';
      this.renderState(true);
      this.scheduleBeeMoodRevert(450);
      this.spawnCelebrationBurstAtSlot(slotIndex, 7);
      return;
    }

    if (outcome === 'word-complete') {
      const snap = this.engine.getSnapshot();
      const slotIndex = snap.typedLetters.length - 1;
      this.speech.cancel();
      this.isSpeaking = false;
      this.clearBeeMoodTimer();
      this.beeMood = 'happy';
      this.sfx.playWordComplete();
      this.feedbackMessage = 'Great job! ✨';
      this.feedbackKind = 'success';
      this.renderState(true);
      this.spawnCelebrationBurstAtSlot(slotIndex, 8);
      this.cancelAutoAdvance();
      this.autoAdvanceTimer = window.setTimeout(() => {
        this.advanceToNextWord();
      }, 950);
    }
  }

  private updateStrikeIndicator(
    consecutiveMistakes: number,
    maxStrikes: number,
    isFailed: boolean,
  ): void {
    const strikesEl = this.cardEl.querySelector('.sq-strikes');
    if (!strikesEl) {
      return;
    }
    strikesEl.classList.toggle('is-failed', isFailed);
    strikesEl.setAttribute(
      'aria-label',
      `Strikes: ${consecutiveMistakes} of ${maxStrikes}`,
    );
    const pips = strikesEl.querySelectorAll('.sq-strike-pip');
    pips.forEach((pip, idx) => {
      pip.classList.toggle('is-active', idx < consecutiveMistakes);
    });
  }

  private spawnCelebrationBurstAtSlot(slotIndex: number, count: number): void {
    const slotEl = this.cardEl.querySelectorAll('.sq-slot')[slotIndex];
    const cardRect = this.cardEl.getBoundingClientRect();
    if (slotEl && cardRect.width > 0 && cardRect.height > 0) {
      const slotRect = slotEl.getBoundingClientRect();
      const ox =
        ((slotRect.left + slotRect.width / 2 - cardRect.left) / cardRect.width) *
        100;
      const oy =
        ((slotRect.top + slotRect.height / 2 - cardRect.top) / cardRect.height) *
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
        13 + (i % 3) * 4,
      );
      star.setAttribute('class', 'sq-confetti-star');
      star.style.setProperty('--ox', `${originX.toFixed(1)}%`);
      star.style.setProperty('--oy', `${originY.toFixed(1)}%`);
      star.style.setProperty('--tx', `${tx}px`);
      star.style.setProperty('--ty', `${ty}px`);
      star.style.animationDelay = `${(i % 3) * 25}ms`;
      star.addEventListener('animationend', () => {
        star.remove();
      });
      this.celebrationLayer.appendChild(star);
    }
  }

  private advanceToNextWord(): void {
    this.cancelAutoAdvance();
    this.cancelInitialAutoSpeakWait();
    this.clearFirstGestureWait();
    this.speech.cancel();
    this.isSpeaking = false;
    this.clearBeeMoodTimer();
    this.beeMood = 'idle';
    this.celebrationLayer.replaceChildren();
    this.engine.advanceToNextWord();
    this.feedbackMessage = '';
    this.feedbackKind = '';
    const isRoundComplete = this.engine.getSnapshot().isRoundComplete;
    if (isRoundComplete) {
      this.sfx.playRoundComplete();
    }
    this.renderState();
    if (!isRoundComplete) {
      this.autoSpeakCurrentWord();
    }
  }

  private cancelAutoAdvance(): void {
    if (this.autoAdvanceTimer !== null) {
      window.clearTimeout(this.autoAdvanceTimer);
      this.autoAdvanceTimer = null;
    }
  }
}
