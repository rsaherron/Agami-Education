export interface VoiceLike {
  name: string;
  lang: string;
  voiceURI: string;
  localService?: boolean;
  default?: boolean;
}

export interface UtteranceLike {
  text: string;
  lang: string;
  rate: number;
  pitch: number;
  volume: number;
  voice: VoiceLike | null;
  onend: ((event: unknown) => void) | null;
  onerror: ((event: unknown) => void) | null;
}

export interface SpeechSynthesisLike {
  getVoices(): readonly VoiceLike[];
  speak(utterance: UtteranceLike): void;
  cancel(): void;
  resume?(): void;
  paused?: boolean;
  addEventListener?(type: string, listener: () => void): void;
  removeEventListener?(type: string, listener: () => void): void;
  onvoiceschanged?: (() => void) | null;
}

export interface SpeechSettings {
  lang: string;
  rate: number;
  pitch: number;
  volume: number;
  voiceURI: string | null;
}

export const DEFAULT_SPEECH_SETTINGS: Readonly<SpeechSettings> = {
  lang: 'en-US',
  rate: 0.82,
  pitch: 1.08,
  volume: 1.0,
  voiceURI: null,
};

export interface SpeechServiceDeps {
  synth?: SpeechSynthesisLike | null;
  createUtterance?: (text: string) => UtteranceLike;
  initialSettings?: Partial<SpeechSettings>;
  sentencePauseMs?: number;
  scheduleTimeout?: (fn: () => void, ms: number) => ReturnType<typeof setTimeout>;
  clearScheduledTimeout?: (id: ReturnType<typeof setTimeout>) => void;
}

const HIGH_QUALITY_VOICE_RE =
  /(natural|neural|enhanced|premium|google us english|samantha|ava|allison|susan|aria|jenny|ana|guy|sara|karen|moira|tessa)/i;
const CHILD_CLARITY_VOICE_RE = /(aria|jenny|ana|samantha|google us english|natural)/i;
const ROBOTIC_VOICE_RE =
  /(espeak|festival|mbrola|compact|novelty|whisper|trinoids|zarvox|boing|bubbles|cellos|bad news|good news|albert|bahh|bells|deranged|hysterical|pipe organ)/i;

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function normalizeLang(lang: string): string {
  return lang.trim().replace(/_/g, '-').toLowerCase();
}

function getBaseLang(lang: string): string {
  const normalized = normalizeLang(lang);
  const dashIdx = normalized.indexOf('-');
  return dashIdx === -1 ? normalized : normalized.slice(0, dashIdx);
}

export function scoreVoice(voice: VoiceLike, targetLang: string): number {
  const targetNorm = normalizeLang(targetLang);
  const targetBase = getBaseLang(targetLang);
  const voiceNorm = normalizeLang(voice.lang);
  const voiceBase = getBaseLang(voice.lang);

  let score = 0;

  if (targetNorm && voiceNorm === targetNorm) {
    score += 50;
  } else if (targetBase && voiceBase === targetBase) {
    score += 20;
  } else if (targetBase) {
    score -= 100;
  }

  if (HIGH_QUALITY_VOICE_RE.test(voice.name)) {
    score += 40;
  }
  if (CHILD_CLARITY_VOICE_RE.test(voice.name)) {
    score += 10;
  }
  if (ROBOTIC_VOICE_RE.test(voice.name)) {
    score -= 80;
  }

  if (voice.localService === true) {
    score += 8;
  }
  if (voice.default === true) {
    score += 3;
  }

  return score;
}

export function rankVoices(voices: readonly VoiceLike[], targetLang: string): VoiceLike[] {
  const targetBase = getBaseLang(targetLang);
  const baseMatches = targetBase
    ? voices.filter((v) => getBaseLang(v.lang) === targetBase)
    : [...voices];
  const pool = baseMatches.length > 0 ? baseMatches : [...voices];

  return [...pool].sort((a, b) => {
    const scoreDiff = scoreVoice(b, targetLang) - scoreVoice(a, targetLang);
    if (scoreDiff !== 0) {
      return scoreDiff;
    }
    return a.name.localeCompare(b.name);
  });
}

