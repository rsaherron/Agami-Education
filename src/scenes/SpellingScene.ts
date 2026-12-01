import Phaser from 'phaser';
import type { SoundEffects } from '../audio/soundEffects';
import type { SpeechService } from '../audio/speechService';
import type { InputOutcome, SpellingEngine } from '../curriculum/spellingEngine';

export interface SpellingSceneDeps {
  engine: SpellingEngine;
  sound: SoundEffects;
  speech: SpeechService;
  onStateChange: () => void;
  onToggleTeacher?: () => void;
  isTeacherOpen?: () => boolean;
  onMuteChange?: (muted: boolean) => void;
}

const EMOJI_FONT =
  '"Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", system-ui, sans-serif';
const CANVAS_WIDTH = 960;
const CANVAS_HEIGHT = 600;

export class SpellingScene extends Phaser.Scene {
  private readonly engine: SpellingEngine;
  private readonly sfx: SoundEffects;
  private readonly speech: SpeechService;
  private readonly onStateChange: () => void;
  private readonly onToggleTeacher?: () => void;
  private readonly isTeacherOpen?: () => boolean;
  private readonly onMuteChange?: (muted: boolean) => void;

  private progressText!: Phaser.GameObjects.Text;
  private muteLabel!: Phaser.GameObjects.Text;
  private emojiText!: Phaser.GameObjects.Text;
  private hintText!: Phaser.GameObjects.Text;
  private feedbackText!: Phaser.GameObjects.Text;

  private audioControlsLayer!: Phaser.GameObjects.Container;
  private dynamicLayer!: Phaser.GameObjects.Container;
  private victoryLayer!: Phaser.GameObjects.Container;
  private tileContainers = new Map<string, Phaser.GameObjects.Container>();
  private autoAdvanceTimer: Phaser.Time.TimerEvent | null = null;

  constructor(deps: SpellingSceneDeps) {
    super({ key: 'SpellingScene' });
    this.engine = deps.engine;
    this.sfx = deps.sound;
    this.speech = deps.speech;
    this.onStateChange = deps.onStateChange;
    this.onToggleTeacher = deps.onToggleTeacher;
    this.isTeacherOpen = deps.isTeacherOpen;
    this.onMuteChange = deps.onMuteChange;
  }

  public create(): void {
    this.drawBackdrop();
    this.buildHeader();
    this.buildStaticCard();

    this.dynamicLayer = this.add.container(0, 0);
    this.victoryLayer = this.add.container(0, 0);

    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => {
      this.handleKeyDown(event);
    });

