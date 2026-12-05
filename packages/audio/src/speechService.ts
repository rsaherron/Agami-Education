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
  onstart?: ((event: unknown) => void) | null;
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

export interface SpeakOptions {
  /**
   * When true, plays speech even if the service is currently muted
   * (e.g. when the user explicitly clicks a speaker button).
   */
  ignoreMute?: boolean;
  /** Called when playback starts (once per sequence for speakWordAndSentence). */
  onStart?: () => void;
  /** Called when playback finishes (after the final utterance in speakWordAndSentence). */
  onEnd?: () => void;
  /** Called if utterance playback errors or speechSynthesis.speak throws synchronously. */
  onError?: (event: unknown) => void;
}

export const DEFAULT_SPEECH_SETTINGS: Readonly<SpeechSettings> = {
  lang: 'en-US',
  rate: 0.9,
  pitch: 1.04,
  volume: 1.0,
  voiceURI: null,
};

export const UK_AU_FEMALE_SPEECH_DEFAULTS: Readonly<
  Pick<SpeechSettings, 'rate' | 'pitch'>
> = {
  rate: 0.96,
  pitch: 0.92,
};

export interface SpeechServiceDeps {
  synth?: SpeechSynthesisLike | null;
  createUtterance?: (text: string) => UtteranceLike;
  initialSettings?: Partial<SpeechSettings>;
  sentencePauseMs?: number;
  scheduleTimeout?: (fn: () => void, ms: number) => ReturnType<typeof setTimeout>;
  clearScheduledTimeout?: (id: ReturnType<typeof setTimeout>) => void;
}

const UK_AU_LANG_RE = /^en-(gb|au)(?:-|$)/;
const UK_AU_FEMALE_VOICE_RE =
  /\b(female|libby|sonia|maisie|hazel|susan|kate|martha|serena|stephanie|amy|emma|natasha|karen|catherine|hayley|fiona|moira|olivia|chloe|freya|mia|sophie|charlotte|matilda|nicole|abbi|bella|hollie|annette|carly|elsie|joanne|kim|tina)\b/i;
const MALE_VOICE_RE =
  /\b(male|ryan|george|daniel|arthur|oliver|thomas|william|james|gordon|lee|brian|harry|alfie|elliot|ethan|noah|darren|duncan|ken|neil|tim|malcolm|jamie|russell|david|mark|guy|davis|richard)\b/i;
const NATURAL_VOICE_RE = /(natural|neural|enhanced|premium|wavenet|studio)/i;
const HIGH_QUALITY_VOICE_RE =
  /(natural|neural|enhanced|premium|wavenet|studio|google uk english female|google us english|samantha|ava|allison|susan|aria|jenny|ana|guy|sara|karen|moira|tessa|libby|sonia|maisie|hazel|kate|martha|serena|stephanie|amy|emma|natasha|catherine|hayley|fiona|olivia|chloe|freya|mia|sophie|charlotte|matilda|nicole)/i;
const CHILD_CLARITY_VOICE_RE =
  /(libby|sonia|maisie|natasha|google uk english female|karen|kate|serena|martha|aria|jenny|ana|samantha|google us english|natural)/i;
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

function normalizeVoiceName(name: string): string {
  return name.replace(/[_-]+/g, ' ').replace(/([a-z])(Neural)\b/g, '$1 $2');
}

export function isPreferredUkAuFemaleVoice(voice: VoiceLike): boolean {
  const voiceNorm = normalizeLang(voice.lang);
  if (!UK_AU_LANG_RE.test(voiceNorm)) {
    return false;
  }
  const normalizedName = normalizeVoiceName(voice.name);
  if (ROBOTIC_VOICE_RE.test(normalizedName)) {
    return false;
  }
  if (MALE_VOICE_RE.test(normalizedName)) {
    return false;
  }
  return UK_AU_FEMALE_VOICE_RE.test(normalizedName);
}

