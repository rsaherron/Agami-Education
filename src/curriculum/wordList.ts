export type DifficultyTier = 'easy' | 'medium' | 'hard';

export interface WordEntry {
  id: string;
  word: string;
  hint: string;
  sentence: string;
  difficulty: DifficultyTier;
  emoji: string;
  iconId?: string;
}

export const STARTER_WORDS: readonly WordEntry[] = [
  {
    id: 'starter-cat',
    word: 'cat',
    hint: 'A furry pet that purrs and says meow',
    sentence: 'The sleepy cat curled up on the warm rug.',
    difficulty: 'easy',
    emoji: '🐱',
    iconId: 'cat',
  },
  {
    id: 'starter-sun',
    word: 'sun',
    hint: 'The bright star that lights up the daytime sky',
    sentence: 'The bright sun shone over the green hills.',
    difficulty: 'easy',
    emoji: '☀️',
    iconId: 'sun',
  },
  {
    id: 'starter-frog',
    word: 'frog',
    hint: 'A green jumper that lives near ponds',
    sentence: 'A little green frog jumped onto the lily pad.',
    difficulty: 'easy',
    emoji: '🐸',
    iconId: 'frog',
  },
  {
    id: 'starter-star',
    word: 'star',
    hint: 'A twinkling light high in the night sky',
    sentence: 'We saw a shiny star twinkling in the night sky.',
    difficulty: 'easy',
    emoji: '⭐',
    iconId: 'star',
  },
  {
    id: 'starter-moon',
    word: 'moon',
    hint: 'It glows at night and orbits the Earth',
    sentence: 'The full moon glowed softly above the trees.',
    difficulty: 'medium',
    emoji: '🌙',
    iconId: 'moon',
  },
  {
    id: 'starter-boat',
    word: 'boat',
    hint: 'It floats on water and sails with the wind',
    sentence: 'Our wooden boat sailed smoothly across the lake.',
    difficulty: 'medium',
    emoji: '⛵',
    iconId: 'boat',
  },
  {
    id: 'starter-apple',
    word: 'apple',
    hint: 'A crunchy red or green orchard fruit',
    sentence: 'Maya packed a sweet red apple for her snack.',
    difficulty: 'medium',
    emoji: '🍎',
    iconId: 'apple',
  },
  {
    id: 'starter-rocket',
    word: 'rocket',
    hint: 'A fast spacecraft that blasts off into space',
    sentence: 'The silver rocket zoomed high into outer space.',
    difficulty: 'hard',
    emoji: '🚀',
    iconId: 'rocket',
  },
];
