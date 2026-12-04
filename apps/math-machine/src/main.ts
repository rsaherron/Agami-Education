import { SoundEffects, SpeechService } from '@agami/audio';
import { MathConfigManager } from './curriculum/mathConfigManager';
import { MathEngine } from './curriculum/mathEngine';
import { generateRoundProblems } from './curriculum/problemGenerator';
import { PersistenceStore } from './storage/persistenceStore';
import { MathView } from './ui/mathView';
import { TeacherOverlay } from './ui/teacherOverlay';
import './ui/styles.css';

async function bootstrap(): Promise<void> {
  const root = document.getElementById('app');
  if (!root) {
    throw new Error('Missing #app container.');
  }

  const configManager = new MathConfigManager();
  const sound = new SoundEffects();
  const speech = new SpeechService();
  const storage = new PersistenceStore();

  await storage.init();

  const [savedConfigState, savedAppSettings] = await Promise.all([
    storage.loadConfigState(),
    storage.loadAppSettings(),
  ]);

  if (savedConfigState) {
    configManager.replaceConfig(savedConfigState.config);
  }

  if (savedAppSettings) {
    speech.updateSettings(savedAppSettings.speech);
    sound.setMuted(savedAppSettings.muted);
    speech.setMuted(savedAppSettings.muted);
  }

  const initialConfig = configManager.getConfig();
  const initialProblems = generateRoundProblems(initialConfig, Math.random);
  const engine = new MathEngine(initialProblems, initialConfig, Math.random);

  const persistConfig = (): void => {
    void storage.saveConfigState(configManager.getConfig());
  };

  const persistSettings = (): void => {
    void storage.saveAppSettings(speech.getSettings(), sound.isMuted());
  };

  configManager.onChange(persistConfig);

  let overlay: TeacherOverlay;
  let view: MathView;

  const regenerateRound = (): void => {
    const cfg = configManager.getConfig();
    const nextProblems = generateRoundProblems(cfg, Math.random);
    speech.cancel();
    engine.setProblems(nextProblems, cfg);
    view.refreshFromEngine();
  };

  view = new MathView({
    root,
    engine,
    configManager,
    sound,
    speech,
    onStateChange: () => {
      overlay?.sync();
    },
    onApplyConfigChange: regenerateRound,
    onGenerateNewRound: regenerateRound,
    onToggleTeacher: () => {
      overlay?.toggle();
    },
    isTeacherOpen: () => overlay?.isVisible() ?? false,
    onMuteChange: () => {
      persistSettings();
    },
  });

  overlay = new TeacherOverlay({
    engine,
    configManager,
    speech,
    isPersistent: () => storage.isPersistent(),
    onSpeechSettingsChange: persistSettings,
    onConfigUpdated: regenerateRound,
    onGenerateNewRound: regenerateRound,
    onEngineMutate: () => {
      view.refreshFromEngine();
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
