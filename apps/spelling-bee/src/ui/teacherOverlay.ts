import type { SpeechService } from '../audio/speechService';
import type { SpellingEngine } from '../curriculum/spellingEngine';
import type { DifficultyTier, WordEntry } from '../curriculum/wordList';
import type { DifficultyFilter, WordManager } from '../curriculum/wordManager';

export interface TeacherOverlayOptions {
  engine: SpellingEngine;
  wordManager: WordManager;
  speech: SpeechService;
  onWordsUpdated: () => void;
  onEngineMutate: () => void;
  onSpeechSettingsChange?: () => void;
  isPersistent?: () => boolean;
}

type OverlayTab = 'words' | 'debug';

export class TeacherOverlay {
  private readonly engine: SpellingEngine;
  private readonly wordManager: WordManager;
  private readonly speech: SpeechService;
  private readonly onWordsUpdated: () => void;
  private readonly onEngineMutate: () => void;
  private readonly onSpeechSettingsChange?: () => void;

  private readonly backdrop: HTMLDivElement;
  private readonly root: HTMLDivElement;
  private readonly wordsTabBtn: HTMLButtonElement;
  private readonly debugTabBtn: HTMLButtonElement;
  private readonly wordsPanel: HTMLDivElement;
  private readonly debugPanel: HTMLDivElement;

  // Words tab elements
  private readonly filterBar: HTMLDivElement;
  private readonly formTitleEl: HTMLDivElement;
  private readonly wordInput: HTMLInputElement;
  private readonly difficultySelect: HTMLSelectElement;
  private readonly emojiInput: HTMLInputElement;
  private readonly hintInput: HTMLInputElement;
  private readonly sentenceInput: HTMLInputElement;
  private readonly saveWordBtn: HTMLButtonElement;
  private readonly cancelEditBtn: HTMLButtonElement;
  private readonly statusMsgEl: HTMLDivElement;
  private readonly enabledCountEl: HTMLSpanElement;
  private readonly toggleAllBtn: HTMLButtonElement;
  private readonly wordListEl: HTMLDivElement;
  private readonly importInput: HTMLInputElement;

  // Debug tab elements
  private readonly stateEl: HTMLPreElement;
  private readonly wordSelect: HTMLSelectElement;
  private readonly voiceSelect: HTMLSelectElement;
  private readonly rateValueEl: HTMLSpanElement;
  private readonly pitchValueEl: HTMLSpanElement;

  private visible = false;
  private editingWordId: string | null = null;

