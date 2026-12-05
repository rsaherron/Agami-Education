const SVG_NS = 'http://www.w3.org/2000/svg';

export type BeeMood = 'idle' | 'listening' | 'typing' | 'happy' | 'oops' | 'victory';

function createBaseSvg(
  viewBox: string,
  width: number,
  height: number,
  className: string,
): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', viewBox);
  svg.setAttribute('width', String(width));
  svg.setAttribute('height', String(height));
  svg.setAttribute('class', className);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  return svg;
}

/**
 * Cute mini academic bee icon (~32px) designed to sit beside the "Spelling Bee" header title.
 */
export function createHeaderBeeSvg(): SVGSVGElement {
  const svg = createBaseSvg('0 0 36 36', 32, 32, 'sq-header-bee');

  svg.innerHTML = [
    // Translucent fluttering sky-blue wings
    '<ellipse cx="11.8" cy="16.2" rx="6" ry="3.6" transform="rotate(-30 11.8 16.2)" fill="#38bdf8" fill-opacity="0.34" stroke="#38bdf8" stroke-width="1.2"/>',
    '<ellipse cx="24.2" cy="16.2" rx="6" ry="3.6" transform="rotate(30 24.2 16.2)" fill="#38bdf8" fill-opacity="0.34" stroke="#38bdf8" stroke-width="1.2"/>',
    // Plump golden body
    '<ellipse cx="18" cy="23" rx="9.4" ry="8.4" fill="#ffd166" stroke="#131c36" stroke-width="1.5"/>',
    // Deep-navy bee stripes
    '<path d="M9.3 24.2 Q18 27 26.7 24.2 L26 26.8 Q18 29.4 10 26.8 Z" fill="#131c36"/>',
    '<path d="M11.8 28.8 Q18 30.8 24.2 28.8 Q21.5 31.3 18 31.4 Q14.5 31.3 11.8 28.8 Z" fill="#131c36"/>',
    // Scholarly round spectacles
    '<circle cx="14.4" cy="20" r="3" fill="#f8fafc" fill-opacity="0.22" stroke="#131c36" stroke-width="1.4"/>',
    '<circle cx="21.6" cy="20" r="3" fill="#f8fafc" fill-opacity="0.22" stroke="#131c36" stroke-width="1.4"/>',
    '<path d="M17.4 20 L18.6 20" stroke="#131c36" stroke-width="1.4" stroke-linecap="round"/>',
    // Eyes + specular highlights
    '<circle cx="14.5" cy="20.1" r="1.2" fill="#131c36"/>',
    '<circle cx="21.5" cy="20.1" r="1.2" fill="#131c36"/>',
    '<circle cx="15" cy="19.5" r="0.45" fill="#f8fafc"/>',
    '<circle cx="22" cy="19.5" r="0.45" fill="#f8fafc"/>',
    // Rosy coral cheeks & friendly smile
    '<ellipse cx="11.2" cy="22.3" rx="1.5" ry="0.9" fill="#ff758f" fill-opacity="0.78"/>',
    '<ellipse cx="24.8" cy="22.3" rx="1.5" ry="0.9" fill="#ff758f" fill-opacity="0.78"/>',
    '<path d="M16.2 22.9 Q18 24.4 19.8 22.9" fill="none" stroke="#131c36" stroke-width="1.3" stroke-linecap="round"/>',
    // Academic mortarboard graduation cap + gold tassel
    '<path d="M12.6 14.3 L13.4 11.1 L22.6 11.1 L23.4 14.3 Q18 15.6 12.6 14.3 Z" fill="#1e3163" stroke="#131c36" stroke-width="1.2" stroke-linejoin="round"/>',
    '<polygon points="18,6 28.4,9.8 18,13.1 7.6,9.8" fill="#131c36" stroke="#38bdf8" stroke-width="0.9" stroke-linejoin="round"/>',
    '<circle cx="18" cy="9.5" r="1" fill="#ffd166"/>',
    '<path d="M18 9.5 L26 10.6 L26.6 14.6" fill="none" stroke="#ffd166" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>',
    '<circle cx="26.6" cy="15.2" r="1.2" fill="#ffd166"/>',
  ].join('');

  return svg;
}

/**
 * Subtle decorative honeycomb hex cluster for card corners (intended at low opacity, pointer-events: none).
 */
