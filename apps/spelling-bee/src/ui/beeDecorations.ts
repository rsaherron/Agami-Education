const SVG_NS = 'http://www.w3.org/2000/svg';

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
