import type { WordEntry } from '../curriculum/wordList';

const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * Compact inline SVG illustrations (96x96 viewBox) for concrete starter & sight words.
 * Keeps bundle size tiny while providing crisp, scalable vector cues.
 */
const WORD_SVGS: Record<string, string> = {
  cat: [
    '<circle cx="48" cy="54" r="24" fill="#fb923c"/>',
    '<polygon points="27,42 24,20 42,33" fill="#fb923c"/>',
    '<polygon points="69,42 72,20 54,33" fill="#fb923c"/>',
    '<polygon points="29,39 27,25 39,34" fill="#fed7aa"/>',
    '<polygon points="67,39 69,25 57,34" fill="#fed7aa"/>',
    '<circle cx="39" cy="51" r="3.5" fill="#1e293b"/>',
    '<circle cx="57" cy="51" r="3.5" fill="#1e293b"/>',
    '<polygon points="48,56 44,61 52,61" fill="#f43f5e"/>',
    '<path d="M41 64c2.5 3 5 3 7 0 2 3 4.5 3 7 0" fill="none" stroke="#1e293b" stroke-width="2.4" stroke-linecap="round"/>',
    '<path d="M20 54h11M20 60h11M65 54h11M65 60h11" stroke="#fed7aa" stroke-width="2" stroke-linecap="round"/>',
  ].join(''),

  sun: [
    '<g stroke="#fbbf24" stroke-width="4.5" stroke-linecap="round">',
    '<line x1="48" y1="10" x2="48" y2="20"/><line x1="48" y1="76" x2="48" y2="86"/>',
    '<line x1="10" y1="48" x2="20" y2="48"/><line x1="76" y1="48" x2="86" y2="48"/>',
    '<line x1="21" y1="21" x2="28" y2="28"/><line x1="68" y1="68" x2="75" y2="75"/>',
    '<line x1="75" y1="21" x2="68" y2="28"/><line x1="28" y1="68" x2="21" y2="75"/>',
    '</g>',
    '<circle cx="48" cy="48" r="22" fill="#ffd166" stroke="#f59e0b" stroke-width="3"/>',
    '<circle cx="41" cy="45" r="2.6" fill="#78350f"/>',
    '<circle cx="55" cy="45" r="2.6" fill="#78350f"/>',
    '<path d="M40 54c4 4 12 4 16 0" fill="none" stroke="#78350f" stroke-width="2.6" stroke-linecap="round"/>',
  ].join(''),

  frog: [
    '<circle cx="34" cy="34" r="10" fill="#4ade80"/>',
    '<circle cx="62" cy="34" r="10" fill="#4ade80"/>',
    '<circle cx="34" cy="34" r="5" fill="#ffffff"/>',
    '<circle cx="62" cy="34" r="5" fill="#ffffff"/>',
    '<circle cx="35" cy="34" r="2.5" fill="#0f172a"/>',
    '<circle cx="61" cy="34" r="2.5" fill="#0f172a"/>',
    '<ellipse cx="48" cy="56" rx="28" ry="20" fill="#22c55e"/>',
    '<ellipse cx="48" cy="61" rx="18" ry="11" fill="#bbf7d0"/>',
    '<path d="M34 52c8 7 20 7 28 0" fill="none" stroke="#14532d" stroke-width="2.8" stroke-linecap="round"/>',
  ].join(''),

  star: [
    '<polygon points="48,12 58,34 82,37 64,53 69,77 48,65 27,77 32,53 14,37 38,34" fill="#ffd166" stroke="#f59e0b" stroke-width="3" stroke-linejoin="round"/>',
    '<circle cx="42" cy="44" r="2.5" fill="#78350f"/>',
    '<circle cx="54" cy="44" r="2.5" fill="#78350f"/>',
    '<path d="M43 52c3 3 7 3 10 0" fill="none" stroke="#78350f" stroke-width="2.4" stroke-linecap="round"/>',
  ].join(''),

  moon: [
    '<path d="M58 16c-17 3-29 18-26 36 3 17 18 29 36 26-12-4-20-16-19-30 1-14 9-25 19-30-3-2-6-2-10-2z" fill="#fde047" stroke="#eab308" stroke-width="2.5" stroke-linejoin="round"/>',
    '<circle cx="68" cy="28" r="3" fill="#fef08a"/>',
    '<circle cx="74" cy="44" r="2" fill="#fef08a"/>',
    '<circle cx="64" cy="64" r="2.5" fill="#fef08a"/>',
  ].join(''),

  boat: [
    '<path d="M14 66c6 4 12 4 18 0 6 4 12 4 18 0 6 4 12 4 18 0 6 4 10 4 14 0" fill="none" stroke="#38bdf8" stroke-width="3.5" stroke-linecap="round"/>',
    '<polygon points="48,16 48,54 24,54" fill="#f8fafc"/>',
    '<polygon points="51,22 51,54 71,54" fill="#ffd166"/>',
    '<rect x="47" y="14" width="3" height="44" fill="#cbd5e1"/>',
    '<path d="M20 58h56l-8 14H28z" fill="#ef4444" stroke="#b91c1c" stroke-width="2" stroke-linejoin="round"/>',
  ].join(''),

  apple: [
    '<path d="M48 24c0-7 5-12 11-12" fill="none" stroke="#78350f" stroke-width="3.5" stroke-linecap="round"/>',
    '<ellipse cx="59" cy="20" rx="8" ry="4.5" transform="rotate(-22 59 20)" fill="#22c55e"/>',
    '<path d="M48 30c-11-6-25 2-25 18 0 18 12 32 21 32 3 0 4-2 4-2s1 2 4 2c9 0 21-14 21-32 0-16-14-24-25-18z" fill="#ef4444" stroke="#b91c1c" stroke-width="2.5"/>',
    '<ellipse cx="36" cy="42" rx="4" ry="8" transform="rotate(-15 36 42)" fill="#fca5a5" opacity="0.65"/>',
  ].join(''),

  rocket: [
    '<path d="M48 12c12 12 16 28 16 44H32c0-16 4-32 16-44z" fill="#e2e8f0" stroke="#94a3b8" stroke-width="2.5"/>',
    '<path d="M48 12c6 6 9 12 11 18H37c2-6 5-12 11-18z" fill="#ef4444"/>',
    '<circle cx="48" cy="40" r="7.5" fill="#38bdf8" stroke="#1e293b" stroke-width="2.5"/>',
    '<polygon points="32,46 20,62 32,58" fill="#ef4444"/>',
    '<polygon points="64,46 76,62 64,58" fill="#ef4444"/>',
    '<path d="M40 58l8 22 8-22z" fill="#fbbf24"/>',
    '<path d="M44 58l4 13 4-13z" fill="#f97316"/>',
  ].join(''),

  house: [
    '<polygon points="48,16 14,44 82,44" fill="#ef4444" stroke="#b91c1c" stroke-width="2.5" stroke-linejoin="round"/>',
    '<rect x="24" y="44" width="48" height="36" rx="3" fill="#fef3c7" stroke="#d97706" stroke-width="2.5"/>',
    '<rect x="42" y="56" width="12" height="24" rx="2" fill="#92400e"/>',
    '<rect x="29" y="52" width="9" height="9" rx="1.5" fill="#38bdf8"/>',
    '<rect x="58" y="52" width="9" height="9" rx="1.5" fill="#38bdf8"/>',
  ].join(''),

  school: [
    '<rect x="18" y="38" width="60" height="40" rx="3" fill="#fca5a5" stroke="#dc2626" stroke-width="2.5"/>',
    '<polygon points="48,16 14,38 82,38" fill="#b91c1c"/>',
    '<circle cx="48" cy="29" r="5" fill="#fef08a"/>',
    '<rect x="42" y="54" width="12" height="24" fill="#78350f"/>',
    '<rect x="24" y="48" width="10" height="10" fill="#bae6fd"/>',
    '<rect x="62" y="48" width="10" height="10" fill="#bae6fd"/>',
  ].join(''),

  earth: [
    '<circle cx="48" cy="48" r="30" fill="#0284c7" stroke="#7dd3fc" stroke-width="2.5"/>',
    '<path d="M32 30c8-2 15 4 14 11-2 7-10 8-12 15-2 6 3 12 1 18-8-5-14-14-14-26 0-7 4-14 11-18z" fill="#22c55e"/>',
    '<path d="M56 26c10 4 17 13 17 24 0 5-2 10-5 14-4-5-11-6-13-12-2-7 5-12 1-26z" fill="#4ade80"/>',
  ].join(''),

  orange: [
    '<circle cx="48" cy="52" r="24" fill="#f97316" stroke="#ea580c" stroke-width="2.5"/>',
    '<ellipse cx="54" cy="25" rx="9" ry="4.5" transform="rotate(-20 54 25)" fill="#22c55e"/>',
    '<circle cx="38" cy="42" r="4" fill="#fdba74" opacity="0.65"/>',
  ].join(''),

  yellow: [
    '<circle cx="48" cy="48" r="26" fill="#facc15" stroke="#eab308" stroke-width="3"/>',
    '<circle cx="39" cy="42" r="4" fill="#fef08a" opacity="0.8"/>',
  ].join(''),

  blue: [
    '<circle cx="48" cy="48" r="26" fill="#3b82f6" stroke="#60a5fa" stroke-width="3"/>',
    '<circle cx="39" cy="42" r="4" fill="#bfdbfe" opacity="0.75"/>',
  ].join(''),

  brown: [
    '<circle cx="48" cy="48" r="26" fill="#92400e" stroke="#b45309" stroke-width="3"/>',
    '<circle cx="39" cy="42" r="4" fill="#fde68a" opacity="0.45"/>',
  ].join(''),

  pink: [
    '<circle cx="48" cy="48" r="26" fill="#f472b6" stroke="#f9a8d4" stroke-width="3"/>',
    '<circle cx="39" cy="42" r="4" fill="#fce7f3" opacity="0.75"/>',
  ].join(''),

  gold: [
    '<circle cx="48" cy="48" r="25" fill="#fbbf24" stroke="#f59e0b" stroke-width="3"/>',
    '<circle cx="48" cy="48" r="18" fill="none" stroke="#fef08a" stroke-width="2"/>',
    '<polygon points="48,34 52,43 62,44 54,51 56,60 48,55 40,60 42,51 34,44 44,43" fill="#fffbeb"/>',
  ].join(''),
};

