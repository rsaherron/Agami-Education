export interface WordEntry {
  word: string;
  hint: string;
  emoji: string;
}

export const STARTER_WORDS: readonly WordEntry[] = [
  { word: 'cat', hint: 'A furry pet that purrs and says meow', emoji: '🐱' },
  { word: 'sun', hint: 'The bright star that lights up the daytime sky', emoji: '☀️' },
  { word: 'frog', hint: 'A green jumper that lives near ponds', emoji: '🐸' },
  { word: 'star', hint: 'A twinkling light high in the night sky', emoji: '⭐' },
  { word: 'moon', hint: 'It glows at night and orbits the Earth', emoji: '🌙' },
  { word: 'boat', hint: 'It floats on water and sails with the wind', emoji: '⛵' },
  { word: 'apple', hint: 'A crunchy red or green orchard fruit', emoji: '🍎' },
  { word: 'rocket', hint: 'A fast spacecraft that blasts off into space', emoji: '🚀' },
];
