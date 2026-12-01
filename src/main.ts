import Phaser from 'phaser';
import { SoundEffects } from './audio/soundEffects';
import { SpellingEngine } from './curriculum/spellingEngine';
import { STARTER_WORDS } from './curriculum/wordList';
import { SpellingScene } from './scenes/SpellingScene';
import { DebugOverlay } from './ui/debugOverlay';

const engine = new SpellingEngine(STARTER_WORDS);
const sound = new SoundEffects();

let overlay: DebugOverlay;
let sceneRef: SpellingScene;

sceneRef = new SpellingScene({
  engine,
  sound,
  onStateChange: () => {
    overlay?.sync();
  },
});

overlay = new DebugOverlay({
  engine,
  onMutate: () => {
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
  if (event.key === '`' || event.key === '~') {
    event.preventDefault();
    overlay.toggle();
  }
});
