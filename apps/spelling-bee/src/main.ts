import { SoundEffects, SpeechService } from '@agami/audio';
import {
  DEFAULT_ROUND_LENGTH,
  SpellingEngine,
  type RoundLength,
} from './curriculum/spellingEngine';
import { STARTER_WORDS, type DifficultyTier } from './curriculum/wordList';
import { WordManager } from './curriculum/wordManager';
import { PersistenceStore } from './storage/persistenceStore';
import { SpellingView } from './ui/spellingView';
import { TeacherOverlay } from './ui/teacherOverlay';
import './ui/styles.css';

async function bootstrap(): Promise<void> {
  const root = document.getElementById('app');
  if (!root) {
    throw new Error('Missing #app container.');
  }

  const wordManager = new WordManager(STARTER_WORDS);
  const sound = new SoundEffects();
  const speech = new SpeechService();
  const storage = new PersistenceStore();

  await storage.init();

  const [savedWordState, savedAppSettings] = await Promise.all([
    storage.loadWordState(),
    storage.loadAppSettings(),
  ]);

  if (savedWordState && savedWordState.words.length > 0) {
    wordManager.replaceWords(savedWordState.words);
    if (savedWordState.enabledTiers && savedWordState.enabledTiers.length > 0) {
      wordManager.setEnabledTiers(savedWordState.enabledTiers);
    } else if (savedWordState.difficultyFilter) {
      wordManager.setDifficultyFilter(savedWordState.difficultyFilter);
    }
  }

  if (savedAppSettings) {
    speech.updateSettings(savedAppSettings.speech);
    sound.setMuted(savedAppSettings.muted);
    speech.setMuted(savedAppSettings.muted);
  }

  const initialRoundLength: RoundLength =
    savedAppSettings?.roundLength ?? DEFAULT_ROUND_LENGTH;
  const initialWords = wordManager.getActiveWords();
  const engine = new SpellingEngine(
    initialWords.length > 0 ? initialWords : wordManager.getAllWords(),
    Math.random,
    true,
    initialRoundLength,
    initialWords.length > 0 ? wordManager.getEnabledTiers() : undefined,
  );

  const persistWords = (): void => {
    void storage.saveWordState(
      wordManager.getAllWords(),
      wordManager.getDifficultyFilter(),
      wordManager.getEnabledTiers(),
    );
  };

  const persistSettings = (): void => {
    void storage.saveAppSettings(
      speech.getSettings(),
      sound.isMuted(),
      engine.getRoundLength(),
    );
  };

  wordManager.onChange(persistWords);

  let overlay: TeacherOverlay;
  let view: SpellingView;

  const handleRoundLengthChange = (nextLength: RoundLength): void => {
    speech.cancel();
    engine.setRoundLength(nextLength);
    persistSettings();
    view.refreshFromEngine();
    overlay?.sync();
  };

  const handleToggleTier = (tier: DifficultyTier): boolean => {
    const result = wordManager.toggleTier(tier);
    if (!result.ok) {
      return false;
    }
    const activeWords = wordManager.getActiveWords();
    if (activeWords.length > 0) {
      speech.cancel();
      engine.setWords(activeWords, wordManager.getEnabledTiers());
      view.refreshFromEngine();
      overlay?.sync();
    }
    return true;
  };

  view = new SpellingView({
    root,
    engine,
    sound,
    speech,
    onStateChange: () => {
      overlay?.sync();
    },
    onToggleTeacher: () => {
      overlay?.toggle();
    },
    isTeacherOpen: () => overlay?.isVisible() ?? false,
    onMuteChange: () => {
      persistSettings();
    },
    onRoundLengthChange: handleRoundLengthChange,
    getEnabledTiers: () => wordManager.getEnabledTiers(),
    onToggleTier: handleToggleTier,
  });

  overlay = new TeacherOverlay({
    engine,
    wordManager,
    speech,
    isPersistent: () => storage.isPersistent(),
    onSpeechSettingsChange: persistSettings,
    onRoundLengthChange: handleRoundLengthChange,
    onWordsUpdated: () => {
      const activeWords = wordManager.getActiveWords();
      if (activeWords.length > 0) {
        speech.cancel();
        engine.setWords(activeWords, wordManager.getEnabledTiers());
        view.refreshFromEngine();
      }
    },
    onEngineMutate: () => {
      view.refreshFromEngine();
    },
    onClose: () => {
      view.onTeacherClosed();
    },
  });

  window.addEventListener('keydown', (event) => {
    const target = event.target;
    if (
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement ||
      target instanceof HTMLSelectElement
    ) {
      return;
    }
    if (event.key === '`' || event.key === '~') {
      event.preventDefault();
      overlay.toggle();
    }
  });
}

void bootstrap();
