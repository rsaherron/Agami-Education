import { describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_SPEECH_SETTINGS,
  UK_AU_FEMALE_SPEECH_DEFAULTS,
  SpeechService,
  isPreferredUkAuFemaleVoice,
  rankVoices,
  selectBestVoice,
  type SpeechSynthesisLike,
  type UtteranceLike,
  type VoiceLike,
} from './speechService';

function makeVoice(overrides: Partial<VoiceLike> & { name: string; lang: string }): VoiceLike {
  return {
    voiceURI: overrides.voiceURI ?? overrides.name,
    localService: overrides.localService ?? false,
    default: overrides.default ?? false,
    ...overrides,
  };
}

function createFakeUtterance(text: string): UtteranceLike {
  return {
    text,
    lang: '',
    rate: 1,
    pitch: 1,
    volume: 1,
    voice: null,
    onstart: null,
    onend: null,
    onerror: null,
  };
}

class FakeSpeechSynthesis implements SpeechSynthesisLike {
  public voices: VoiceLike[];
  public spoken: UtteranceLike[] = [];
  public cancelCalls = 0;
  private listeners = new Map<string, Set<() => void>>();

  constructor(initialVoices: VoiceLike[] = []) {
    this.voices = initialVoices;
  }

  public getVoices(): readonly VoiceLike[] {
    return this.voices;
  }

  public speak(utterance: UtteranceLike): void {
    this.spoken.push(utterance);
  }

  public cancel(): void {
    this.cancelCalls += 1;
  }

  public addEventListener(type: string, listener: () => void): void {
    if (!this.listeners.has(type)) {
      this.listeners.set(type, new Set());
    }
    this.listeners.get(type)!.add(listener);
  }

  public removeEventListener(type: string, listener: () => void): void {
    this.listeners.get(type)?.delete(listener);
  }

  public emitVoicesChanged(newVoices: VoiceLike[]): void {
    this.voices = newVoices;
    for (const listener of this.listeners.get('voiceschanged') ?? []) {
      listener();
    }
  }
}