const MEDALLION_PALETTES = [
  { bg: '#1e3a8a', ring: '#60a5fa' },
  { bg: '#065f46', ring: '#34d399' },
  { bg: '#5b21b6', ring: '#a78bfa' },
  { bg: '#9a3412', ring: '#fb923c' },
];

export function resolveArtworkKey(entry: Pick<WordEntry, 'word' | 'iconId'>): string | null {
  const candidates = [entry.iconId?.trim().toLowerCase(), entry.word.trim().toLowerCase()];
  for (const key of candidates) {
    if (key && key in WORD_SVGS) {
      return key;
    }
  }
  return null;
}

export function getAvailableArtworkKeys(): string[] {
  return Object.keys(WORD_SVGS);
}

/**
 * Returns an inline SVG element for the word: either a custom vector illustration
 * or a lightweight procedural SVG medallion framing the word's emoji cue.
 */
export function createWordVisualElement(entry: WordEntry): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 96 96');
  svg.setAttribute('class', 'sq-word-svg');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `${entry.word} illustration`);

  const key = resolveArtworkKey(entry);
  if (key) {
    svg.innerHTML = WORD_SVGS[key];
    return svg;
  }

  const hash = entry.word
    .split('')
    .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const palette = MEDALLION_PALETTES[hash % MEDALLION_PALETTES.length];
  const safeEmoji = (entry.emoji || '📝').slice(0, 4);

  const bgCircle = document.createElementNS(SVG_NS, 'circle');
  bgCircle.setAttribute('cx', '48');
  bgCircle.setAttribute('cy', '48');
  bgCircle.setAttribute('r', '36');
  bgCircle.setAttribute('fill', palette.bg);
  bgCircle.setAttribute('stroke', palette.ring);
  bgCircle.setAttribute('stroke-width', '3');

  const spark1 = document.createElementNS(SVG_NS, 'circle');
  spark1.setAttribute('cx', '20');
  spark1.setAttribute('cy', '22');
  spark1.setAttribute('r', '3');
  spark1.setAttribute('fill', palette.ring);

  const spark2 = document.createElementNS(SVG_NS, 'circle');
  spark2.setAttribute('cx', '76');
  spark2.setAttribute('cy', '74');
  spark2.setAttribute('r', '2.5');
  spark2.setAttribute('fill', palette.ring);

  const emojiText = document.createElementNS(SVG_NS, 'text');
  emojiText.setAttribute('x', '48');
  emojiText.setAttribute('y', '51');
  emojiText.setAttribute('text-anchor', 'middle');
  emojiText.setAttribute('dominant-baseline', 'central');
  emojiText.setAttribute('font-size', '40');
  emojiText.textContent = safeEmoji;

  svg.append(bgCircle, spark1, spark2, emojiText);
  return svg;
}