export function selectBestVoice(
  voices: readonly VoiceLike[],
  targetLang: string,
  preferredVoiceURI?: string | null,
): VoiceLike | null {
  if (voices.length === 0) {
    return null;
  }

  if (preferredVoiceURI) {
    const preferred = voices.find((v) => v.voiceURI === preferredVoiceURI);
    if (preferred) {
      return preferred;
    }
  }

  return rankVoices(voices, targetLang)[0] ?? null;
}

function getDefaultSynth(): SpeechSynthesisLike | null {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    return window.speechSynthesis as unknown as SpeechSynthesisLike;
  }
  return null;
}

function defaultCreateUtterance(text: string): UtteranceLike {
  return new SpeechSynthesisUtterance(text) as unknown as UtteranceLike;
}

function sanitizeSettings(input?: Partial<SpeechSettings>): SpeechSettings {
  return {
    lang: input?.lang?.trim() || DEFAULT_SPEECH_SETTINGS.lang,
    rate: clamp(input?.rate ?? DEFAULT_SPEECH_SETTINGS.rate, 0.5, 1.4),
    pitch: clamp(input?.pitch ?? DEFAULT_SPEECH_SETTINGS.pitch, 0.7, 1.5),
    volume: clamp(input?.volume ?? DEFAULT_SPEECH_SETTINGS.volume, 0, 1),
    voiceURI:
      input?.voiceURI === undefined ? DEFAULT_SPEECH_SETTINGS.voiceURI : input.voiceURI,
  };
}

/**
 * Manages Web Speech API voice selection, child-friendly speech parameters,
 * and word/sentence/prompt narration with restricted-iframe resilience.
 */
export class SpeechService {
  private readonly synth: SpeechSynthesisLike | null;
  private readonly createUtterance: (text: string) => UtteranceLike;
  private readonly sentencePauseMs: number;
  private readonly scheduleTimeout: (fn: () => void, ms: number) => ReturnType<typeof setTimeout>;
  private readonly clearScheduledTimeout: (id: ReturnType<typeof setTimeout>) => void;

  private settings: SpeechSettings;
  private muted = false;
  private voices: VoiceLike[] = [];
  private listeners = new Set<(voices: VoiceLike[]) => void>();
  private speechGeneration = 0;
  private pendingPauseTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly handleVoicesChangedBound: () => void;
  private usedPropertyListener = false;

  constructor(deps: SpeechServiceDeps = {}) {
    this.synth = deps.synth === undefined ? getDefaultSynth() : deps.synth;
    this.createUtterance = deps.createUtterance ?? defaultCreateUtterance;
    this.sentencePauseMs = Math.max(0, deps.sentencePauseMs ?? 280);
    this.scheduleTimeout =
      deps.scheduleTimeout ?? ((fn, ms) => setTimeout(fn, ms));
    this.clearScheduledTimeout =
      deps.clearScheduledTimeout ?? ((id) => clearTimeout(id));
    this.settings = sanitizeSettings(deps.initialSettings);

    this.handleVoicesChangedBound = () => {
      this.refreshVoices();
    };

    this.refreshVoices();
    this.subscribeToSynthVoicesChanged();
  }

