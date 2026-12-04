import { describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_SPEECH_SETTINGS,
  SpeechService,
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

describe('voice ranking and selection', () => {
  it('prefers high-quality en-US natural/native voices over robotic or foreign voices', () => {
    const espeak = makeVoice({ name: 'eSpeak English', lang: 'en-US', localService: true });
    const french = makeVoice({ name: 'Amelie Natural', lang: 'fr-FR', localService: true });
    const uk = makeVoice({ name: 'Microsoft Libby Online (Natural)', lang: 'en-GB' });
    const aria = makeVoice({
      name: 'Microsoft Aria Online (Natural) - English (United States)',
      lang: 'en-US',
      localService: false,
    });

    const ranked = rankVoices([espeak, french, uk, aria], 'en-US');
    expect(ranked.map((v) => v.name)).toEqual([aria.name, uk.name, espeak.name]);
    expect(selectBestVoice([espeak, french, uk, aria], 'en-US')?.name).toBe(aria.name);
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
});