describe('isPreferredUkAuFemaleVoice', () => {
  it('identifies UK (en-GB) and Australian (en-AU) female voices including underscore and Neural names', () => {
    const expectedMatches = [
      makeVoice({ name: 'Microsoft Libby Online (Natural) - English (United Kingdom)', lang: 'en-GB' }),
      makeVoice({ name: 'Microsoft Sonia Online (Natural)', lang: 'en-GB' }),
      makeVoice({ name: 'Microsoft Maisie Online (Natural)', lang: 'en-GB' }),
      makeVoice({ name: 'Microsoft Hazel - English (United Kingdom)', lang: 'en-GB' }),
      makeVoice({ name: 'Microsoft Susan - English (United Kingdom)', lang: 'en-GB' }),
      makeVoice({ name: 'Kate', lang: 'en-GB' }),
      makeVoice({ name: 'Martha', lang: 'en-GB' }),
      makeVoice({ name: 'Serena', lang: 'en-GB' }),
      makeVoice({ name: 'Stephanie', lang: 'en-GB' }),
      makeVoice({ name: 'Amy', lang: 'en-GB' }),
      makeVoice({ name: 'Emma', lang: 'en-GB' }),
      makeVoice({ name: 'Google UK English Female', lang: 'en-GB' }),
      makeVoice({ name: 'Microsoft Natasha Online (Natural) - English (Australia)', lang: 'en-AU' }),
      makeVoice({ name: 'Karen', lang: 'en_AU' }),
      makeVoice({ name: 'Microsoft Catherine - English (Australia)', lang: 'en-AU' }),
      makeVoice({ name: 'Microsoft Hayley - English (Australia)', lang: 'en-AU' }),
      makeVoice({ name: 'Fiona', lang: 'en-GB' }),
      makeVoice({ name: 'Moira', lang: 'en-GB' }),
      makeVoice({ name: 'Olivia', lang: 'en-AU' }),
      makeVoice({ name: 'Chloe', lang: 'en-GB' }),
      makeVoice({ name: 'Freya', lang: 'en-AU' }),
      makeVoice({ name: 'Mia', lang: 'en-GB' }),
      makeVoice({ name: 'Sophie', lang: 'en-GB' }),
      makeVoice({ name: 'Charlotte', lang: 'en-GB' }),
      makeVoice({ name: 'en-GB-LibbyNeural', lang: 'en_GB' }),
    ];

    for (const voice of expectedMatches) {
      expect(isPreferredUkAuFemaleVoice(voice), voice.name).toBe(true);
    }
  });

  it('excludes male, robotic, generic, and non-UK/AU voices', () => {
    const excluded = [
      makeVoice({ name: 'Microsoft Ryan Online (Natural)', lang: 'en-GB' }),
      makeVoice({ name: 'Microsoft George - English (United Kingdom)', lang: 'en-GB' }),
      makeVoice({ name: 'Daniel', lang: 'en-GB' }),
      makeVoice({ name: 'Arthur', lang: 'en-GB' }),
      makeVoice({ name: 'Oliver', lang: 'en-GB' }),
      makeVoice({ name: 'Microsoft Thomas Online (Natural)', lang: 'en-GB' }),
      makeVoice({ name: 'Microsoft William Online (Natural)', lang: 'en-AU' }),
      makeVoice({ name: 'Microsoft James - English (Australia)', lang: 'en-AU' }),
      makeVoice({ name: 'Gordon', lang: 'en-AU' }),
      makeVoice({ name: 'Lee', lang: 'en-AU' }),
      makeVoice({ name: 'Brian', lang: 'en-GB' }),
      makeVoice({ name: 'Harry', lang: 'en-GB' }),
      makeVoice({ name: 'Google UK English Male', lang: 'en-GB' }),
      makeVoice({ name: 'en-GB-RyanNeural', lang: 'en-GB' }),
      makeVoice({ name: 'eSpeak English (UK) Female', lang: 'en-GB' }),
      makeVoice({ name: 'eSpeak Libby', lang: 'en-GB' }),
      makeVoice({ name: 'Karen (Compact)', lang: 'en-AU' }),
      makeVoice({ name: 'Default English', lang: 'en-AU' }),
      makeVoice({ name: 'Susan', lang: 'en-US' }),
      makeVoice({ name: 'Samantha', lang: 'en-US' }),
      makeVoice({ name: 'Amelie Natural', lang: 'fr-FR' }),
    ];

    for (const voice of excluded) {
      expect(isPreferredUkAuFemaleVoice(voice), `${voice.name} (${voice.lang})`).toBe(false);
    }
  });
});