  public isSupported(): boolean {
    return this.synth !== null;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.cancel();
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public getSettings(): SpeechSettings {
    return { ...this.settings };
  }

  public updateSettings(partial: Partial<SpeechSettings>): SpeechSettings {
    this.settings = sanitizeSettings({
      ...this.settings,
      ...partial,
    });
    return this.getSettings();
  }

  public getAvailableVoices(langPrefix?: string): VoiceLike[] {
    if (langPrefix === '') {
      return [...this.voices].sort((a, b) => {
        const scoreDiff =
          scoreVoice(b, this.settings.lang) - scoreVoice(a, this.settings.lang);
        return scoreDiff !== 0 ? scoreDiff : a.name.localeCompare(b.name);
      });
    }
    const target = langPrefix ?? this.settings.lang;
    return rankVoices(this.voices, target);
  }

  public getSelectedVoice(): VoiceLike | null {
    return selectBestVoice(
      this.voices,
      this.settings.lang,
      this.settings.voiceURI,
    );
  }

  public onVoicesChanged(listener: (voices: VoiceLike[]) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public cancel(): void {
    this.speechGeneration += 1;
    if (this.pendingPauseTimer !== null) {
      this.clearScheduledTimeout(this.pendingPauseTimer);
      this.pendingPauseTimer = null;
    }
    if (!this.synth) {
      return;
    }
    try {
      this.synth.cancel();
    } catch {
      // Ignore errors in restricted iframe or sandboxed environments
    }
  }

  public speakText(text: string): boolean {
    const trimmed = text.trim();
    if (!trimmed || this.muted || !this.synth) {
      return false;
    }

    this.cancel();
    return this.speakUtterance(trimmed, this.settings.rate);
  }

  public speakWord(word: string): boolean {
    return this.speakText(word);
  }

  public speakSentence(sentence: string): boolean {
    const trimmed = sentence.trim();
    if (!trimmed || this.muted || !this.synth) {
      return false;
    }

    this.cancel();
    const sentenceRate = clamp(this.settings.rate + 0.04, 0.5, 1.4);
    return this.speakUtterance(trimmed, sentenceRate);
  }

  public speakWordAndSentence(word: string, sentence?: string): boolean {
    const trimmedWord = word.trim();
    const trimmedSentence = sentence?.trim() ?? '';

    if (!trimmedSentence) {
      return this.speakWord(trimmedWord);
    }
    if (!trimmedWord) {
      return this.speakSentence(trimmedSentence);
    }
    if (this.muted || !this.synth) {
      return false;
    }

    this.cancel();
    const gen = this.speechGeneration;
    const sentenceRate = clamp(this.settings.rate + 0.04, 0.5, 1.4);

    return this.speakUtterance(trimmedWord, this.settings.rate, () => {
      if (gen !== this.speechGeneration || this.muted) {
        return;
      }
      this.pendingPauseTimer = this.scheduleTimeout(() => {
        this.pendingPauseTimer = null;
        if (gen !== this.speechGeneration || this.muted) {
          return;
        }
        this.speakUtterance(trimmedSentence, sentenceRate);
      }, this.sentencePauseMs);
    });
  }

  public dispose(): void {
    this.cancel();
    this.listeners.clear();
    if (!this.synth) {
      return;
    }
    try {
      if (this.synth.removeEventListener && !this.usedPropertyListener) {
        this.synth.removeEventListener('voiceschanged', this.handleVoicesChangedBound);
      } else if (
        this.usedPropertyListener &&
        this.synth.onvoiceschanged === this.handleVoicesChangedBound
      ) {
        this.synth.onvoiceschanged = null;
      }
    } catch {
      // Ignore cleanup errors in restricted environments
    }
  }

  private refreshVoices(): void {
    if (!this.synth) {
      this.voices = [];
      return;
    }
    try {
      const loaded = this.synth.getVoices();
      this.voices = Array.isArray(loaded) ? [...loaded] : [];
    } catch {
      this.voices = [];
    }

    const available = this.getAvailableVoices();
    for (const listener of this.listeners) {
      listener(available);
    }
  }

  private subscribeToSynthVoicesChanged(): void {
    if (!this.synth) {
      return;
    }
    try {
      if (typeof this.synth.addEventListener === 'function') {
        this.synth.addEventListener('voiceschanged', this.handleVoicesChangedBound);
        this.usedPropertyListener = false;
      } else {
        this.synth.onvoiceschanged = this.handleVoicesChangedBound;
        this.usedPropertyListener = true;
      }
    } catch {
      // Ignore listener subscription failures in restricted environments
    }
  }

  private speakUtterance(
    text: string,
    rate: number,
    onEnd?: () => void,
  ): boolean {
    if (!this.synth) {
      return false;
    }
    try {
      const utterance = this.createUtterance(text);
      const selectedVoice = this.getSelectedVoice();
      utterance.voice = selectedVoice;
      utterance.lang = selectedVoice?.lang || this.settings.lang;
      utterance.rate = rate;
      utterance.pitch = this.settings.pitch;
      utterance.volume = this.settings.volume;
      if (onEnd) {
        utterance.onend = () => {
          onEnd();
        };
      }
      if (this.synth.paused && typeof this.synth.resume === 'function') {
        this.synth.resume();
      }
      this.synth.speak(utterance);
      return true;
    } catch {
      return false;
    }
  }
}
