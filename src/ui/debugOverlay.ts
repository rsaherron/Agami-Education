import type { SpeechService } from '../audio/speechService';
import type { SpellingEngine } from '../curriculum/spellingEngine';

export interface DebugOverlayOptions {
  engine: SpellingEngine;
  speech: SpeechService;
  onMutate: () => void;
}

export class DebugOverlay {
  private readonly engine: SpellingEngine;
  private readonly speech: SpeechService;
  private readonly onMutate: () => void;
  private readonly root: HTMLDivElement;
  private readonly stateEl: HTMLPreElement;
  private readonly wordSelect: HTMLSelectElement;
  private readonly voiceSelect: HTMLSelectElement;
  private readonly rateValueEl: HTMLSpanElement;
  private readonly pitchValueEl: HTMLSpanElement;
  private visible = false;

  constructor(options: DebugOverlayOptions) {
    this.engine = options.engine;
    this.speech = options.speech;
    this.onMutate = options.onMutate;

    this.root = document.createElement('div');
    this.root.id = 'teacher-debug-overlay';
    Object.assign(this.root.style, {
      position: 'fixed',
      top: '12px',
      right: '12px',
      width: '310px',
      padding: '12px 14px',
      borderRadius: '10px',
      background: 'rgba(15, 23, 42, 0.94)',
      color: '#e2e8f0',
      border: '1px solid #38bdf8',
      boxShadow: '0 8px 24px rgba(0, 0, 0, 0.45)',
      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
      fontSize: '12px',
      zIndex: '9999',
      display: 'none',
    });

    const header = document.createElement('div');
    Object.assign(header.style, {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: '8px',
      fontWeight: 'bold',
      color: '#38bdf8',
    });
    header.textContent = 'Teacher / Debug Overlay (~)';

    const closeBtn = this.makeButton('×', () => this.setVisible(false));
    closeBtn.style.padding = '2px 7px';
    header.appendChild(closeBtn);
    this.root.appendChild(header);

    this.stateEl = document.createElement('pre');
    Object.assign(this.stateEl.style, {
      margin: '0 0 10px 0',
      padding: '8px',
      background: 'rgba(30, 41, 59, 0.9)',
      borderRadius: '6px',
      whiteSpace: 'pre-wrap',
      lineHeight: '1.4',
    });
    this.root.appendChild(this.stateEl);

    const actions = document.createElement('div');
    Object.assign(actions.style, {
      display: 'grid',
      gridTemplateColumns: '1fr 1fr',
      gap: '6px',
      marginBottom: '8px',
    });

    actions.appendChild(
      this.makeButton('Reveal Word', () => {
        this.engine.revealCurrentWord();
        this.onMutate();
      }),
    );
    actions.appendChild(
      this.makeButton('Skip Word', () => {
        this.engine.skipWord();
        this.onMutate();
      }),
    );
    actions.appendChild(
      this.makeButton('Prev Word', () => {
        const idx = this.engine.getSnapshot().wordIndex;
        this.engine.jumpToWord(Math.max(0, idx - 1));
        this.onMutate();
      }),
    );
    actions.appendChild(
      this.makeButton('Reset Round', () => {
        this.speech.cancel();
        this.engine.reset();
        this.onMutate();
      }),
    );
    this.root.appendChild(actions);

    const jumpRow = document.createElement('div');
    Object.assign(jumpRow.style, {
      display: 'flex',
      gap: '6px',
      alignItems: 'center',
      marginBottom: '10px',
    });

    const jumpLabel = document.createElement('span');
    jumpLabel.textContent = 'Jump:';
    jumpRow.appendChild(jumpLabel);

    this.wordSelect = this.makeSelect();
    this.engine.getWords().forEach((entry, idx) => {
      const opt = document.createElement('option');
      opt.value = String(idx);
      opt.textContent = `${idx + 1}. ${entry.word}`;
      this.wordSelect.appendChild(opt);
    });

    this.wordSelect.addEventListener('change', () => {
      this.engine.jumpToWord(Number(this.wordSelect.value));
      this.onMutate();
      this.wordSelect.blur();
    });

    jumpRow.appendChild(this.wordSelect);
    this.root.appendChild(jumpRow);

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
    Object.assign(speechTitle.style, {
      fontWeight: 'bold',
      color: '#7dd3fc',
    });
    speechSection.appendChild(speechTitle);

    const voiceRow = document.createElement('div');
    Object.assign(voiceRow.style, { display: 'flex', gap: '6px', alignItems: 'center' });
    const voiceLabel = document.createElement('span');
    voiceLabel.textContent = 'Voice:';
    this.voiceSelect = this.makeSelect();
    this.voiceSelect.addEventListener('change', () => {
      const val = this.voiceSelect.value;
      this.speech.updateSettings({ voiceURI: val === '' ? null : val });
      this.voiceSelect.blur();
    });
    voiceRow.appendChild(voiceLabel);
    voiceRow.appendChild(this.voiceSelect);
    speechSection.appendChild(voiceRow);

    const settings = this.speech.getSettings();
    const rateRow = this.makeSliderRow('Rate:', 0.6, 1.2, 0.05, settings.rate, (val) => {
      this.speech.updateSettings({ rate: val });
      this.rateValueEl.textContent = val.toFixed(2);
    });
    this.rateValueEl = rateRow.valueEl;
    speechSection.appendChild(rateRow.row);

    const pitchRow = this.makeSliderRow('Pitch:', 0.8, 1.3, 0.05, settings.pitch, (val) => {
      this.speech.updateSettings({ pitch: val });
      this.pitchValueEl.textContent = val.toFixed(2);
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

    this.root.appendChild(speechSection);
    document.body.appendChild(this.root);

    this.populateVoiceSelect();
    this.speech.onVoicesChanged(() => {
      this.populateVoiceSelect();
    });
    this.sync();
  }

  public toggle(): void {
    this.setVisible(!this.visible);
  }

  public setVisible(visible: boolean): void {
    this.visible = visible;
    this.root.style.display = visible ? 'block' : 'none';
    if (visible) {
      this.populateVoiceSelect();
      this.sync();
    }
  }

  public sync(): void {
    const snap = this.engine.getSnapshot();
    this.wordSelect.value = String(snap.wordIndex);
    this.stateEl.textContent = [
      `word:     ${snap.currentEntry.word} (${snap.wordIndex + 1}/${snap.totalWords})`,
      `typed:    "${snap.typedLetters.join('')}"`,
      `score:    ${snap.score}`,
      `mistakes: ${snap.mistakesOnWord} (total ${snap.totalMistakes})`,
      `status:   ${snap.isRoundComplete ? 'round-complete' : snap.isWordComplete ? 'word-complete' : 'active'}`,
      `sentence: ${snap.currentEntry.sentence}`,
    ].join('\n');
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

  private makeSelect(): HTMLSelectElement {
    const select = document.createElement('select');
    Object.assign(select.style, {
      flex: '1',
      minWidth: '0',
      background: '#1e293b',
      color: '#f8fafc',
      border: '1px solid #475569',
      borderRadius: '4px',
      padding: '4px',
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