describe('voice ranking and selection', () => {
  it('prefers high-quality UK/AU female voices over en-US, male, robotic, or foreign voices', () => {
    const espeak = makeVoice({ name: 'eSpeak English', lang: 'en-US', localService: true });
    const french = makeVoice({ name: 'Amelie Natural', lang: 'fr-FR', localService: true });
    const ukMale = makeVoice({ name: 'Microsoft Ryan Online (Natural)', lang: 'en-GB' });
    const ukFemale = makeVoice({ name: 'Microsoft Libby Online (Natural)', lang: 'en-GB' });
    const aria = makeVoice({
      name: 'Microsoft Aria Online (Natural) - English (United States)',
      lang: 'en-US',
      localService: false,
    });

    const ranked = rankVoices([espeak, french, ukMale, ukFemale, aria], 'en-US');
    expect(ranked.map((v) => v.name)).toEqual([
      ukFemale.name,
      aria.name,
      ukMale.name,
      espeak.name,
    ]);
    expect(selectBestVoice([espeak, french, ukMale, ukFemale, aria], 'en-US')?.name).toBe(
      ukFemale.name,
    );
  });

  it('prefers Australian female voices and Google UK English Female over en-US voices', () => {
    const samantha = makeVoice({
      name: 'Samantha Enhanced',
      lang: 'en-US',
      localService: true,
      default: true,
    });
    const googleUs = makeVoice({ name: 'Google US English', lang: 'en-US' });
    const googleUkMale = makeVoice({ name: 'Google UK English Male', lang: 'en-GB' });
    const googleUkFemale = makeVoice({ name: 'Google UK English Female', lang: 'en-GB' });
    const auFemale = makeVoice({
      name: 'Microsoft Natasha Online (Natural) - English (Australia)',
      lang: 'en-AU',
    });

    expect(
      selectBestVoice([samantha, googleUs, googleUkMale, googleUkFemale], 'en-US')?.name,
    ).toBe(googleUkFemale.name);
    expect(
      selectBestVoice([samantha, googleUkFemale, auFemale], 'en-US')?.name,
    ).toBe(auFemale.name);
  });

  it('prefers natural UK/AU female voices over non-neural local UK voices and excludes robotic UK voices', () => {
    const roboticUk = makeVoice({
      name: 'eSpeak Libby Natural',
      lang: 'en-GB',
      localService: true,
      default: true,
    });
    const hazel = makeVoice({
      name: 'Microsoft Hazel - English (United Kingdom)',
      lang: 'en-GB',
      localService: true,
    });
    const libby = makeVoice({
      name: 'Microsoft Libby Online (Natural)',
      lang: 'en-GB',
      localService: false,
    });
    const aria = makeVoice({
      name: 'Microsoft Aria Online (Natural)',
      lang: 'en-US',
      localService: false,
    });

    const ranked = rankVoices([roboticUk, hazel, libby, aria], 'en-US');
    expect(ranked.map((v) => v.name)).toEqual([
      libby.name,
      hazel.name,
      aria.name,
      roboticUk.name,
    ]);
    // Robotic UK voice never beats a natural en-US voice
    expect(selectBestVoice([roboticUk, aria], 'en-US')?.name).toBe(aria.name);
  });

  it('falls back gracefully to high-quality en-US voices when no UK/AU female voice is installed', () => {
    const ukMale = makeVoice({ name: 'Google UK English Male', lang: 'en-GB' });
    const daniel = makeVoice({ name: 'Daniel', lang: 'en-GB', localService: true });
    const aria = makeVoice({ name: 'Microsoft Aria Online (Natural)', lang: 'en-US' });
    const espeak = makeVoice({ name: 'eSpeak English', lang: 'en-US', localService: true });

    expect(selectBestVoice([ukMale, daniel, aria, espeak], 'en-US')?.name).toBe(aria.name);
  });

  it('normalizes underscore locale tags such as en_US', () => {
    const underscoreVoice = makeVoice({
      name: 'Samantha Enhanced',
      lang: 'en_US',
      localService: true,
    });
    const genericEn = makeVoice({
      name: 'Default English',
      lang: 'en-AU',
      localService: true,
      default: true,
    });

    expect(selectBestVoice([genericEn, underscoreVoice], 'en-US')?.voiceURI).toBe(
      underscoreVoice.voiceURI,
    );
  });

  it('honors preferredVoiceURI when present and falls back when missing', () => {
    const v1 = makeVoice({ name: 'Microsoft Aria Natural', lang: 'en-US', voiceURI: 'aria' });
    const v2 = makeVoice({ name: 'Microsoft Guy Natural', lang: 'en-US', voiceURI: 'guy' });

    expect(selectBestVoice([v1, v2], 'en-US', 'guy')?.voiceURI).toBe('guy');
    expect(selectBestVoice([v1, v2], 'en-US', 'missing-uri')?.voiceURI).toBe('aria');
    expect(selectBestVoice([], 'en-US')).toBeNull();
  });
});