  constructor(options: TeacherOverlayOptions) {
    this.engine = options.engine;
    this.wordManager = options.wordManager;
    this.speech = options.speech;
    this.onWordsUpdated = options.onWordsUpdated;
    this.onEngineMutate = options.onEngineMutate;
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
    for (const evtName of ['pointerdown', 'mousedown', 'touchstart', 'click'] as const) {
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

    const closeBtn = this.makeButton('×', () => this.setVisible(false), 'to-btn to-close-btn');
    closeBtn.setAttribute('aria-label', 'Close Teacher Studio');
    headerRight.append(storageBadge, closeBtn);
    header.append(title, headerRight);
    this.root.appendChild(header);

    // Tabs
    const tabRow = document.createElement('div');
    tabRow.className = 'to-tabs';
    this.wordsTabBtn = this.makeButton('Words & Tiers', () => this.switchTab('words'));
    this.debugTabBtn = this.makeButton('Audio & Debug', () => this.switchTab('debug'));
    tabRow.append(this.wordsTabBtn, this.debugTabBtn);
    this.root.appendChild(tabRow);

    // Words Panel
    this.wordsPanel = document.createElement('div');
    this.wordsPanel.className = 'to-panel-body';

    this.filterBar = document.createElement('div');
    this.filterBar.className = 'to-filter-bar';
    this.wordsPanel.appendChild(this.filterBar);

    // Add / Edit Form
    const formBox = document.createElement('div');
    formBox.className = 'to-form';

    this.formTitleEl = document.createElement('div');
    this.formTitleEl.className = 'to-form-title';
    this.formTitleEl.textContent = 'Add New Word';
    formBox.appendChild(this.formTitleEl);

    const topRow = document.createElement('div');
    topRow.className = 'to-form-top';

    this.wordInput = this.makeInput('Word (e.g. planet)');
    this.wordInput.classList.add('to-word-input');
    this.difficultySelect = this.makeSelect();
    (['easy', 'medium', 'hard'] as DifficultyTier[]).forEach((tier) => {
      const opt = document.createElement('option');
      opt.value = tier;
      opt.textContent = tier[0].toUpperCase() + tier.slice(1);
      this.difficultySelect.appendChild(opt);
    });
    this.emojiInput = this.makeInput('📝');
    this.emojiInput.classList.add('to-emoji-input');
    this.emojiInput.maxLength = 4;
    this.emojiInput.title = 'Emoji / Icon';

    topRow.append(this.wordInput, this.difficultySelect, this.emojiInput);
    formBox.appendChild(topRow);

    this.hintInput = this.makeInput('Hint (e.g. A world orbiting a star)');
    this.sentenceInput = this.makeInput('Sentence read aloud (e.g. Earth is a blue planet.)');
    formBox.append(this.hintInput, this.sentenceInput);

    const formBtnRow = document.createElement('div');
    formBtnRow.className = 'to-form-actions';

    this.saveWordBtn = this.makeButton(
      'Add Word',
      () => this.handleSaveWord(),
      'to-btn to-btn-primary',
    );

    this.cancelEditBtn = this.makeButton('Cancel', () => this.resetForm());
    this.cancelEditBtn.style.display = 'none';

    formBtnRow.append(this.saveWordBtn, this.cancelEditBtn);
    formBox.appendChild(formBtnRow);

    this.statusMsgEl = document.createElement('div');
    this.statusMsgEl.className = 'to-status';
    formBox.appendChild(this.statusMsgEl);
    this.wordsPanel.appendChild(formBox);

    // List Toolbar (Enabled count + Toggle All)
    const listToolbar = document.createElement('div');
    listToolbar.className = 'to-list-toolbar';

    this.enabledCountEl = document.createElement('span');
    this.enabledCountEl.className = 'to-enabled-count';

    this.toggleAllBtn = this.makeButton(
      'Toggle All',
      () => this.handleToggleAll(),
      'to-btn to-btn-compact',
    );

    listToolbar.append(this.enabledCountEl, this.toggleAllBtn);
    this.wordsPanel.appendChild(listToolbar);

    // Word List
    this.wordListEl = document.createElement('div');
    this.wordListEl.className = 'to-word-list';
    this.wordsPanel.appendChild(this.wordListEl);

    // Backup / Reset Footer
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
      this.makeButton('Reset Starter', () => this.handleResetStarter()),
    );
    this.wordsPanel.append(backupRow, this.importInput);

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
      this.makeButton('Reveal Word', () => {
        this.engine.revealCurrentWord();
        this.onEngineMutate();
      }),
      this.makeButton('Skip Word', () => {
        this.engine.skipWord();
        this.onEngineMutate();
      }),
      this.makeButton('Prev Word', () => {
        const idx = this.engine.getSnapshot().wordIndex;
        this.engine.jumpToWord(Math.max(0, idx - 1));
        this.onEngineMutate();
      }),
      this.makeButton('Reset Round', () => {
        this.speech.cancel();
        this.engine.reset();
        this.onEngineMutate();
      }),
    );
    this.debugPanel.appendChild(actions);