export function createHoneycombAccentSvg(): SVGSVGElement {
  const svg = createBaseSvg('0 0 96 84', 96, 84, 'sq-honeycomb-accent');

  svg.innerHTML = [
    '<g stroke-width="1.5" stroke-linejoin="round">',
    // Top-left anchor hex
    '<polygon points="18,4 30.1,11 30.1,25 18,32 5.9,25 5.9,11" fill="#ffd166" fill-opacity="0.16" stroke="#ffd166" stroke-opacity="0.62"/>',
    // Top-middle hex
    '<polygon points="44,4 56.1,11 56.1,25 44,32 31.9,25 31.9,11" fill="none" stroke="#ffd166" stroke-opacity="0.42"/>',
    // Top-right fading hex
    '<polygon points="70,4 82.1,11 82.1,25 70,32 57.9,25 57.9,11" fill="none" stroke="#ffd166" stroke-opacity="0.2"/>',
    // Middle-left interlocking hex
    '<polygon points="31,26.5 43.1,33.5 43.1,47.5 31,54.5 18.9,47.5 18.9,33.5" fill="#38bdf8" fill-opacity="0.1" stroke="#ffd166" stroke-opacity="0.46"/>',
    // Middle-right fading hex
    '<polygon points="57,26.5 69.1,33.5 69.1,47.5 57,54.5 44.9,47.5 44.9,33.5" fill="none" stroke="#38bdf8" stroke-opacity="0.24"/>',
    // Bottom-left hex
    '<polygon points="18,49 30.1,56 30.1,70 18,77 5.9,70 5.9,56" fill="none" stroke="#ffd166" stroke-opacity="0.3"/>',
    '</g>',
  ].join('');

  return svg;
}

/**
 * Small celebratory academic bee badge/accent for the round-complete header.
 */
export function createVictoryBeeSvg(): SVGSVGElement {
  const svg = createBaseSvg('0 0 56 56', 48, 48, 'sq-victory-bee');

  svg.innerHTML = [
    // Deep-navy circular medallion + gold border & mint accent ring
    '<circle cx="28" cy="29" r="21" fill="#142247" stroke="#ffd166" stroke-width="2" stroke-opacity="0.82"/>',
    '<circle cx="28" cy="29" r="17.5" fill="none" stroke="#06d6a0" stroke-width="1" stroke-dasharray="3 3" stroke-opacity="0.6"/>',
    // Celebration sparkles & confetti dots
    '<path d="M9 11 L10.3 14.2 L13.5 15.5 L10.3 16.8 L9 20 L7.7 16.8 L4.5 15.5 L7.7 14.2 Z" fill="#ffd166"/>',
    '<path d="M47.5 9 L48.4 11.4 L50.8 12.3 L48.4 13.2 L47.5 15.6 L46.6 13.2 L44.2 12.3 L46.6 11.4 Z" fill="#06d6a0"/>',
    '<circle cx="48.5" cy="43.5" r="2.2" fill="#ff758f"/>',
    '<circle cx="8" cy="42" r="2" fill="#38bdf8"/>',
    // Joyful bee wings
    '<ellipse cx="19.2" cy="26.5" rx="6.8" ry="4" transform="rotate(-34 19.2 26.5)" fill="#38bdf8" fill-opacity="0.38" stroke="#38bdf8" stroke-width="1.2"/>',
    '<ellipse cx="36.8" cy="26.5" rx="6.8" ry="4" transform="rotate(34 36.8 26.5)" fill="#38bdf8" fill-opacity="0.38" stroke="#38bdf8" stroke-width="1.2"/>',
    // Bee body + stripes
    '<ellipse cx="28" cy="33.2" rx="10.4" ry="9.2" fill="#ffd166" stroke="#131c36" stroke-width="1.6"/>',
    '<path d="M18.4 34.8 Q28 37.8 37.6 34.8 L36.8 37.5 Q28 40.4 19.2 37.5 Z" fill="#131c36"/>',
    '<path d="M21.4 39.8 Q28 41.8 34.6 39.8 Q31.6 42.3 28 42.4 Q24.4 42.3 21.4 39.8 Z" fill="#131c36"/>',
    // Round spectacles with cheerful arched eyes
    '<circle cx="24" cy="29.8" r="3.2" fill="#f8fafc" fill-opacity="0.22" stroke="#131c36" stroke-width="1.4"/>',
    '<circle cx="32" cy="29.8" r="3.2" fill="#f8fafc" fill-opacity="0.22" stroke="#131c36" stroke-width="1.4"/>',
    '<path d="M27.2 29.8 L28.8 29.8" stroke="#131c36" stroke-width="1.4" stroke-linecap="round"/>',
    '<path d="M22.5 30.2 Q24 28.4 25.5 30.2" fill="none" stroke="#131c36" stroke-width="1.4" stroke-linecap="round"/>',
    '<path d="M30.5 30.2 Q32 28.4 33.5 30.2" fill="none" stroke="#131c36" stroke-width="1.4" stroke-linecap="round"/>',
    // Rosy cheeks + celebratory grin
    '<ellipse cx="20.4" cy="32.4" rx="1.6" ry="1" fill="#ff758f" fill-opacity="0.82"/>',
    '<ellipse cx="35.6" cy="32.4" rx="1.6" ry="1" fill="#ff758f" fill-opacity="0.82"/>',
    '<path d="M25.6 32.8 Q28 35.4 30.4 32.8" fill="none" stroke="#131c36" stroke-width="1.5" stroke-linecap="round"/>',
    // Graduation cap + fluttering gold tassel
    '<path d="M22 23.8 L22.9 20.3 L33.1 20.3 L34 23.8 Q28 25.2 22 23.8 Z" fill="#1e3163" stroke="#131c36" stroke-width="1.3" stroke-linejoin="round"/>',
    '<polygon points="28,14.8 39.2,18.8 28,22.4 16.8,18.8" fill="#131c36" stroke="#06d6a0" stroke-width="0.95" stroke-linejoin="round"/>',
    '<circle cx="28" cy="18.6" r="1.1" fill="#ffd166"/>',
    '<path d="M28 18.6 L36.8 19.6 L38.4 23.6" fill="none" stroke="#ffd166" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>',
    '<circle cx="38.6" cy="24.2" r="1.4" fill="#ffd166"/>',
  ].join('');

  return svg;
}