    this.renderState();
  }

  public refreshFromEngine(): void {
    this.cancelAutoAdvance();
    this.feedbackText.setText('');
    this.renderState();
  }

  private drawBackdrop(): void {
    const bg = this.add.graphics();
    bg.fillStyle(0x16213e, 1);
    bg.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Subtle decorative background stars
    const stars = [
      [52, 110, 2],
      [910, 140, 2.5],
      [40, 480, 2],
      [925, 430, 2],
      [140, 565, 1.8],
      [820, 560, 2],
    ];
    bg.fillStyle(0xffd166, 0.35);
    for (const [x, y, r] of stars) {
      bg.fillCircle(x, y, r);
    }

    // Main card container panel
    bg.fillStyle(0x1f305e, 1);
    bg.fillRoundedRect(70, 82, 820, 452, 24);
    bg.lineStyle(2, 0x3b5998, 0.9);
    bg.strokeRoundedRect(70, 82, 820, 452, 24);
  }

  private buildHeader(): void {
    this.add
      .text(72, 34, 'Spelling Quest', {
        fontFamily: 'system-ui, -apple-system, Segoe UI, sans-serif',
        fontSize: '28px',
        fontStyle: 'bold',
        color: '#ffd166',
      })
      .setOrigin(0, 0.5);

    this.progressText = this.add
      .text(765, 34, '', {
        fontFamily: 'system-ui, -apple-system, Segoe UI, sans-serif',
        fontSize: '20px',
        color: '#e2e8f0',
      })
      .setOrigin(1, 0.5);

    const muteBg = this.add
      .rectangle(810, 34, 48, 34, 0x2a4073)
      .setStrokeStyle(1.5, 0x4b6cb7)
      .setInteractive({ useHandCursor: true });

    this.muteLabel = this.add
      .text(810, 34, this.sfx.isMuted() ? '🔇' : '🔊', {
        fontFamily: EMOJI_FONT,
        fontSize: '18px',
        padding: { top: 6, bottom: 4, left: 2, right: 2 },
      })
      .setOrigin(0.5);

    muteBg.on('pointerdown', () => {
      if (this.isTeacherOpen?.()) return;
      const muted = this.sfx.toggleMute();
      this.speech.setMuted(muted);
      this.muteLabel.setText(muted ? '🔇' : '🔊');
      this.onMuteChange?.(muted);
    });

    const teacherBg = this.add
      .rectangle(866, 34, 48, 34, 0x2a4073)
      .setStrokeStyle(1.5, 0x4b6cb7)
      .setInteractive({ useHandCursor: true });

    this.add
      .text(866, 34, '⚙️', {
        fontFamily: EMOJI_FONT,
        fontSize: '18px',
        padding: { top: 6, bottom: 4, left: 2, right: 2 },
      })
      .setOrigin(0.5);

    teacherBg.on('pointerdown', () => {
      if (this.isTeacherOpen?.()) return;
      this.onToggleTeacher?.();
    });

    this.add
      .text(
        CANVAS_WIDTH / 2,
        568,
        'Type or click letters  •  Space: Hear Word  •  Shift+Space: Hear Sentence  •  ~ Teacher',
        {
          fontFamily: 'system-ui, -apple-system, Segoe UI, sans-serif',
          fontSize: '15px',
          color: '#94a3b8',
        },
      )
      .setOrigin(0.5);
  }

  private buildStaticCard(): void {
    this.emojiText = this.add
      .text(CANVAS_WIDTH / 2, 148, '', {
        fontFamily: EMOJI_FONT,
        fontSize: '64px',
        padding: { top: 14, bottom: 10, left: 8, right: 8 },
      })
      .setOrigin(0.5);

    this.hintText = this.add
      .text(CANVAS_WIDTH / 2, 212, '', {
        fontFamily: 'system-ui, -apple-system, Segoe UI, sans-serif',
        fontSize: '22px',
        color: '#f8fafc',
        align: 'center',
        wordWrap: { width: 740 },
      })
      .setOrigin(0.5);

    this.audioControlsLayer = this.add.container(0, 0);
    const hearWordBtn = this.createPillButton(
      CANVAS_WIDTH / 2 - 110,
      266,
      190,
      '🔊  Hear Word',
      () => {
        const snap = this.engine.getSnapshot();
        if (!snap.isRoundComplete) {
          this.speech.speakWord(snap.currentEntry.word);
        }
      },
    );
    const hearSentenceBtn = this.createPillButton(
      CANVAS_WIDTH / 2 + 110,
      266,
      210,
      '📖  Hear Sentence',
      () => {
        const snap = this.engine.getSnapshot();
        if (!snap.isRoundComplete) {
          this.speakCurrentSentenceOrWord();
        }
      },
    );
    this.audioControlsLayer.add([hearWordBtn, hearSentenceBtn]);

    this.feedbackText = this.add
      .text(CANVAS_WIDTH / 2, 404, '', {
        fontFamily: 'system-ui, -apple-system, Segoe UI, sans-serif',
        fontSize: '20px',
        fontStyle: 'bold',
        color: '#06d6a0',
      })
      .setOrigin(0.5);
  }

  private createPillButton(
    x: number,
    y: number,
    width: number,
    label: string,
    onClick: () => void,
  ): Phaser.GameObjects.Container {
    const btn = this.add.container(x, y);
    const pill = this.add
      .rectangle(0, 0, width, 40, 0x2b59c3)
      .setStrokeStyle(2, 0x60a5fa)
      .setInteractive({ useHandCursor: true });
    const pillLabel = this.add
      .text(0, 0, label, {
        fontFamily: 'system-ui, -apple-system, Segoe UI, sans-serif',
        fontSize: '17px',
        fontStyle: 'bold',
        color: '#ffffff',
        padding: { top: 5, bottom: 4 },
      })
      .setOrigin(0.5);
    btn.add([pill, pillLabel]);

    pill.on('pointerover', () => pill.setFillStyle(0x3b6ee0));
    pill.on('pointerout', () => pill.setFillStyle(0x2b59c3));
    pill.on('pointerdown', onClick);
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

  private renderState(): void {
    const snap = this.engine.getSnapshot();
    this.progressText.setText(
      `Word ${Math.min(snap.wordIndex + 1, snap.totalWords)} / ${snap.totalWords}   •   Score: ${snap.score}`,
    );

    this.dynamicLayer.removeAll(true);
    this.victoryLayer.removeAll(true);
    this.tileContainers.clear();

    if (snap.isRoundComplete) {
      this.emojiText.setVisible(false);
      this.hintText.setVisible(false);
      this.audioControlsLayer.setVisible(false);
      this.feedbackText.setVisible(false);
      this.renderVictoryScreen(snap.score, snap.totalMistakes, snap.totalWords);
      this.onStateChange();
      return;
    }

    this.emojiText.setVisible(true).setText(snap.currentEntry.emoji);
    this.hintText.setVisible(true).setText(snap.currentEntry.hint);
    this.audioControlsLayer.setVisible(true);
    this.feedbackText.setVisible(true);

    this.renderLetterSlots(snap.currentEntry.word, snap.typedLetters, snap.isWordComplete);
    this.renderLetterTiles(snap.tiles);
    this.onStateChange();
  }

  private renderLetterSlots(
    word: string,
    typedLetters: string[],
    isWordComplete: boolean,
  ): void {
    const slotW = 64;
    const slotH = 72;
    const gap = 14;
    const totalW = word.length * slotW + (word.length - 1) * gap;
    const startX = CANVAS_WIDTH / 2 - totalW / 2 + slotW / 2;
    const y = 344;

    for (let i = 0; i < word.length; i += 1) {
      const x = startX + i * (slotW + gap);
      const isFilled = i < typedLetters.length;
      const isCurrent = i === typedLetters.length && !isWordComplete;

      const fillColor = isWordComplete
        ? 0x0f5132
        : isFilled
          ? 0x163d4a
          : 0x162447;
      const strokeColor = isWordComplete
        ? 0x06d6a0
        : isCurrent
          ? 0xffd166
          : isFilled
            ? 0x06d6a0
            : 0x475569;

      const box = this.add
        .rectangle(x, y, slotW, slotH, fillColor)
        .setStrokeStyle(3, strokeColor);

      this.dynamicLayer.add(box);

      if (isFilled) {
        const charText = this.add
          .text(x, y, typedLetters[i].toUpperCase(), {
            fontFamily: 'system-ui, -apple-system, Segoe UI, sans-serif',
            fontSize: '36px',
            fontStyle: 'bold',
            color: '#ffffff',
          })
          .setOrigin(0.5);
        this.dynamicLayer.add(charText);

        if (i === typedLetters.length - 1) {
          charText.setScale(0.6);
          this.tweens.add({
            targets: charText,
            scale: 1,
            duration: 140,
            ease: 'Back.easeOut',
          });
        }
      }
    }
  }

  private renderLetterTiles(tiles: { id: string; letter: string; used: boolean }[]): void {
    const tileSize = 62;
    const gap = 12;
    const totalW = tiles.length * tileSize + (tiles.length - 1) * gap;
    const startX = CANVAS_WIDTH / 2 - totalW / 2 + tileSize / 2;
    const y = 470;

    tiles.forEach((tile, idx) => {
      const x = startX + idx * (tileSize + gap);
      const container = this.add.container(x, y);

      const bg = this.add
        .rectangle(0, 0, tileSize, tileSize, tile.used ? 0x1e293b : 0x334e8a)
        .setStrokeStyle(2, tile.used ? 0x334155 : 0x7aa2f7);

      const label = this.add
        .text(0, 0, tile.letter.toUpperCase(), {
          fontFamily: 'system-ui, -apple-system, Segoe UI, sans-serif',
          fontSize: '28px',
          fontStyle: 'bold',
          color: tile.used ? '#64748b' : '#ffffff',
        })
        .setOrigin(0.5);

      container.add([bg, label]);
      container.setAlpha(tile.used ? 0.45 : 1);

      if (!tile.used) {
        bg.setInteractive({ useHandCursor: true });
        bg.on('pointerover', () => {
          bg.setFillStyle(0x4366b0);
          container.setScale(1.06);
        });
        bg.on('pointerout', () => {
          bg.setFillStyle(0x334e8a);
          container.setScale(1);
        });
        bg.on('pointerdown', () => {
          const outcome = this.engine.submitTile(tile.id);
          this.handleInputOutcome(outcome, tile.id);
        });
      }

      this.dynamicLayer.add(container);
      this.tileContainers.set(tile.id, container);
    });
  }

  private renderVictoryScreen(score: number, mistakes: number, totalWords: number): void {
    const panel = this.add
      .rectangle(CANVAS_WIDTH / 2, 308, 620, 340, 0x162447, 0.96)
      .setStrokeStyle(3, 0xffd166);

    const trophy = this.add
      .text(CANVAS_WIDTH / 2, 200, '🏆', {
        fontFamily: EMOJI_FONT,
        fontSize: '68px',
        padding: { top: 14, bottom: 10, left: 8, right: 8 },
      })
      .setOrigin(0.5);

    const title = this.add
      .text(CANVAS_WIDTH / 2, 274, 'Round Complete!', {
        fontFamily: 'system-ui, -apple-system, Segoe UI, sans-serif',
        fontSize: '36px',
        fontStyle: 'bold',
        color: '#ffd166',
      })
      .setOrigin(0.5);

    const summary = this.add
      .text(
        CANVAS_WIDTH / 2,
        326,
        `Words: ${totalWords}   •   Score: ${score}   •   Mistakes: ${mistakes}`,
        {
          fontFamily: 'system-ui, -apple-system, Segoe UI, sans-serif',
          fontSize: '20px',
          color: '#e2e8f0',
        },
      )
      .setOrigin(0.5);

    const playBtnBg = this.add
      .rectangle(CANVAS_WIDTH / 2, 404, 210, 52, 0x06d6a0)
      .setStrokeStyle(2, 0xa7f3d0)
      .setInteractive({ useHandCursor: true });

    const playBtnText = this.add
      .text(CANVAS_WIDTH / 2, 404, 'Play Again', {
        fontFamily: 'system-ui, -apple-system, Segoe UI, sans-serif',
        fontSize: '22px',
        fontStyle: 'bold',
        color: '#0f172a',
      })
      .setOrigin(0.5);

    playBtnBg.on('pointerover', () => playBtnBg.setFillStyle(0x2ee6b5));
    playBtnBg.on('pointerout', () => playBtnBg.setFillStyle(0x06d6a0));
    playBtnBg.on('pointerdown', () => {
      this.speech.cancel();
      this.engine.reset();
      this.feedbackText.setText('');
      this.renderState();
    });

    this.victoryLayer.add([panel, trophy, title, summary, playBtnBg, playBtnText]);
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
        this.feedbackText.setText('');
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
        this.feedbackText.setText('');
        this.renderState();
      }
      return;
    }

    if (/^[a-zA-Z']$/.test(event.key)) {
      const outcome = this.engine.submitLetter(event.key);
      this.handleInputOutcome(outcome);
    }
  }

  private handleInputOutcome(outcome: InputOutcome, clickedTileId?: string): void {
    if (outcome === 'ignored') {
      return;
    }

    if (outcome === 'wrong-letter') {
      this.sfx.playWrongLetter();
      this.feedbackText.setColor('#ff758f').setText('Try another letter!');
      if (clickedTileId) {
        const container = this.tileContainers.get(clickedTileId);
        if (container) {
          const originX = container.x;
          this.tweens.add({
            targets: container,
            x: originX + 7,
            duration: 50,
            yoyo: true,
            repeat: 2,
            onComplete: () => container.setX(originX),
          });
        }
      }
      this.onStateChange();
      return;
    }

    if (outcome === 'correct-letter') {
      const step = this.engine.getSnapshot().typedLetters.length - 1;
      this.sfx.playCorrectLetter(step);
      this.feedbackText.setText('');
      this.renderState();
      return;
    }

    if (outcome === 'word-complete') {
      this.sfx.playWordComplete();
      this.feedbackText.setColor('#06d6a0').setText('Great job! ✨');
      this.renderState();
      this.cancelAutoAdvance();
      this.autoAdvanceTimer = this.time.delayedCall(950, () => {
        this.advanceFromCompletedWord();
      });
    }
  }

  private advanceFromCompletedWord(): void {
    this.cancelAutoAdvance();
    this.speech.cancel();
    this.engine.advanceToNextWord();
    this.feedbackText.setText('');
    if (this.engine.getSnapshot().isRoundComplete) {
      this.sfx.playRoundComplete();
    }
    this.renderState();
  }

  private cancelAutoAdvance(): void {
    if (this.autoAdvanceTimer) {
      this.autoAdvanceTimer.remove(false);
      this.autoAdvanceTimer = null;
    }
  }
}