    const jumpRow = document.createElement('div');
    jumpRow.className = 'to-debug-row';
    const jumpLabel = document.createElement('span');
    jumpLabel.textContent = 'Jump:';
    this.wordSelect = this.makeSelect();
    this.wordSelect.addEventListener('change', () => {
      this.engine.jumpToWord(Number(this.wordSelect.value));
      this.onEngineMutate();
      this.wordSelect.blur();
    });
    jumpRow.append(jumpLabel, this.wordSelect);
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
    this.voiceSelect = this.makeSelect();
    this.voiceSelect.addEventListener('change', () => {
      const val = this.voiceSelect.value;
      this.speech.updateSettings({ voiceURI: val === '' ? null : val });
      this.onSpeechSettingsChange?.();
      this.voiceSelect.blur();
    });
    voiceRow.append(voiceLabel, this.voiceSelect);
    speechSection.appendChild(voiceRow);

    const settings = this.speech.getSettings();
    const rateRow = this.makeSliderRow('Rate:', 0.6, 1.2, 0.05, settings.rate, (val) => {
      this.speech.updateSettings({ rate: val });
      this.rateValueEl.textContent = val.toFixed(2);
      this.onSpeechSettingsChange?.();
    });
    this.rateValueEl = rateRow.valueEl;
    speechSection.appendChild(rateRow.row);

    const pitchRow = this.makeSliderRow('Pitch:', 0.8, 1.3, 0.05, settings.pitch, (val) => {
      this.speech.updateSettings({ pitch: val });
      this.pitchValueEl.textContent = val.toFixed(2);
      this.onSpeechSettingsChange?.();
    });
    this.pitchValueEl = pitchRow.valueEl;
    speechSection.appendChild(pitchRow.row);

    const testBtn = this.makeButton('Speak Word + Sentence', () => {
      const snap = this.engine.getSnapshot();
      if (!snap.isRoundComplete) {
        this.speech.speakWordAndSentence(snap.currentEntry.word, snap.currentEntry.sentence);
      }
    });
    testBtn.style.width = '100%';
    speechSection.appendChild(testBtn);
    this.debugPanel.appendChild(speechSection);

    this.root.append(this.wordsPanel, this.debugPanel);
    this.backdrop.appendChild(this.root);
    document.body.appendChild(this.backdrop);

    this.populateVoiceSelect();
    this.speech.onVoicesChanged(() => {
      this.populateVoiceSelect();
    });

