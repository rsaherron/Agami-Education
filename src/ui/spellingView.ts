import type { SoundEffects } from '../audio/soundEffects';
import type { SpeechService } from '../audio/speechService';
import type { InputOutcome, SpellingEngine } from '../curriculum/spellingEngine';
import { createWordVisualElement } from './wordArtwork';

export interface SpellingViewDeps {
  root: HTMLElement;
  engine: SpellingEngine;
  sound: SoundEffects;
  speech: SpeechService;
  onStateChange: () => void;
  onToggleTeacher?: () => void;
  isTeacherOpen?: () => boolean;
  onMuteChange?: (muted: boolean) => void;
}

const STAR_COLORS = ['#ffd166', '#06d6a0', '#38bdf8', '#ff758f', '#a78bfa'];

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

  private readonly progressEl: HTMLDivElement;
  private readonly muteBtn: HTMLButtonElement;
  private readonly cardEl: HTMLElement;
  private readonly celebrationLayer: HTMLDivElement;

  private tileButtons = new Map<string, HTMLButtonElement>();
  private autoAdvanceTimer: number | null = null;
  private feedbackMessage = '';
  private feedbackKind: 'error' | 'success' | '' = '';
  private readonly boundKeyDown: (event: KeyboardEvent) => void;

  constructor(deps: SpellingViewDeps) {
    this.engine = deps.engine;
    this.sfx = deps.sound;
    this.speech = deps.speech;
    this.onStateChange = deps.onStateChange;
    this.onToggleTeacher = deps.onToggleTeacher;
    this.isTeacherOpen = deps.isTeacherOpen;
    this.onMuteChange = deps.onMuteChange;

    const shell = document.createElement('div');
    shell.className = 'sq-shell';

    // Header
    const header = document.createElement('header');
    header.className = 'sq-header';

    const title = document.createElement('h1');
    title.className = 'sq-title';
    title.textContent = 'Spelling Quest';

    const headerRight = document.createElement('div');
    headerRight.className = 'sq-header-right';

    this.progressEl = document.createElement('div');
    this.progressEl.className = 'sq-progress-pill';

    this.muteBtn = document.createElement('button');
    this.muteBtn.type = 'button';
    this.muteBtn.className = 'sq-icon-btn';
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
    teacherBtn.className = 'sq-icon-btn';
    teacherBtn.setAttribute('aria-label', 'Open Teacher Studio');
    teacherBtn.textContent = '⚙️';
    teacherBtn.addEventListener('click', () => {
      this.onToggleTeacher?.();
      teacherBtn.blur();
    });

    headerRight.append(this.progressEl, this.muteBtn, teacherBtn);
    header.append(title, headerRight);

    // Main Card
    this.cardEl = document.createElement('main');
    this.cardEl.className = 'sq-card';

    this.celebrationLayer = document.createElement('div');
    this.celebrationLayer.className = 'sq-celebration-layer';

    // Footer
    const footer = document.createElement('footer');
    footer.className = 'sq-footer';
    footer.textContent =
      'Type or tap letters  •  Space: Hear Word  •  Shift+Space: Hear Sentence  •  ~ Teacher';

    shell.append(header, this.cardEl, footer);
    deps.root.replaceChildren(shell);

    this.boundKeyDown = (event: KeyboardEvent) => this.handleKeyDown(event);
    window.addEventListener('keydown', this.boundKeyDown);

    this.renderState();
  }

  public refreshFromEngine(): void {
    this.cancelAutoAdvance();
    this.celebrationLayer.replaceChildren();
    this.feedbackMessage = '';
    this.feedbackKind = '';
    this.renderState();
  }

  public destroy(): void {
    this.cancelAutoAdvance();
    window.removeEventListener('keydown', this.boundKeyDown);
  }

  private renderState(animateLastSlot = false): void {
    const snap = this.engine.getSnapshot();
    this.progressEl.textContent = `Word ${Math.min(snap.wordIndex + 1, snap.totalWords)} / ${snap.totalWords}  •  Score: ${snap.score}`;

    this.tileButtons.clear();
    this.cardEl.classList.toggle('is-word-complete', snap.isWordComplete && !snap.isRoundComplete);

    if (snap.isRoundComplete) {
      this.renderVictoryScreen(snap.score, snap.totalMistakes, snap.totalWords);
      this.onStateChange();
      return;
    }

    const fragment = document.createDocumentFragment();

    const tierBadge = document.createElement('span');
    tierBadge.className = 'sq-tier-badge';
    tierBadge.dataset.tier = snap.currentEntry.difficulty;
    tierBadge.textContent = snap.currentEntry.difficulty;
    fragment.appendChild(tierBadge);

    const visual = document.createElement('div');
    visual.className = 'sq-visual';
    visual.appendChild(createWordVisualElement(snap.currentEntry));
    fragment.appendChild(visual);

    const hint = document.createElement('p');
    hint.className = 'sq-hint';
    hint.textContent = snap.currentEntry.hint;
    fragment.appendChild(hint);

    const audioRow = document.createElement('div');
    audioRow.className = 'sq-audio-row';

    const hearWordBtn = this.makePillButton('🔊', 'Hear Word', () => {
      this.speech.speakWord(snap.currentEntry.word);
    });
    const hearSentenceBtn = this.makePillButton('📖', 'Hear Sentence', () => {
      this.speakCurrentSentenceOrWord();
    });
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
      const isCurrent = i === snap.typedLetters.length && !snap.isWordComplete;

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
      snap.isWordComplete || snap.typedLetters.length === 0;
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
    for (const tile of snap.tiles) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sq-tile';
      btn.textContent = tile.letter.toUpperCase();
      btn.disabled = tile.used;
      if (tile.used) {
        btn.classList.add('is-used');
      } else {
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

    this.cardEl.replaceChildren(fragment, this.celebrationLayer);
    this.onStateChange();
  }

  private renderVictoryScreen(
    score: number,
    mistakes: number,
    totalWords: number,
  ): void {
    const victory = document.createElement('div');
    victory.className = 'sq-victory';

    const title = document.createElement('h2');
    title.className = 'sq-victory-title';
    title.textContent = 'Round Complete!';

    const stats = document.createElement('p');
    stats.className = 'sq-victory-stats';
    stats.textContent = `Words: ${totalWords}  •  Score: ${score}  •  Mistakes: ${mistakes}`;

    const playBtn = document.createElement('button');
    playBtn.type = 'button';
    playBtn.className = 'sq-play-again-btn';
    playBtn.textContent = 'Play Again';
    playBtn.addEventListener('click', () => {
      this.speech.cancel();
      this.celebrationLayer.replaceChildren();
      this.engine.reset();
      this.feedbackMessage = '';
      this.feedbackKind = '';
      this.renderState();
    });

    victory.append(createTrophySvg(), title, stats, playBtn);
    this.cardEl.replaceChildren(victory, this.celebrationLayer);
    this.spawnCelebrationBurst(14);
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

  private speakCurrentSentenceOrWord(): void {
    const snap = this.engine.getSnapshot();
    if (snap.isRoundComplete) {
      return;
    }
    const { word, sentence } = snap.currentEntry;
    if (sentence && sentence.trim()) {
      this.speech.speakSentence(sentence);
    } else {
      this.speech.speakWord(word);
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
        this.engine.reset();
        this.feedbackMessage = '';
        this.feedbackKind = '';
        this.renderState();
      }
      return;
    }

    if (snap.isWordComplete) {
      if (event.key === 'Enter') {
        this.advanceFromCompletedWord();
      }
      return;
    }

    if (event.key === ' ') {
      event.preventDefault();
      if (event.shiftKey) {
        this.speakCurrentSentenceOrWord();
      } else {
        this.speech.speakWord(snap.currentEntry.word);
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
      this.sfx.playWrongLetter();
      this.feedbackMessage = 'Try another letter!';
      this.feedbackKind = 'error';
      const feedbackEl = this.cardEl.querySelector('.sq-feedback');
      if (feedbackEl) {
        feedbackEl.className = 'sq-feedback is-error';
        feedbackEl.textContent = this.feedbackMessage;
      }
      this.cardEl.classList.remove('is-mistake');
      void this.cardEl.offsetWidth;
      this.cardEl.classList.add('is-mistake');
      if (clickedTileId) {
        const btn = this.tileButtons.get(clickedTileId);
        if (btn) {
          btn.classList.remove('is-shake');
          void btn.offsetWidth;
          btn.classList.add('is-shake');
        }
      }
      this.onStateChange();
      return;
    }

    if (outcome === 'correct-letter') {
      const snap = this.engine.getSnapshot();
      const slotIndex = snap.typedLetters.length - 1;
      this.sfx.playCorrectLetter(slotIndex);
      this.feedbackMessage = '';
      this.feedbackKind = '';
      this.renderState(true);
      this.spawnCelebrationBurstAtSlot(slotIndex, 7);
      return;
    }

    if (outcome === 'word-complete') {
      const snap = this.engine.getSnapshot();
      const slotIndex = snap.typedLetters.length - 1;
      this.sfx.playWordComplete();
      this.feedbackMessage = 'Great job! ✨';
      this.feedbackKind = 'success';
      this.renderState(true);
      this.spawnCelebrationBurstAtSlot(slotIndex, 8);
      this.cancelAutoAdvance();
      this.autoAdvanceTimer = window.setTimeout(() => {
        this.advanceFromCompletedWord();
      }, 950);
    }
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

  private advanceFromCompletedWord(): void {
    this.cancelAutoAdvance();
    this.speech.cancel();
    this.celebrationLayer.replaceChildren();
    this.engine.advanceToNextWord();
    this.feedbackMessage = '';
    this.feedbackKind = '';
    if (this.engine.getSnapshot().isRoundComplete) {
      this.sfx.playRoundComplete();
    }
    this.renderState();
  }

  private cancelAutoAdvance(): void {
    if (this.autoAdvanceTimer !== null) {
      window.clearTimeout(this.autoAdvanceTimer);
      this.autoAdvanceTimer = null;
    }
  }
}
