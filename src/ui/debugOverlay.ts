import type { SpellingEngine } from '../curriculum/spellingEngine';

export interface DebugOverlayOptions {
  engine: SpellingEngine;
  onMutate: () => void;
}

export class DebugOverlay {
  private readonly engine: SpellingEngine;
  private readonly onMutate: () => void;
  private readonly root: HTMLDivElement;
  private readonly stateEl: HTMLPreElement;
  private readonly wordSelect: HTMLSelectElement;
  private visible = false;

  constructor(options: DebugOverlayOptions) {
    this.engine = options.engine;
    this.onMutate = options.onMutate;

    this.root = document.createElement('div');
    this.root.id = 'teacher-debug-overlay';
    Object.assign(this.root.style, {
      position: 'fixed',
      top: '12px',
      right: '12px',
      width: '290px',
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
        this.engine.reset();
        this.onMutate();
      }),
    );
    this.root.appendChild(actions);

    const jumpRow = document.createElement('div');
    Object.assign(jumpRow.style, { display: 'flex', gap: '6px', alignItems: 'center' });

    const jumpLabel = document.createElement('span');
    jumpLabel.textContent = 'Jump:';
    jumpRow.appendChild(jumpLabel);

    this.wordSelect = document.createElement('select');
    Object.assign(this.wordSelect.style, {
      flex: '1',
      background: '#1e293b',
      color: '#f8fafc',
      border: '1px solid #475569',
      borderRadius: '4px',
      padding: '4px',
      fontSize: '12px',
    });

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

    document.body.appendChild(this.root);
    this.sync();
  }

  public toggle(): void {
    this.setVisible(!this.visible);
  }

  public setVisible(visible: boolean): void {
    this.visible = visible;
    this.root.style.display = visible ? 'block' : 'none';
    if (visible) {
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
    ].join('\n');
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