    this.switchTab('words');
    this.renderWordsSection();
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
    this.backdrop.classList.toggle('is-open', visible);
    this.backdrop.style.display = visible ? 'flex' : 'none';
    if (visible) {
      this.populateVoiceSelect();
      this.renderWordsSection();
      this.sync();
    }
  }

  public sync(): void {
    const snap = this.engine.getSnapshot();
    const words = this.engine.getWords();

    this.wordSelect.innerHTML = '';
    words.forEach((entry, idx) => {
      const opt = document.createElement('option');
      opt.value = String(idx);
      opt.textContent = `${idx + 1}. ${entry.word}`;
      this.wordSelect.appendChild(opt);
    });
    const matchedIdx = words.findIndex((w) => w.id === snap.currentEntry.id);
    this.wordSelect.value = String(matchedIdx >= 0 ? matchedIdx : 0);

    const status = snap.isRoundComplete
      ? 'round-complete'
      : snap.isWordFailed
        ? 'word-failed'
        : snap.isWordComplete
          ? 'word-complete'
          : 'active';

    this.stateEl.textContent = [
      `word:     ${snap.currentEntry.word} (${Math.min(snap.completedWords + 1, snap.totalWords)}/${snap.totalWords}, queue ${snap.wordIndex + 1}/${snap.queueLength})`,
      `tier:     ${snap.currentEntry.difficulty}`,
      `typed:    "${snap.typedLetters.join('')}"`,
      `score:    ${snap.score}`,
      `mistakes: ${snap.mistakesOnWord} (total ${snap.totalMistakes})`,
      `strikes:  ${snap.consecutiveMistakes}/${snap.maxStrikes}`,
      `status:   ${status}`,
      `sentence: ${snap.currentEntry.sentence || '(none)'}`,
    ].join('\n');
  }

  private switchTab(tab: OverlayTab): void {
    const isWords = tab === 'words';
    this.wordsPanel.style.display = isWords ? 'flex' : 'none';
    this.debugPanel.style.display = isWords ? 'none' : 'flex';

    this.wordsTabBtn.classList.toggle('is-active', isWords);
    this.debugTabBtn.classList.toggle('is-active', !isWords);
  }

  private renderWordsSection(): void {
    this.renderFilterBar();
    this.renderWordList();
  }

  private renderFilterBar(): void {
    this.filterBar.innerHTML = '';
    const allWords = this.wordManager.getAllWords();
    const activeFilter = this.wordManager.getDifficultyFilter();
    const tiers: { id: DifficultyFilter; label: string; count: number }[] = [
      { id: 'all', label: 'All', count: allWords.length },
      {
        id: 'easy',
        label: 'Easy',
        count: allWords.filter((w) => w.difficulty === 'easy').length,
      },
      {
        id: 'medium',
        label: 'Med',
        count: allWords.filter((w) => w.difficulty === 'medium').length,
      },
      {
        id: 'hard',
        label: 'Hard',
        count: allWords.filter((w) => w.difficulty === 'hard').length,
      },
    ];

    for (const tier of tiers) {
      const btn = this.makeButton(
        `${tier.label} (${tier.count})`,
        () => {
          const result = this.wordManager.setDifficultyFilter(tier.id);
          if (!result.ok) {
            this.setStatus(result.error, true);
            return;
          }
          this.setStatus(`Showing ${tier.label} words (${result.words.length}).`, false);
          this.onWordsUpdated();
          this.renderWordsSection();
        },
        'to-btn to-filter-btn',
      );
      btn.classList.toggle('is-active', activeFilter === tier.id);
      this.filterBar.appendChild(btn);
    }
  }

  private renderWordList(): void {
    this.wordListEl.innerHTML = '';
    const allWords = this.wordManager.getAllWords();
    const activeFilter = this.wordManager.getDifficultyFilter();
    const visibleWords = (
      activeFilter === 'all'
        ? allWords
        : allWords.filter((w) => w.difficulty === activeFilter)
    ).sort((a, b) => a.word.localeCompare(b.word));

    const enabledInView = visibleWords.filter((w) =>
      this.wordManager.isWordEnabled(w),
    ).length;
    this.enabledCountEl.textContent = `A–Z List • Enabled: ${enabledInView} / ${visibleWords.length}`;
    const allEnabledInView =
      visibleWords.length > 0 && enabledInView === visibleWords.length;
    this.toggleAllBtn.textContent = allEnabledInView
      ? 'Toggle All (Off)'
      : 'Toggle All (On)';

    for (const entry of visibleWords) {
      const enabled = this.wordManager.isWordEnabled(entry);
      const row = document.createElement('div');
      row.className = 'to-word-row';
      if (!enabled) {
        row.classList.add('is-disabled');
      }

      const toggleBox = document.createElement('input');
      toggleBox.type = 'checkbox';
      toggleBox.className = 'to-word-check';
      toggleBox.checked = enabled;
      toggleBox.title = enabled
        ? `Disable "${entry.word}"`
        : `Enable "${entry.word}"`;
      toggleBox.addEventListener('change', () => {
        this.wordManager.setWordEnabled(entry.id, toggleBox.checked);
        this.notifyWordsChanged(
          toggleBox.checked
            ? `Enabled "${entry.word}".`
            : `Disabled "${entry.word}".`,
        );
      });

      const emoji = document.createElement('span');
      emoji.className = 'to-word-emoji';
      emoji.textContent = entry.emoji;

      const info = document.createElement('div');
      info.className = 'to-word-info';

      const topLine = document.createElement('div');
      topLine.className = 'to-word-top';

      const wordLabel = document.createElement('strong');
      wordLabel.className = 'to-word-label';
      wordLabel.textContent = entry.word;

      const badge = document.createElement('span');
      badge.className = 'to-word-badge';
      badge.dataset.tier = entry.difficulty;
      badge.textContent = entry.difficulty;

      topLine.append(wordLabel, badge);

      const sentencePreview = document.createElement('div');
      sentencePreview.className = 'to-word-preview';
      sentencePreview.textContent = entry.sentence || entry.hint;

      info.append(topLine, sentencePreview);

      const actionsWrap = document.createElement('div');
      actionsWrap.className = 'to-word-actions';

      const speakBtn = this.makeButton(
        '🔊',
        () => {
          if (!this.speech.isSupported()) {
            this.setStatus('Speech synthesis is not supported in this browser.', true);
            return;
          }
          if (this.speech.isMuted()) {
            this.setStatus('Audio is muted — unmute 🔊 in the header to preview.', true);
            return;
          }
          const ok = this.speech.speakWordAndSentence(entry.word, entry.sentence);
          this.setStatus(
            ok ? `Previewing "${entry.word}"...` : `Could not speak "${entry.word}".`,
            !ok,
          );
        },
        'to-btn to-btn-icon',
      );
      speakBtn.title = 'Hear word and sentence';
      speakBtn.setAttribute('aria-label', `Hear "${entry.word}"`);

      const editBtn = this.makeButton(
        'Edit',
        () => this.startEdit(entry),
        'to-btn to-btn-compact',
      );

      const deleteBtn = this.makeButton(
        '×',
        () => this.handleDeleteWord(entry),
        'to-btn to-btn-icon to-btn-danger',
      );
      deleteBtn.title = 'Remove word';
      deleteBtn.setAttribute('aria-label', `Remove "${entry.word}"`);
      if (allWords.length <= 1) {
        deleteBtn.disabled = true;
      }

      actionsWrap.append(speakBtn, editBtn, deleteBtn);
      row.append(toggleBox, emoji, info, actionsWrap);
      this.wordListEl.appendChild(row);
    }
  }

  private handleToggleAll(): void {
    const nextEnabled = this.wordManager.toggleAllEnabled();
    this.notifyWordsChanged(
      nextEnabled ? 'Turned all words on.' : 'Turned all words off.',
    );
  }

  private notifyWordsChanged(defaultMsg: string): void {
    const activeCount = this.wordManager.getActiveWords().length;
    if (activeCount === 0) {
      this.setStatus(
        '0 words enabled — check at least 1 word to update the active round.',
        true,
      );
    } else {
      this.setStatus(defaultMsg, false);
    }
    this.onWordsUpdated();
    this.renderWordsSection();
  }

  private startEdit(entry: WordEntry): void {
    this.editingWordId = entry.id;
    this.formTitleEl.textContent = `Editing "${entry.word}"`;
    this.saveWordBtn.textContent = 'Save Changes';
    this.cancelEditBtn.style.display = 'inline-flex';

    this.wordInput.value = entry.word;
    this.difficultySelect.value = entry.difficulty;
    this.emojiInput.value = entry.emoji;
    this.hintInput.value = entry.hint;
    this.sentenceInput.value = entry.sentence;
    this.setStatus('', false);
    this.wordInput.focus();
  }

  private resetForm(): void {
    this.editingWordId = null;
    this.formTitleEl.textContent = 'Add New Word';
    this.saveWordBtn.textContent = 'Add Word';
    this.cancelEditBtn.style.display = 'none';

    this.wordInput.value = '';
    this.difficultySelect.value = 'easy';
    this.emojiInput.value = '';
    this.hintInput.value = '';
    this.sentenceInput.value = '';
  }

  private handleSaveWord(): void {
    const draft = {
      word: this.wordInput.value,
      difficulty: this.difficultySelect.value as DifficultyTier,
      emoji: this.emojiInput.value,
      hint: this.hintInput.value,
      sentence: this.sentenceInput.value,
    };

    const result = this.editingWordId
      ? this.wordManager.updateWord(this.editingWordId, draft)
      : this.wordManager.addWord(draft);

    if (!result.ok) {
      this.setStatus(result.error, true);
      return;
    }

    const actionLabel = this.editingWordId ? 'Updated' : 'Added';
    this.resetForm();
    this.setStatus(`${actionLabel} "${result.entry.word}".`, false);
    this.onWordsUpdated();
    this.renderWordsSection();
  }

  private handleDeleteWord(entry: WordEntry): void {
    const result = this.wordManager.removeWord(entry.id);
    if (!result.ok) {
      this.setStatus(result.error, true);
      return;
    }
    if (this.editingWordId === entry.id) {
      this.resetForm();
    }
    this.setStatus(`Removed "${entry.word}".`, false);
    this.onWordsUpdated();
    this.renderWordsSection();
  }

  private handleExportJson(): void {
    const json = this.wordManager.exportToJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'spelling-words.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    this.setStatus('Exported spelling-words.json.', false);
  }

  private async handleImportFile(): Promise<void> {
    const file = this.importInput.files?.[0];
    this.importInput.value = '';
    if (!file) {
      return;
    }
    try {
      const text = await file.text();
      const result = this.wordManager.importFromJson(text);
      if (!result.ok) {
        this.setStatus(result.error, true);
        return;
      }
      this.resetForm();
      this.setStatus(`Imported ${result.count} words.`, false);
      this.onWordsUpdated();
      this.renderWordsSection();
    } catch {
      this.setStatus('Could not read the selected JSON file.', true);
    }
  }

  private handleResetStarter(): void {
    this.wordManager.resetToStarterWords();
    this.resetForm();
    this.setStatus('Restored starter word list.', false);
    this.onWordsUpdated();
    this.renderWordsSection();
  }

  private setStatus(message: string, isError: boolean): void {
    this.statusMsgEl.textContent = message;
    this.statusMsgEl.classList.toggle('is-error', isError);
  }

  private populateVoiceSelect(): void {
    const settings = this.speech.getSettings();
    const voices = this.speech.getAvailableVoices();
    const bestAuto = this.speech.getSelectedVoice();

    this.voiceSelect.innerHTML = '';

    const autoOpt = document.createElement('option');
    autoOpt.value = '';
    autoOpt.textContent = bestAuto
      ? `Auto (Best: ${bestAuto.name})`
      : 'Auto (Default system voice)';
    this.voiceSelect.appendChild(autoOpt);

    for (const voice of voices) {
      const opt = document.createElement('option');
      opt.value = voice.voiceURI;
      opt.textContent = `${voice.name} (${voice.lang})`;
      this.voiceSelect.appendChild(opt);
    }

    this.voiceSelect.value = settings.voiceURI ?? '';
  }

  private makeInput(placeholder: string): HTMLInputElement {
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'to-input';
    input.placeholder = placeholder;
    return input;
  }

  private makeSelect(): HTMLSelectElement {
    const select = document.createElement('select');
    select.className = 'to-select';
    return select;
  }

  private makeSliderRow(
    labelText: string,
    min: number,
    max: number,
    step: number,
    initial: number,
    onChange: (value: number) => void,
  ): { row: HTMLDivElement; valueEl: HTMLSpanElement } {
    const row = document.createElement('div');
    row.className = 'to-slider-row';

    const label = document.createElement('span');
    label.className = 'to-slider-label';
    label.textContent = labelText;

    const input = document.createElement('input');
    input.type = 'range';
    input.className = 'to-slider-input';
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    input.value = String(initial);

    const valueEl = document.createElement('span');
    valueEl.className = 'to-slider-val';
    valueEl.textContent = initial.toFixed(2);

    input.addEventListener('input', () => {
      onChange(Number(input.value));
    });

    row.append(label, input, valueEl);
    return { row, valueEl };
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
}