describe('SpeechService', () => {
  it('applies child-friendly defaults and clamps rate, pitch, and volume', () => {
    const synth = new FakeSpeechSynthesis();
    const service = new SpeechService({ synth, createUtterance: createFakeUtterance });

    expect(service.getSettings()).toEqual(DEFAULT_SPEECH_SETTINGS);

    const updated = service.updateSettings({ rate: 5, pitch: 0.1, volume: -2 });
    expect(updated.rate).toBe(1.4);
    expect(updated.pitch).toBe(0.7);
    expect(updated.volume).toBe(0);
  });

  it('updates available voices and notifies listeners on voiceschanged', () => {
    const synth = new FakeSpeechSynthesis();
    const service = new SpeechService({ synth, createUtterance: createFakeUtterance });
    const listener = vi.fn();
    const unsubscribe = service.onVoicesChanged(listener);

    expect(service.getAvailableVoices()).toEqual([]);

    const samantha = makeVoice({ name: 'Samantha', lang: 'en-US', localService: true });
    synth.emitVoicesChanged([samantha]);

    expect(listener).toHaveBeenCalledTimes(1);
    expect(service.getSelectedVoice()?.name).toBe('Samantha');

    unsubscribe();
    synth.emitVoicesChanged([samantha]);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('speaks words, arbitrary prompt text, and sentences with selected voice and child-friendly settings', () => {
    const aria = makeVoice({ name: 'Microsoft Aria Natural', lang: 'en-US', voiceURI: 'aria' });
    const synth = new FakeSpeechSynthesis([aria]);
    const service = new SpeechService({ synth, createUtterance: createFakeUtterance });

    expect(service.speakWord('  rocket  ')).toBe(true);
    expect(synth.cancelCalls).toBe(1);
    expect(synth.spoken).toHaveLength(1);
    expect(synth.spoken[0]).toMatchObject({
      text: 'rocket',
      lang: 'en-US',
      rate: DEFAULT_SPEECH_SETTINGS.rate,
      pitch: DEFAULT_SPEECH_SETTINGS.pitch,
      volume: DEFAULT_SPEECH_SETTINGS.volume,
      voice: aria,
    });

    expect(service.speakText('  3 plus 4 equals what?  ')).toBe(true);
    expect(synth.cancelCalls).toBe(2);
    expect(synth.spoken).toHaveLength(2);
    expect(synth.spoken[1].text).toBe('3 plus 4 equals what?');
    expect(synth.spoken[1].rate).toBe(DEFAULT_SPEECH_SETTINGS.rate);

    expect(service.speakSentence('  The rocket zoomed up.  ')).toBe(true);
    expect(synth.cancelCalls).toBe(3);
    expect(synth.spoken).toHaveLength(3);
    expect(synth.spoken[2].text).toBe('The rocket zoomed up.');
    expect(synth.spoken[2].rate).toBeCloseTo(DEFAULT_SPEECH_SETTINGS.rate + 0.04, 5);
  });

  it('narrates word then sentence after pause, and aborts queued sentence on cancel or mute', () => {
    vi.useFakeTimers();
    try {
      const synth = new FakeSpeechSynthesis([
        makeVoice({ name: 'Samantha', lang: 'en-US', localService: true }),
      ]);
      const service = new SpeechService({
        synth,
        createUtterance: createFakeUtterance,
        sentencePauseMs: 250,
      });

      expect(service.speakWordAndSentence('cat', 'The cat slept.')).toBe(true);
      expect(synth.spoken).toHaveLength(1);
      expect(synth.spoken[0].text).toBe('cat');

      synth.spoken[0].onend?.({});
      vi.advanceTimersByTime(249);
      expect(synth.spoken).toHaveLength(1);

      vi.advanceTimersByTime(1);
      expect(synth.spoken).toHaveLength(2);
      expect(synth.spoken[1].text).toBe('The cat slept.');

      // Interrupt via cancel() before pause finishes
      service.speakWordAndSentence('sun', 'The sun shone.');
      expect(synth.spoken).toHaveLength(3);
      synth.spoken[2].onend?.({});
      service.cancel();
      vi.advanceTimersByTime(500);
      expect(synth.spoken).toHaveLength(3);

      // Interrupt via setMuted(true)
      service.speakWordAndSentence('frog', 'The frog hopped.');
      expect(synth.spoken).toHaveLength(4);
      service.setMuted(true);
      synth.spoken[3].onend?.({});
      vi.advanceTimersByTime(500);
      expect(synth.spoken).toHaveLength(4);
      expect(service.speakWord('frog')).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('allows explicit playback via ignoreMute while keeping the service muted', () => {
    vi.useFakeTimers();
    try {
      const synth = new FakeSpeechSynthesis([
        makeVoice({ name: 'Samantha', lang: 'en-US', localService: true }),
      ]);
      const service = new SpeechService({
        synth,
        createUtterance: createFakeUtterance,
        sentencePauseMs: 200,
      });

      service.setMuted(true);
      expect(service.speakWord('planet')).toBe(false);
      expect(service.speakSentence('Earth is a planet.')).toBe(false);
      expect(service.speakWordAndSentence('planet', 'Earth is a planet.')).toBe(false);
      expect(synth.spoken).toHaveLength(0);

      // Explicit speaker button clicks bypass mute without unmuting
      expect(service.speakWord('planet', { ignoreMute: true })).toBe(true);
      expect(service.isMuted()).toBe(true);
      expect(synth.spoken.map((u) => u.text)).toEqual(['planet']);

      expect(service.speakSentence('Earth is a planet.', { ignoreMute: true })).toBe(true);
      expect(synth.spoken.map((u) => u.text)).toEqual(['planet', 'Earth is a planet.']);

      expect(
        service.speakWordAndSentence('star', 'The star shines.', { ignoreMute: true }),
      ).toBe(true);
      expect(synth.spoken).toHaveLength(3);
      synth.spoken[2].onend?.({});
      vi.advanceTimersByTime(200);
      expect(synth.spoken).toHaveLength(4);
      expect(synth.spoken[3].text).toBe('The star shines.');
      expect(service.isMuted()).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it('handles missing or throwing speechSynthesis gracefully (iframe resilience)', () => {
    const unsupported = new SpeechService({
      synth: null,
      createUtterance: createFakeUtterance,
    });
    expect(unsupported.isSupported()).toBe(false);
    expect(unsupported.speakWord('cat')).toBe(false);
    expect(unsupported.speakText('2 plus 2 equals what?')).toBe(false);
    expect(unsupported.speakSentence('The cat sat.')).toBe(false);

    const throwingSynth: SpeechSynthesisLike = {
      getVoices() {
        throw new Error('Blocked');
      },
      speak() {
        throw new Error('Blocked');
      },
      cancel() {
        throw new Error('Blocked');
      },
    };
    const restricted = new SpeechService({
      synth: throwingSynth,
      createUtterance: createFakeUtterance,
    });
    expect(restricted.getAvailableVoices()).toEqual([]);
    expect(restricted.speakWord('cat')).toBe(false);
    expect(() => restricted.cancel()).not.toThrow();
  });

  it('automatically applies lower pitch and faster rate when a UK/AU female voice is available at construction', () => {
    const libby = makeVoice({
      name: 'Microsoft Libby Online (Natural) - English (United Kingdom)',
      lang: 'en-GB',
      voiceURI: 'libby',
    });
    const aria = makeVoice({
      name: 'Microsoft Aria Online (Natural) - English (United States)',
      lang: 'en-US',
      voiceURI: 'aria',
    });
    const synth = new FakeSpeechSynthesis([aria, libby]);
    const service = new SpeechService({ synth, createUtterance: createFakeUtterance });

    expect(service.getSelectedVoice()?.voiceURI).toBe('libby');
    expect(service.getSettings()).toEqual({
      ...DEFAULT_SPEECH_SETTINGS,
      rate: UK_AU_FEMALE_SPEECH_DEFAULTS.rate,
      pitch: UK_AU_FEMALE_SPEECH_DEFAULTS.pitch,
    });

    expect(service.speakWord('galaxy')).toBe(true);
    expect(synth.spoken[0]).toMatchObject({
      text: 'galaxy',
      voice: libby,
      lang: 'en-GB',
      rate: UK_AU_FEMALE_SPEECH_DEFAULTS.rate,
      pitch: UK_AU_FEMALE_SPEECH_DEFAULTS.pitch,
    });
  });

  it('automatically applies UK/AU female defaults on voiceschanged before notifying listeners', () => {
    const synth = new FakeSpeechSynthesis();
    const service = new SpeechService({ synth, createUtterance: createFakeUtterance });

    expect(service.getSettings()).toEqual(DEFAULT_SPEECH_SETTINGS);

    const observedSettings: Array<{ rate: number; pitch: number }> = [];
    service.onVoicesChanged(() => {
      const current = service.getSettings();
      observedSettings.push({ rate: current.rate, pitch: current.pitch });
    });

    const karen = makeVoice({ name: 'Karen', lang: 'en-AU', localService: true });
    const samantha = makeVoice({ name: 'Samantha', lang: 'en-US', localService: true });
    synth.emitVoicesChanged([samantha, karen]);

    expect(service.getSelectedVoice()?.name).toBe('Karen');
    expect(service.getSettings().rate).toBe(UK_AU_FEMALE_SPEECH_DEFAULTS.rate);
    expect(service.getSettings().pitch).toBe(UK_AU_FEMALE_SPEECH_DEFAULTS.pitch);
    expect(observedSettings).toEqual([
      {
        rate: UK_AU_FEMALE_SPEECH_DEFAULTS.rate,
        pitch: UK_AU_FEMALE_SPEECH_DEFAULTS.pitch,
      },
    ]);
  });

  it('keeps DEFAULT_SPEECH_SETTINGS when no UK/AU female voice is available', () => {
    const aria = makeVoice({ name: 'Microsoft Aria Online (Natural)', lang: 'en-US' });
    const ryan = makeVoice({ name: 'Microsoft Ryan Online (Natural)', lang: 'en-GB' });
    const synth = new FakeSpeechSynthesis([aria, ryan]);
    const service = new SpeechService({ synth, createUtterance: createFakeUtterance });

    expect(service.getSelectedVoice()?.name).toBe(aria.name);
    expect(service.getSettings()).toEqual(DEFAULT_SPEECH_SETTINGS);
  });

  it('preserves explicit initialSettings and updateSettings overrides for pitch and rate', () => {
    const libby = makeVoice({
      name: 'Microsoft Libby Online (Natural)',
      lang: 'en-GB',
      voiceURI: 'libby',
    });

    // Only rate customized at construction -> pitch still auto-adjusts
    const customRateOnly = new SpeechService({
      synth: new FakeSpeechSynthesis([libby]),
      createUtterance: createFakeUtterance,
      initialSettings: { rate: 0.8 },
    });
    expect(customRateOnly.getSettings().rate).toBe(0.8);
    expect(customRateOnly.getSettings().pitch).toBe(UK_AU_FEMALE_SPEECH_DEFAULTS.pitch);

    // Only pitch customized at construction -> rate still auto-adjusts
    const customPitchOnly = new SpeechService({
      synth: new FakeSpeechSynthesis([libby]),
      createUtterance: createFakeUtterance,
      initialSettings: { pitch: 1.15 },
    });
    expect(customPitchOnly.getSettings().rate).toBe(UK_AU_FEMALE_SPEECH_DEFAULTS.rate);
    expect(customPitchOnly.getSettings().pitch).toBe(1.15);

    // Saved settings applied via updateSettings before async voiceschanged must never be overwritten
    const asyncSynth = new FakeSpeechSynthesis();
    const withSavedSettings = new SpeechService({
      synth: asyncSynth,
      createUtterance: createFakeUtterance,
    });
    withSavedSettings.updateSettings({ rate: 0.85, pitch: 1.12 });
    asyncSynth.emitVoicesChanged([libby]);

    expect(withSavedSettings.getSelectedVoice()?.voiceURI).toBe('libby');
    expect(withSavedSettings.getSettings().rate).toBe(0.85);
    expect(withSavedSettings.getSettings().pitch).toBe(1.12);

    // Explicit non-null voiceURI does not trigger auto-voice defaults
    const explicitVoice = new SpeechService({
      synth: new FakeSpeechSynthesis([libby]),
      createUtterance: createFakeUtterance,
      initialSettings: { voiceURI: 'libby' },
    });
    expect(explicitVoice.getSettings().rate).toBe(DEFAULT_SPEECH_SETTINGS.rate);
    expect(explicitVoice.getSettings().pitch).toBe(DEFAULT_SPEECH_SETTINGS.pitch);
  });

  it('invokes onStart, onEnd, and onError hooks for speakWord and speakSentence', () => {
    const synth = new FakeSpeechSynthesis([
      makeVoice({ name: 'Samantha', lang: 'en-US', localService: true }),
    ]);
    const service = new SpeechService({ synth, createUtterance: createFakeUtterance });

    const wordStart = vi.fn();
    const wordEnd = vi.fn();
    const wordError = vi.fn();

    expect(
      service.speakWord('apple', {
        onStart: wordStart,
        onEnd: wordEnd,
        onError: wordError,
      }),
    ).toBe(true);
    synth.spoken[0].onstart?.({});
    synth.spoken[0].onend?.({});
    expect(wordStart).toHaveBeenCalledTimes(1);
    expect(wordEnd).toHaveBeenCalledTimes(1);
    expect(wordError).not.toHaveBeenCalled();

    const sentenceStart = vi.fn();
    const sentenceEnd = vi.fn();
    const sentenceError = vi.fn();
    const errorEvent = { error: 'not-allowed' };

    expect(
      service.speakSentence('The apple is crisp.', {
        onStart: sentenceStart,
        onEnd: sentenceEnd,
        onError: sentenceError,
      }),
    ).toBe(true);
    synth.spoken[1].onstart?.({});
    synth.spoken[1].onerror?.(errorEvent);
    expect(sentenceStart).toHaveBeenCalledTimes(1);
    expect(sentenceError).toHaveBeenCalledWith(errorEvent);
    expect(sentenceEnd).not.toHaveBeenCalled();

    // Synchronous throw from synth.speak calls onError and returns false
    const thrownErr = new Error('Autoplay blocked');
    const throwingSynth: SpeechSynthesisLike = {
      getVoices: () => [],
      speak: () => {
        throw thrownErr;
      },
      cancel: () => {},
    };
    const failingService = new SpeechService({
      synth: throwingSynth,
      createUtterance: createFakeUtterance,
    });
    const syncError = vi.fn();
    expect(failingService.speakWord('orbit', { onError: syncError })).toBe(false);
    expect(syncError).toHaveBeenCalledWith(thrownErr);
  });

  it('wires onStart once and onEnd after the final utterance in speakWordAndSentence, guarding against cancellation', () => {
    vi.useFakeTimers();
    try {
      const synth = new FakeSpeechSynthesis([
        makeVoice({ name: 'Samantha', lang: 'en-US', localService: true }),
      ]);
      const service = new SpeechService({
        synth,
        createUtterance: createFakeUtterance,
        sentencePauseMs: 200,
      });

      const onStart = vi.fn();
      const onEnd = vi.fn();
      const onError = vi.fn();

      expect(
        service.speakWordAndSentence('comet', 'A bright comet crossed the sky.', {
          onStart,
          onEnd,
          onError,
        }),
      ).toBe(true);

      // Word utterance starts and finishes; onStart fires once, onEnd has not fired yet
      synth.spoken[0].onstart?.({});
      expect(onStart).toHaveBeenCalledTimes(1);
      synth.spoken[0].onend?.({});
      expect(onEnd).not.toHaveBeenCalled();

      // Pause finishes and sentence utterance speaks
      vi.advanceTimersByTime(200);
      expect(synth.spoken).toHaveLength(2);
      synth.spoken[1].onstart?.({});
      expect(onStart).toHaveBeenCalledTimes(1);
      expect(onEnd).not.toHaveBeenCalled();

      // Sentence finishes -> onEnd now fires
      synth.spoken[1].onend?.({});
      expect(onEnd).toHaveBeenCalledTimes(1);
      expect(onError).not.toHaveBeenCalled();

      // Word without sentence fires onEnd after word completes
      const wordOnlyStart = vi.fn();
      const wordOnlyEnd = vi.fn();
      expect(
        service.speakWordAndSentence('moon', '', {
          onStart: wordOnlyStart,
          onEnd: wordOnlyEnd,
        }),
      ).toBe(true);
      synth.spoken[2].onstart?.({});
      synth.spoken[2].onend?.({});
      expect(wordOnlyStart).toHaveBeenCalledTimes(1);
      expect(wordOnlyEnd).toHaveBeenCalledTimes(1);

      // Cancelled mid-sequence (during pause or stale onend/onerror) never fires stale callbacks
      const cancelledEnd = vi.fn();
      const cancelledError = vi.fn();
      expect(
        service.speakWordAndSentence('star', 'The star glowed.', {
          onEnd: cancelledEnd,
          onError: cancelledError,
        }),
      ).toBe(true);
      synth.spoken[3].onend?.({});
      service.cancel();
      vi.advanceTimersByTime(300);
      synth.spoken[3].onerror?.({ error: 'canceled' });
      expect(cancelledEnd).not.toHaveBeenCalled();
      expect(cancelledError).not.toHaveBeenCalled();

      // Cancelled while sentence utterance is active ignores stale sentence onend
      const cancelledSentenceEnd = vi.fn();
      expect(
        service.speakWordAndSentence('nebula', 'A nebula shines in space.', {
          onEnd: cancelledSentenceEnd,
        }),
      ).toBe(true);
      synth.spoken[4].onend?.({});
      vi.advanceTimersByTime(200);
      expect(synth.spoken).toHaveLength(6);
      service.cancel();
      synth.spoken[5].onend?.({});
      expect(cancelledSentenceEnd).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });
});
