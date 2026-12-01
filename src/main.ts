import Phaser from 'phaser';
import { SoundEffects } from './audio/soundEffects';
import { SpeechService } from './audio/speechService';
import { SpellingEngine } from './curriculum/spellingEngine';
import { STARTER_WORDS } from './curriculum/wordList';
import { WordManager } from './curriculum/wordManager';
import { SpellingScene } from './scenes/SpellingScene';
import { TeacherOverlay } from './ui/teacherOverlay';

const wordManager = new WordManager(STARTER_WORDS);
const engine = new SpellingEngine(wordManager.getActiveWords());
const sound = new SoundEffects();
const speech = new SpeechService();

let overlay: TeacherOverlay;
let sceneRef: SpellingScene;

sceneRef = new SpellingScene({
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
});

overlay = new TeacherOverlay({
  engine,
  wordManager,
  speech,
  onWordsUpdated: () => {
    const activeWords = wordManager.getActiveWords();
    if (activeWords.length > 0) {
      speech.cancel();
      engine.setWords(activeWords);
      sceneRef.refreshFromEngine();
    }
  },
  onEngineMutate: () => {
    sceneRef.refreshFromEngine();
  },
});

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'app',
  width: 960,
  height: 600,
  backgroundColor: '#16213e',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: [sceneRef],
};

new Phaser.Game(config);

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
