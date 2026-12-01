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

    this.root = document.createElement('div');
    this.root.id = 'teacher-overlay';
    for (const evtName of ['pointerdown', 'mousedown', 'touchstart', 'click'] as const) {
      this.root.addEventListener(evtName, (event) => {
        event.stopPropagation();
      });
    }
    Object.assign(this.root.style, {
      position: 'fixed',
      top: '12px',
      right: '12px',
      width: 'min(390px, calc(100vw - 24px))',
      maxHeight: 'calc(100vh - 24px)',
      display: 'none',
      flexDirection: 'column',
      padding: '12px 14px',
      borderRadius: '12px',
      background: 'rgba(15, 23, 42, 0.96)',
      color: '#e2e8f0',
      border: '1px solid #38bdf8',
      boxShadow: '0 12px 32px rgba(0, 0, 0, 0.55)',
      fontFamily: 'system-ui, -apple-system, Segoe UI, sans-serif',
      fontSize: '13px',
      zIndex: '9999',
      overflow: 'hidden',
    });

    // Header
    const header = document.createElement('div');
    Object.assign(header.style, {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: '10px',
    });

    const title = document.createElement('div');
    title.textContent = 'Teacher Studio (~)';
    Object.assign(title.style, {
      fontWeight: '700',
      fontSize: '15px',
      color: '#38bdf8',
    });

    const headerRight = document.createElement('div');
    Object.assign(headerRight.style, {
      display: 'flex',
      alignItems: 'center',
      gap: '6px',
    });

    const storageBadge = document.createElement('span');
    const persistent = options.isPersistent?.() ?? false;
    storageBadge.textContent = persistent ? 'IndexedDB' : 'Session Only';
    storageBadge.title = persistent
      ? 'Changes are saved automatically to IndexedDB.'
      : 'Browser storage is restricted; changes apply to this session only.';
    Object.assign(storageBadge.style, {
      fontSize: '10px',
      padding: '2px 6px',
      borderRadius: '999px',
      background: persistent ? 'rgba(16, 185, 129, 0.18)' : 'rgba(245, 158, 11, 0.18)',
      color: persistent ? '#34d399' : '#fbbf24',
      border: `1px solid ${persistent ? '#059669' : '#d97706'}`,
    });

    const closeBtn = this.makeButton('×', () => this.setVisible(false));
    closeBtn.style.padding = '2px 9px';
    closeBtn.style.fontSize = '15px';
    headerRight.append(storageBadge, closeBtn);
    header.append(title, headerRight);
    this.root.appendChild(header);

    // Tabs
    const tabRow = document.createElement('div');
    Object.assign(tabRow.style, {
      display: 'grid',
      gridTemplateColumns: '1fr 1fr',
      gap: '6px',
      marginBottom: '10px',
    });
    this.wordsTabBtn = this.makeButton('Words & Tiers', () => this.switchTab('words'));
    this.debugTabBtn = this.makeButton('Audio & Debug', () => this.switchTab('debug'));
    tabRow.append(this.wordsTabBtn, this.debugTabBtn);
    this.root.appendChild(tabRow);

    // Words Panel
    this.wordsPanel = document.createElement('div');
    Object.assign(this.wordsPanel.style, {
      display: 'flex',
      flexDirection: 'column',
      gap: '8px',
      overflowY: 'auto',
      paddingRight: '2px',
    });

    this.filterBar = document.createElement('div');
    Object.assign(this.filterBar.style, {
      display: 'grid',
      gridTemplateColumns: 'repeat(4, 1fr)',
      gap: '4px',
    });
    this.wordsPanel.appendChild(this.filterBar);

    // Add / Edit Form
    const formBox = document.createElement('div');
    Object.assign(formBox.style, {
      background: 'rgba(30, 41, 59, 0.85)',
      border: '1px solid #334155',
      borderRadius: '8px',
      padding: '9px',
      display: 'flex',
      flexDirection: 'column',
      gap: '6px',
    });

    this.formTitleEl = document.createElement('div');
    this.formTitleEl.textContent = 'Add New Word';
    Object.assign(this.formTitleEl.style, {
      fontWeight: '600',
      fontSize: '12px',
      color: '#7dd3fc',
    });
    formBox.appendChild(this.formTitleEl);

    const topRow = document.createElement('div');
    Object.assign(topRow.style, {
      display: 'grid',
      gridTemplateColumns: '1fr 94px 54px',
      gap: '6px',
    });

    this.wordInput = this.makeInput('Word (e.g. planet)');
    this.difficultySelect = this.makeSelect();
    (['easy', 'medium', 'hard'] as DifficultyTier[]).forEach((tier) => {
      const opt = document.createElement('option');
      opt.value = tier;
      opt.textContent = tier[0].toUpperCase() + tier.slice(1);
      this.difficultySelect.appendChild(opt);
    });
    this.emojiInput = this.makeInput('📝');
    this.emojiInput.maxLength = 4;
    this.emojiInput.style.textAlign = 'center';
    this.emojiInput.title = 'Emoji / Icon';

    topRow.append(this.wordInput, this.difficultySelect, this.emojiInput);
    formBox.appendChild(topRow);

    this.hintInput = this.makeInput('Hint (e.g. A world orbiting a star)');
    this.sentenceInput = this.makeInput('Sentence read aloud (e.g. Earth is a blue planet.)');
    formBox.append(this.hintInput, this.sentenceInput);

    const formBtnRow = document.createElement('div');
    Object.assign(formBtnRow.style, { display: 'flex', gap: '6px' });

    this.saveWordBtn = this.makeButton('Add Word', () => this.handleSaveWord());
    Object.assign(this.saveWordBtn.style, {
      flex: '1',
      background: '#0284c7',
      borderColor: '#38bdf8',
      fontWeight: '600',
    });

    this.cancelEditBtn = this.makeButton('Cancel', () => this.resetForm());
    this.cancelEditBtn.style.display = 'none';

    formBtnRow.append(this.saveWordBtn, this.cancelEditBtn);
    formBox.appendChild(formBtnRow);

    this.statusMsgEl = document.createElement('div');
    Object.assign(this.statusMsgEl.style, {
      fontSize: '12px',
      minHeight: '16px',
      color: '#34d399',
    });
    formBox.appendChild(this.statusMsgEl);
    this.wordsPanel.appendChild(formBox);

    // List Toolbar (Enabled count + Toggle All)
    const listToolbar = document.createElement('div');
    Object.assign(listToolbar.style, {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: '2px 2px',
    });

    this.enabledCountEl = document.createElement('span');
    Object.assign(this.enabledCountEl.style, {
      fontSize: '12px',
      color: '#cbd5e1',
      fontWeight: '600',
    });

    this.toggleAllBtn = this.makeButton('Toggle All', () => this.handleToggleAll());
    this.toggleAllBtn.style.fontSize = '11px';
    this.toggleAllBtn.style.padding = '3px 9px';

    listToolbar.append(this.enabledCountEl, this.toggleAllBtn);
    this.wordsPanel.appendChild(listToolbar);

    // Word List
    this.wordListEl = document.createElement('div');
    Object.assign(this.wordListEl.style, {
      display: 'flex',
      flexDirection: 'column',
      gap: '5px',
      maxHeight: '210px',
      overflowY: 'auto',
      paddingRight: '2px',
    });
    this.wordsPanel.appendChild(this.wordListEl);

    // Backup / Reset Footer
    const backupRow = document.createElement('div');
    Object.assign(backupRow.style, {
      display: 'grid',
      gridTemplateColumns: '1fr 1fr 1fr',
      gap: '6px',
      borderTop: '1px solid #334155',
      paddingTop: '8px',
    });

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
    Object.assign(this.debugPanel.style, {
      display: 'none',
      flexDirection: 'column',
      gap: '8px',
      overflowY: 'auto',
      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
      fontSize: '12px',
    });

    this.stateEl = document.createElement('pre');
    Object.assign(this.stateEl.style, {
      margin: '0',
      padding: '8px',
      background: 'rgba(30, 41, 59, 0.9)',
      borderRadius: '6px',
      whiteSpace: 'pre-wrap',
      lineHeight: '1.4',
    });
    this.debugPanel.appendChild(this.stateEl);

    const actions = document.createElement('div');
    Object.assign(actions.style, {
      display: 'grid',
      gridTemplateColumns: '1fr 1fr',
      gap: '6px',
    });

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
    Object.assign(jumpRow.style, { display: 'flex', gap: '6px', alignItems: 'center' });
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
    Object.assign(speechSection.style, {
      borderTop: '1px solid #334155',
      paddingTop: '10px',
      display: 'flex',
      flexDirection: 'column',
      gap: '7px',
    });

    const speechTitle = document.createElement('div');
    speechTitle.textContent = 'Speech Voice & Clarity';
    Object.assign(speechTitle.style, { fontWeight: 'bold', color: '#7dd3fc' });
    speechSection.appendChild(speechTitle);

    const voiceRow = document.createElement('div');
    Object.assign(voiceRow.style, { display: 'flex', gap: '6px', alignItems: 'center' });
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
    document.body.appendChild(this.root);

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
    this.root.style.display = visible ? 'flex' : 'none';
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
    this.wordSelect.value = String(snap.wordIndex);

    this.stateEl.textContent = [
      `word:     ${snap.currentEntry.word} (${snap.wordIndex + 1}/${snap.totalWords})`,
      `tier:     ${snap.currentEntry.difficulty}`,
      `typed:    "${snap.typedLetters.join('')}"`,
      `score:    ${snap.score}`,
      `mistakes: ${snap.mistakesOnWord} (total ${snap.totalMistakes})`,
      `status:   ${snap.isRoundComplete ? 'round-complete' : snap.isWordComplete ? 'word-complete' : 'active'}`,
      `sentence: ${snap.currentEntry.sentence || '(none)'}`,
    ].join('\n');
  }

  private switchTab(tab: OverlayTab): void {
    const isWords = tab === 'words';
    this.wordsPanel.style.display = isWords ? 'flex' : 'none';
    this.debugPanel.style.display = isWords ? 'none' : 'flex';

    this.styleTabButton(this.wordsTabBtn, isWords);
    this.styleTabButton(this.debugTabBtn, !isWords);
  }

  private styleTabButton(btn: HTMLButtonElement, active: boolean): void {
    btn.style.background = active ? '#0284c7' : '#1e293b';
    btn.style.borderColor = active ? '#38bdf8' : '#475569';
    btn.style.fontWeight = active ? '700' : '500';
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
      const btn = this.makeButton(`${tier.label} (${tier.count})`, () => {
        const result = this.wordManager.setDifficultyFilter(tier.id);
        if (!result.ok) {
          this.setStatus(result.error, true);
          return;
        }
        this.setStatus(`Showing ${tier.label} words (${result.words.length}).`, false);
        this.onWordsUpdated();
        this.renderWordsSection();
      });
      const isSelected = activeFilter === tier.id;
      btn.style.background = isSelected ? '#0284c7' : '#1e293b';
      btn.style.borderColor = isSelected ? '#38bdf8' : '#475569';
      btn.style.fontSize = '11px';
      btn.style.padding = '4px 6px';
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
      Object.assign(row.style, {
        display: 'flex',
        alignItems: 'center',
        gap: '6px',
        padding: '6px 8px',
        background: 'rgba(30, 41, 59, 0.75)',
        border: '1px solid #334155',
        borderRadius: '6px',
        opacity: enabled ? '1' : '0.55',
      });

      const toggleBox = document.createElement('input');
      toggleBox.type = 'checkbox';
      toggleBox.checked = enabled;
      toggleBox.title = enabled
        ? `Disable "${entry.word}"`
        : `Enable "${entry.word}"`;
      Object.assign(toggleBox.style, {
        cursor: 'pointer',
        accentColor: '#38bdf8',
        width: '15px',
        height: '15px',
        margin: '0',
      });
      toggleBox.addEventListener('change', () => {
        this.wordManager.setWordEnabled(entry.id, toggleBox.checked);
        this.notifyWordsChanged(
          toggleBox.checked
            ? `Enabled "${entry.word}".`
            : `Disabled "${entry.word}".`,
        );
      });

      const emoji = document.createElement('span');
      emoji.textContent = entry.emoji;
      emoji.style.fontSize = '16px';

      const info = document.createElement('div');
      Object.assign(info.style, { flex: '1', minWidth: '0' });

      const topLine = document.createElement('div');
      Object.assign(topLine.style, {
        display: 'flex',
        alignItems: 'center',
        gap: '6px',
      });

      const wordLabel = document.createElement('strong');
      wordLabel.textContent = entry.word;
      wordLabel.style.color = '#f8fafc';

      const badge = document.createElement('span');
      badge.textContent = entry.difficulty;
      Object.assign(badge.style, {
        fontSize: '10px',
        padding: '1px 5px',
        borderRadius: '4px',
        background: '#0f172a',
        color:
          entry.difficulty === 'easy'
            ? '#34d399'
            : entry.difficulty === 'medium'
              ? '#fbbf24'
              : '#f87171',
      });

      topLine.append(wordLabel, badge);

      const sentencePreview = document.createElement('div');
      sentencePreview.textContent = entry.sentence || entry.hint;
      Object.assign(sentencePreview.style, {
        fontSize: '11px',
        color: '#94a3b8',
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
      });

      info.append(topLine, sentencePreview);

      const speakBtn = this.makeButton('🔊', () => {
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
      });
      speakBtn.title = 'Hear word and sentence';
      speakBtn.style.padding = '3px 6px';

      const editBtn = this.makeButton('Edit', () => this.startEdit(entry));
      editBtn.style.padding = '3px 7px';

      const deleteBtn = this.makeButton('×', () => this.handleDeleteWord(entry));
      deleteBtn.title = 'Remove word';
      deleteBtn.style.padding = '3px 7px';
      deleteBtn.style.color = '#fca5a5';
      if (allWords.length <= 1) {
        deleteBtn.disabled = true;
        deleteBtn.style.opacity = '0.4';
      }

      row.append(toggleBox, emoji, info, speakBtn, editBtn, deleteBtn);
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
    this.cancelEditBtn.style.display = 'inline-block';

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
    this.statusMsgEl.style.color = isError ? '#f87171' : '#34d399';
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
    input.placeholder = placeholder;
    Object.assign(input.style, {
      background: '#0f172a',
      color: '#f8fafc',
      border: '1px solid #475569',
      borderRadius: '5px',
      padding: '5px 8px',
      fontSize: '12px',
      minWidth: '0',
    });
    return input;
  }

  private makeSelect(): HTMLSelectElement {
    const select = document.createElement('select');
    Object.assign(select.style, {
      flex: '1',
      minWidth: '0',
      background: '#0f172a',
      color: '#f8fafc',
      border: '1px solid #475569',
      borderRadius: '5px',
      padding: '5px',
      fontSize: '12px',
    });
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
    Object.assign(row.style, { display: 'flex', gap: '6px', alignItems: 'center' });

    const label = document.createElement('span');
    label.textContent = labelText;
    label.style.width = '44px';

    const input = document.createElement('input');
    input.type = 'range';
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    input.value = String(initial);
    input.style.flex = '1';

    const valueEl = document.createElement('span');
    valueEl.textContent = initial.toFixed(2);
    valueEl.style.width = '34px';
    valueEl.style.textAlign = 'right';

    input.addEventListener('input', () => {
      onChange(Number(input.value));
    });

    row.append(label, input, valueEl);
    return { row, valueEl };
  }

  private makeButton(label: string, onClick: () => void): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = label;
    Object.assign(btn.style, {
      background: '#1e293b',
      color: '#f8fafc',
      border: '1px solid #475569',
      borderRadius: '5px',
      padding: '5px 8px',
      cursor: 'pointer',
      fontSize: '12px',
    });
    btn.addEventListener('click', () => {
      onClick();
      btn.blur();
    });
    return btn;
  }
}