export function scoreVoice(voice: VoiceLike, targetLang: string): number {
  const targetNorm = normalizeLang(targetLang);
  const targetBase = getBaseLang(targetLang);
  const voiceNorm = normalizeLang(voice.lang);
  const voiceBase = getBaseLang(voice.lang);
  const normalizedName = normalizeVoiceName(voice.name);

  let score = 0;

  if (targetNorm && voiceNorm === targetNorm) {
    score += 50;
  } else if (targetBase && voiceBase === targetBase) {
    score += 20;
  } else if (targetBase) {
    score -= 100;
  }

  if (ROBOTIC_VOICE_RE.test(normalizedName)) {
    score -= 120;
  } else {
    if (targetBase === 'en' && isPreferredUkAuFemaleVoice(voice)) {
      score += 75;
    }
    if (HIGH_QUALITY_VOICE_RE.test(normalizedName)) {
      score += 40;
    }
    if (NATURAL_VOICE_RE.test(normalizedName)) {
      score += 25;
    }
    if (CHILD_CLARITY_VOICE_RE.test(normalizedName)) {
      score += 10;
    }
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
  private hasCustomRate: boolean;
  private hasCustomPitch: boolean;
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
    this.hasCustomRate = deps.initialSettings?.rate !== undefined;
    this.hasCustomPitch = deps.initialSettings?.pitch !== undefined;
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
    if (partial.rate !== undefined) {
      this.hasCustomRate = true;
    }
    if (partial.pitch !== undefined) {
      this.hasCustomPitch = true;
    }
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

  public speakText(text: string, options?: SpeakOptions): boolean {
    const trimmed = text.trim();
    const ignoreMute = options?.ignoreMute === true;
    if (!trimmed || (this.muted && !ignoreMute) || !this.synth) {
      return false;
    }

    this.cancel();
    const gen = this.speechGeneration;
    return this.speakUtterance(trimmed, this.settings.rate, gen, {
      onStart: options?.onStart,
      onEnd: options?.onEnd,
      onError: options?.onError,
    });
  }

  public speakWord(word: string, options?: SpeakOptions): boolean {
    return this.speakText(word, options);
  }

  public speakSentence(sentence: string, options?: SpeakOptions): boolean {
    const trimmed = sentence.trim();
    const ignoreMute = options?.ignoreMute === true;
    if (!trimmed || (this.muted && !ignoreMute) || !this.synth) {
      return false;
    }

    this.cancel();
    const gen = this.speechGeneration;
    const sentenceRate = clamp(this.settings.rate + 0.04, 0.5, 1.4);
    return this.speakUtterance(trimmed, sentenceRate, gen, {
      onStart: options?.onStart,
      onEnd: options?.onEnd,
      onError: options?.onError,
    });
  }

  public speakWordAndSentence(
    word: string,
    sentence?: string,
    options?: SpeakOptions,
  ): boolean {
    const trimmedWord = word.trim();
    const trimmedSentence = sentence?.trim() ?? '';
    const ignoreMute = options?.ignoreMute === true;

    if (!trimmedSentence) {
      return this.speakWord(trimmedWord, options);
    }
    if (!trimmedWord) {
      return this.speakSentence(trimmedSentence, options);
    }
    if ((this.muted && !ignoreMute) || !this.synth) {
      return false;
    }

    this.cancel();
    const gen = this.speechGeneration;
    const sentenceRate = clamp(this.settings.rate + 0.04, 0.5, 1.4);

    return this.speakUtterance(trimmedWord, this.settings.rate, gen, {
      onStart: options?.onStart,
      onError: options?.onError,
      onEnd: () => {
        if (gen !== this.speechGeneration || (this.muted && !ignoreMute)) {
          return;
        }
        this.pendingPauseTimer = this.scheduleTimeout(() => {
          this.pendingPauseTimer = null;
          if (gen !== this.speechGeneration || (this.muted && !ignoreMute)) {
            return;
          }
          this.speakUtterance(trimmedSentence, sentenceRate, gen, {
            onEnd: options?.onEnd,
            onError: options?.onError,
          });
        }, this.sentencePauseMs);
      },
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

    this.applyAutoVoiceDefaults();

    const available = this.getAvailableVoices();
    for (const listener of this.listeners) {
      listener(available);
    }
  }

  private applyAutoVoiceDefaults(): void {
    if (this.settings.voiceURI !== null) {
      return;
    }
    const selectedVoice = this.getSelectedVoice();
    if (!selectedVoice || !isPreferredUkAuFemaleVoice(selectedVoice)) {
      return;
    }
    if (!this.hasCustomRate) {
      this.settings = sanitizeSettings({
        ...this.settings,
        rate: UK_AU_FEMALE_SPEECH_DEFAULTS.rate,
      });
    }
    if (!this.hasCustomPitch) {
      this.settings = sanitizeSettings({
        ...this.settings,
        pitch: UK_AU_FEMALE_SPEECH_DEFAULTS.pitch,
      });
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
    gen: number,
    hooks?: {
      onStart?: () => void;
      onEnd?: () => void;
      onError?: (event: unknown) => void;
    },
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
      if (hooks?.onStart) {
        const onStart = hooks.onStart;
        utterance.onstart = () => {
          if (gen === this.speechGeneration) {
            onStart();
          }
        };
      }
      if (hooks?.onEnd) {
        const onEnd = hooks.onEnd;
        utterance.onend = () => {
          if (gen === this.speechGeneration) {
            onEnd();
          }
        };
      }
      if (hooks?.onError) {
        const onError = hooks.onError;
        utterance.onerror = (event: unknown) => {
          if (gen === this.speechGeneration) {
            onError(event);
          }
        };
      }
      if (this.synth.paused && typeof this.synth.resume === 'function') {
        this.synth.resume();
      }
      this.synth.speak(utterance);
      return true;
    } catch (error) {
      if (gen === this.speechGeneration) {
        hooks?.onError?.(error);
      }
      return false;
    }
  }
}