/**
 * Prominent expressive Scholar Bee companion for the main Spelling Bee card with mood-reactive face & CSS animation hooks.
 */
export function createCompanionBeeSvg(mood: BeeMood = 'idle'): SVGSVGElement {
  const svg = createBaseSvg('0 0 120 108', 104, 94, `sq-companion-bee is-${mood}`);

  const isJoyful = mood === 'happy' || mood === 'victory';

  const capRimColor = isJoyful
    ? '#06d6a0'
    : mood === 'oops'
      ? '#ff758f'
      : mood === 'typing'
        ? '#ffd166'
        : '#38bdf8';

  const capTilt = mood === 'oops' ? ' transform="rotate(-9 60 36)"' : '';
  const cheekOpacity = isJoyful ? '0.88' : mood === 'oops' ? '0.68' : '0.78';

  const tasselMarkup = isJoyful
    ? [
        '<g class="sq-bee-tassel">',
        '<path d="M60 27.2 Q76 26.8 85.2 29.4 L89.5 39.2" fill="none" stroke="#ffd166" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
        '<circle cx="90" cy="40.2" r="2.6" fill="#ffd166" stroke="#131c36" stroke-width="1.1"/>',
        '<path d="M88.2 42 L88 47.6 L94.4 46.2 L92.1 41.2 Z" fill="#ffd166" stroke="#131c36" stroke-width="1.1" stroke-linejoin="round"/>',
        '</g>',
      ].join('')
    : [
        '<g class="sq-bee-tassel">',
        '<path d="M60 27.2 Q75 27.6 84 30.2 L86.5 41.5" fill="none" stroke="#ffd166" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
        '<circle cx="86.5" cy="42.5" r="2.6" fill="#ffd166" stroke="#131c36" stroke-width="1.1"/>',
        '<path d="M84.4 44.2 L83.2 49.5 L89.8 49.5 L88.6 44.2 Z" fill="#ffd166" stroke="#131c36" stroke-width="1.1" stroke-linejoin="round"/>',
        '</g>',
      ].join('');

  let eyesContent = '';
  let browsContent = '';
  let mouthContent = '';
  let moodAccents = '';

  if (isJoyful) {
    // Joyful arched eyes (^ ^), big happy grin, celebratory gold & mint sparkles
    eyesContent = [
      '<path d="M44.6 56.8 Q49 51.4 53.4 56.8" fill="none" stroke="#131c36" stroke-width="2.8" stroke-linecap="round"/>',
      '<path d="M66.6 56.8 Q71 51.4 75.4 56.8" fill="none" stroke="#131c36" stroke-width="2.8" stroke-linecap="round"/>',
    ].join('');
    mouthContent = [
      '<path d="M52.5 62.6 Q60 71.2 67.5 62.6 Z" fill="#131c36" stroke="#131c36" stroke-width="1.4" stroke-linejoin="round"/>',
      '<path d="M56.2 66.8 Q60 64.8 63.8 66.8 Q60 69.6 56.2 66.8 Z" fill="#ff758f"/>',
    ].join('');
    moodAccents = [
      '<g class="sq-bee-sparkles">',
      '<path d="M18 11 L19.8 15.6 L24.4 17.4 L19.8 19.2 L18 23.8 L16.2 19.2 L11.6 17.4 L16.2 15.6 Z" fill="#ffd166"/>',
      '<path d="M102 10 L103.6 14 L107.6 15.6 L103.6 17.2 L102 21.2 L100.4 17.2 L96.4 15.6 L100.4 14 Z" fill="#06d6a0"/>',
      '<circle cx="29" cy="9.5" r="2.3" fill="#06d6a0"/>',
      '<circle cx="91" cy="9.5" r="2.3" fill="#ffd166"/>',
      '<circle cx="13" cy="31" r="2" fill="#38bdf8"/>',
      '<circle cx="107" cy="30" r="2" fill="#ff758f"/>',
      mood === 'victory'
        ? '<path d="M60 2.5 L61.5 6.3 L65.3 7.8 L61.5 9.3 L60 13.1 L58.5 9.3 L54.7 7.8 L58.5 6.3 Z" fill="#ffd166"/>'
        : '',
      '</g>',
    ].join('');
  } else if (mood === 'oops') {
    // Wide surprised coral-accented eyes + worried brows + wavy "uh-oh" mouth
    browsContent = [
      '<path d="M43 45.6 Q48 43.2 53 44.4" fill="none" stroke="#131c36" stroke-width="2" stroke-linecap="round"/>',
      '<path d="M67 44.4 Q72 43.2 77 45.6" fill="none" stroke="#131c36" stroke-width="2" stroke-linecap="round"/>',
    ].join('');
    eyesContent = [
      '<circle cx="49" cy="55.5" r="4.8" fill="#ff758f" fill-opacity="0.34" stroke="#ff758f" stroke-width="1.6"/>',
      '<circle cx="71" cy="55.5" r="4.8" fill="#ff758f" fill-opacity="0.34" stroke="#ff758f" stroke-width="1.6"/>',
      '<circle cx="49" cy="55.5" r="2.2" fill="#131c36"/>',
      '<circle cx="71" cy="55.5" r="2.2" fill="#131c36"/>',
      '<circle cx="50.1" cy="54.4" r="0.85" fill="#ffffff"/>',
      '<circle cx="72.1" cy="54.4" r="0.85" fill="#ffffff"/>',
    ].join('');
    mouthContent =
      '<path d="M53.5 65.4 Q56.7 62.8 60 65.4 Q63.3 68 66.5 65.4" fill="none" stroke="#131c36" stroke-width="2.4" stroke-linecap="round"/>';
    moodAccents =
      '<path d="M23 28 Q26 33.5 23 36.2 Q20 33.5 23 28 Z" fill="#38bdf8" fill-opacity="0.78" stroke="#131c36" stroke-width="1.2" stroke-linejoin="round"/>';
  } else if (mood === 'listening') {
    // Attentive bright eyes + cheerful speaking/listening mouth + radiating sky-blue/gold sound-wave arcs
    eyesContent = [
      '<circle cx="49.2" cy="55.2" r="3.7" fill="#131c36"/>',
      '<circle cx="70.8" cy="55.2" r="3.7" fill="#131c36"/>',
      '<circle cx="50.6" cy="53.7" r="1.4" fill="#ffffff"/>',
      '<circle cx="72.2" cy="53.7" r="1.4" fill="#ffffff"/>',
      '<circle cx="47.8" cy="56.8" r="0.7" fill="#38bdf8"/>',
      '<circle cx="69.4" cy="56.8" r="0.7" fill="#38bdf8"/>',
    ].join('');
    mouthContent = [
      '<ellipse cx="60" cy="64.8" rx="3.4" ry="2.7" fill="#131c36"/>',
      '<path d="M57.8 65.8 Q60 67.3 62.2 65.8" fill="none" stroke="#ff758f" stroke-width="1.3" stroke-linecap="round"/>',
    ].join('');
    moodAccents = [
      '<g class="sq-bee-soundwaves" fill="none" stroke-linecap="round">',
      '<path d="M20 21 Q14 28 20 35" stroke="#38bdf8" stroke-width="2.4" stroke-opacity="0.92"/>',
      '<path d="M13.5 16 Q5 28 13.5 40" stroke="#ffd166" stroke-width="2.2" stroke-opacity="0.82"/>',
      '<path d="M100 21 Q106 28 100 35" stroke="#38bdf8" stroke-width="2.4" stroke-opacity="0.92"/>',
      '<path d="M106.5 16 Q115 28 106.5 40" stroke="#ffd166" stroke-width="2.2" stroke-opacity="0.82"/>',
      '</g>',
    ].join('');
  } else if (mood === 'typing') {
    // Focused bright eyes + slight perky smile + small golden sparkle
    browsContent = [
      '<path d="M43.8 46 Q49 44.4 53.5 46.2" fill="none" stroke="#131c36" stroke-width="1.9" stroke-linecap="round"/>',
      '<path d="M66.5 46.2 Q71 44.4 76.2 46" fill="none" stroke="#131c36" stroke-width="1.9" stroke-linecap="round"/>',
    ].join('');
    eyesContent = [
      '<circle cx="49.8" cy="56.1" r="3.4" fill="#131c36"/>',
      '<circle cx="71.4" cy="56.1" r="3.4" fill="#131c36"/>',
      '<circle cx="51" cy="54.7" r="1.3" fill="#fffbeb"/>',
      '<circle cx="72.6" cy="54.7" r="1.3" fill="#fffbeb"/>',
      '<circle cx="48.6" cy="57.4" r="0.65" fill="#ffd166"/>',
      '<circle cx="70.2" cy="57.4" r="0.65" fill="#ffd166"/>',
    ].join('');
    mouthContent =
      '<path d="M55 63.6 Q60.4 67.2 65.6 62.6" fill="none" stroke="#131c36" stroke-width="2.4" stroke-linecap="round"/>';
    moodAccents = [
      '<g class="sq-bee-sparkles">',
      '<path d="M98 12 L99.4 15.6 L103 17 L99.4 18.4 L98 22 L96.6 18.4 L93 17 L96.6 15.6 Z" fill="#ffd166"/>',
      '<circle cx="22" cy="19" r="2" fill="#ffd166" fill-opacity="0.85"/>',
      '</g>',
    ].join('');
  } else {
    // Idle: friendly bright eyes with highlights behind round spectacles + warm smile
    eyesContent = [
      '<circle cx="49.2" cy="55.8" r="3.4" fill="#131c36"/>',
      '<circle cx="70.8" cy="55.8" r="3.4" fill="#131c36"/>',
      '<circle cx="50.5" cy="54.4" r="1.3" fill="#ffffff"/>',
      '<circle cx="72.1" cy="54.4" r="1.3" fill="#ffffff"/>',
      '<circle cx="48" cy="57.1" r="0.6" fill="#f8fafc" fill-opacity="0.75"/>',
      '<circle cx="69.6" cy="57.1" r="0.6" fill="#f8fafc" fill-opacity="0.75"/>',
    ].join('');
    mouthContent =
      '<path d="M54.5 63.4 Q60 67.8 65.5 63.4" fill="none" stroke="#131c36" stroke-width="2.4" stroke-linecap="round"/>';
  }

  svg.innerHTML = [
    // Soft floating ground shadow
    '<ellipse cx="60" cy="102" rx="22" ry="3.5" fill="#131c36" fill-opacity="0.28"/>',
    // Mood accents (sparkles / sound waves / oops drop)
    moodAccents,
    // Translucent fluttering sky-blue wings (wrapped in dedicated groups for CSS flutter)
    '<g class="sq-bee-wing sq-bee-wing-left">',
    '<ellipse cx="30" cy="60" rx="11.5" ry="6.2" transform="rotate(-12 30 60)" fill="#38bdf8" fill-opacity="0.26" stroke="#38bdf8" stroke-width="1.6"/>',
    '<ellipse cx="26" cy="48" rx="17" ry="9.5" transform="rotate(-24 26 48)" fill="#38bdf8" fill-opacity="0.38" stroke="#38bdf8" stroke-width="2"/>',
    '<path d="M16 45 Q24 41 34 45" fill="none" stroke="#e0f2fe" stroke-width="1.6" stroke-linecap="round" stroke-opacity="0.7"/>',
    '</g>',
    '<g class="sq-bee-wing sq-bee-wing-right">',
    '<ellipse cx="90" cy="60" rx="11.5" ry="6.2" transform="rotate(12 90 60)" fill="#38bdf8" fill-opacity="0.26" stroke="#38bdf8" stroke-width="1.6"/>',
    '<ellipse cx="94" cy="48" rx="17" ry="9.5" transform="rotate(24 94 48)" fill="#38bdf8" fill-opacity="0.38" stroke="#38bdf8" stroke-width="2"/>',
    '<path d="M86 45 Q96 41 104 45" fill="none" stroke="#e0f2fe" stroke-width="1.6" stroke-linecap="round" stroke-opacity="0.7"/>',
    '</g>',
    // Cute little bee stinger tip
    '<path d="M56.5 89 L60 95.5 L63.5 89 Z" fill="#131c36"/>',
    // Plump golden bee body fill + soft highlight
    '<ellipse cx="60" cy="64" rx="26.5" ry="25.5" fill="#ffd166"/>',
    '<path d="M42 47 Q52 40 66 42" fill="none" stroke="#fff3c4" stroke-width="4" stroke-linecap="round" stroke-opacity="0.55"/>',
    // Deep-navy curved bee stripes
    '<path d="M34.2 69.5 Q60 77.5 85.8 69.5 L83.3 76.2 Q60 83.8 36.7 76.2 Z" fill="#131c36"/>',
    '<path d="M41 81.8 Q60 87.8 79 81.8 Q71.5 89.2 60 89.5 Q48.5 89.2 41 81.8 Z" fill="#131c36"/>',
    // Crisp deep-navy body outline over stripes
    '<ellipse cx="60" cy="64" rx="26.5" ry="25.5" fill="none" stroke="#131c36" stroke-width="2.6"/>',
    // Rosy coral cheeks
    `<ellipse cx="40.5" cy="62.2" rx="4.2" ry="2.5" fill="#ff758f" fill-opacity="${cheekOpacity}"/>`,
    `<ellipse cx="79.5" cy="62.2" rx="4.2" ry="2.5" fill="#ff758f" fill-opacity="${cheekOpacity}"/>`,
    // Optional expressive brows
    browsContent,
    // Round scholarly spectacles
    '<path d="M38.2 55.2 L40.6 55.5 M79.4 55.5 L81.8 55.2" stroke="#131c36" stroke-width="2.2" stroke-linecap="round"/>',
    '<circle cx="49" cy="55.5" r="8.4" fill="#f8fafc" fill-opacity="0.22" stroke="#131c36" stroke-width="2.5"/>',
    '<circle cx="71" cy="55.5" r="8.4" fill="#f8fafc" fill-opacity="0.22" stroke="#131c36" stroke-width="2.5"/>',
    '<path d="M57.4 55.5 Q60 54.2 62.6 55.5" fill="none" stroke="#131c36" stroke-width="2.4" stroke-linecap="round"/>',
    '<path d="M44.2 51.4 L46.8 49.4 M66.2 51.4 L68.8 49.4" stroke="#ffffff" stroke-width="1.3" stroke-linecap="round" stroke-opacity="0.5"/>',
    // Eyes & mouth
    eyesContent,
    mouthContent,
    // Academic mortarboard graduation cap + gold tassel
    `<g${capTilt}>`,
    '<path d="M44 40.5 L46.2 31.2 L73.8 31.2 L76 40.5 Q60 44.2 44 40.5 Z" fill="#1e3163" stroke="#131c36" stroke-width="2.2" stroke-linejoin="round"/>',
    `<polygon points="60,17 90,27.5 60,37.2 30,27.5" fill="#131c36" stroke="${capRimColor}" stroke-width="1.8" stroke-linejoin="round"/>`,
    '<circle cx="60" cy="27.2" r="2.6" fill="#ffd166" stroke="#131c36" stroke-width="1.2"/>',
    tasselMarkup,
    '</g>',
  ].join('');

  return svg;
}
