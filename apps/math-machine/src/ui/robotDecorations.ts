const SVG_NS = 'http://www.w3.org/2000/svg';

export type RobotMood = 'idle' | 'typing' | 'happy' | 'oops' | 'victory';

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
 * Cute mini blocky robot icon (~32px) sitting beside the "Math Machine" header title.
 */
export function createHeaderRobotSvg(): SVGSVGElement {
  const svg = createBaseSvg('0 0 36 36', 32, 32, 'mm-header-robot');

  svg.innerHTML = [
    // Antenna
    '<line x1="18" y1="9" x2="18" y2="4.5" stroke="#ffd166" stroke-width="2.2" stroke-linecap="round"/>',
    '<circle cx="18" cy="3.8" r="2.3" fill="#06d6a0" stroke="#131c36" stroke-width="1.2"/>',
    // Side ear bolts
    '<rect x="3.5" y="16" width="3.5" height="7" rx="1.5" fill="#ffd166" stroke="#131c36" stroke-width="1.2"/>',
    '<rect x="29" y="16" width="3.5" height="7" rx="1.5" fill="#ffd166" stroke="#131c36" stroke-width="1.2"/>',
    // Blocky robot head
    '<rect x="6.5" y="9" width="23" height="21" rx="5.5" fill="#38bdf8" stroke="#131c36" stroke-width="1.6"/>',
    // Dark LED visor
    '<rect x="9.5" y="13" width="17" height="10" rx="3" fill="#131c36"/>',
    // Glowing mint LED eyes
    '<rect x="12.2" y="16" width="3.6" height="4" rx="1.2" fill="#06d6a0"/>',
    '<rect x="20.2" y="16" width="3.6" height="4" rx="1.2" fill="#06d6a0"/>',
    // Friendly gold smile bar
    '<path d="M14.2 25.5 Q18 27.6 21.8 25.5" fill="none" stroke="#131c36" stroke-width="1.7" stroke-linecap="round"/>',
  ].join('');

  return svg;
}

/**
 * Prominent blocky robot companion for the main Math Machine card with mood-reactive LED face.
 */
export function createCompanionRobotSvg(mood: RobotMood = 'idle'): SVGSVGElement {
  const svg = createBaseSvg('0 0 112 104', 96, 90, `mm-companion-robot is-${mood}`);

  const antennaColor =
    mood === 'happy' || mood === 'victory'
      ? '#ffd166'
      : mood === 'oops'
        ? '#ff758f'
        : mood === 'typing'
          ? '#38bdf8'
          : '#06d6a0';

  const antennaTilt = mood === 'oops' ? ' transform="rotate(-14 56 22)"' : '';

  let visorContent = '';
  let mouthContent = '';
  let leftArm = '<path d="M27 64 L14 68 L14 78" fill="none" stroke="#131c36" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><path d="M27 64 L14 68 L14 78" fill="none" stroke="#38bdf8" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>';
  let rightArm = '<path d="M85 64 L98 68 L98 78" fill="none" stroke="#131c36" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><path d="M85 64 L98 68 L98 78" fill="none" stroke="#38bdf8" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>';

  if (mood === 'happy' || mood === 'victory') {
    // Happy chevron LED eyes + bright smile + raised cheering arms
    visorContent = [
      '<path d="M37 38 L42 33 L47 38" fill="none" stroke="#06d6a0" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>',
      '<path d="M65 38 L70 33 L75 38" fill="none" stroke="#06d6a0" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>',
      '<circle cx="24" cy="14" r="2.2" fill="#ffd166"/>',
      '<circle cx="88" cy="14" r="2.2" fill="#ffd166"/>',
    ].join('');
    mouthContent =
      '<path d="M46 47 Q56 54 66 47" fill="none" stroke="#ffd166" stroke-width="3" stroke-linecap="round"/>';
    leftArm =
      '<path d="M27 64 L13 50 L16 40" fill="none" stroke="#131c36" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><path d="M27 64 L13 50 L16 40" fill="none" stroke="#06d6a0" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>';
    rightArm =
      '<path d="M85 64 L99 50 L96 40" fill="none" stroke="#131c36" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><path d="M85 64 L99 50 L96 40" fill="none" stroke="#06d6a0" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>';
  } else if (mood === 'oops') {
    // Wide coral surprised LED eyes + wavy mouth
    visorContent = [
      '<circle cx="42" cy="36" r="4.8" fill="#ff758f"/>',
      '<circle cx="70" cy="36" r="4.8" fill="#ff758f"/>',
      '<circle cx="42" cy="36" r="1.8" fill="#131c36"/>',
      '<circle cx="70" cy="36" r="1.8" fill="#131c36"/>',
    ].join('');
    mouthContent =
      '<path d="M47 48 Q51.5 45 56 48 Q60.5 51 65 48" fill="none" stroke="#ff758f" stroke-width="2.8" stroke-linecap="round"/>';
  } else if (mood === 'typing') {
    // Focused glowing sky-blue square eyes + thinking dot mouth
    visorContent = [
      '<rect x="37" y="32" width="10" height="7" rx="2.5" fill="#ffd166"/>',
      '<rect x="65" y="32" width="10" height="7" rx="2.5" fill="#ffd166"/>',
      '<circle cx="40" cy="34.5" r="1.2" fill="#ffffff"/>',
      '<circle cx="68" cy="34.5" r="1.2" fill="#ffffff"/>',
    ].join('');
    mouthContent = '<rect x="50" y="46.5" width="12" height="3.2" rx="1.6" fill="#38bdf8"/>';
    rightArm =
      '<path d="M85 64 L99 58 L95 48" fill="none" stroke="#131c36" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><path d="M85 64 L99 58 L95 48" fill="none" stroke="#ffd166" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>';
  } else {
    // Idle friendly glowing eyes + warm smile
    visorContent = [
      '<rect x="37" y="31.5" width="10" height="8.5" rx="3" fill="#06d6a0"/>',
      '<rect x="65" y="31.5" width="10" height="8.5" rx="3" fill="#06d6a0"/>',
      '<circle cx="40.5" cy="34" r="1.4" fill="#ecfdf5"/>',
      '<circle cx="68.5" cy="34" r="1.4" fill="#ecfdf5"/>',
    ].join('');
    mouthContent =
      '<path d="M47 47 Q56 52 65 47" fill="none" stroke="#38bdf8" stroke-width="2.6" stroke-linecap="round"/>';
  }

  svg.innerHTML = [
    // Antenna
    `<g${antennaTilt}>`,
    '<line x1="56" y1="22" x2="56" y2="10" stroke="#ffd166" stroke-width="3.2" stroke-linecap="round"/>',
    `<circle cx="56" cy="8.5" r="4.5" fill="${antennaColor}" stroke="#131c36" stroke-width="1.8"/>`,
    '</g>',
    // Ear bolts
    '<rect x="19" y="31" width="7" height="14" rx="3" fill="#ffd166" stroke="#131c36" stroke-width="2"/>',
    '<rect x="86" y="31" width="7" height="14" rx="3" fill="#ffd166" stroke="#131c36" stroke-width="2"/>',
    // Blocky Head
    '<rect x="25" y="20" width="62" height="38" rx="10" fill="#38bdf8" stroke="#131c36" stroke-width="2.4"/>',
    // Forehead shine
    '<rect x="31" y="23" width="22" height="3.5" rx="1.75" fill="#e0f2fe" fill-opacity="0.55"/>',
    // Visor screen
    '<rect x="31" y="27.5" width="50" height="25" rx="6" fill="#131c36" stroke="#1e3163" stroke-width="1.4"/>',
    // Rosy coral LED cheek dots inside lower visor corners
    '<circle cx="36" cy="46.5" r="2.3" fill="#ff758f" fill-opacity="0.72"/>',
    '<circle cx="76" cy="46.5" r="2.3" fill="#ff758f" fill-opacity="0.72"/>',
    visorContent,
    mouthContent,
    // Neck collar
    '<rect x="47" y="57.5" width="18" height="5" rx="2" fill="#ffd166" stroke="#131c36" stroke-width="1.8"/>',
    // Arms (behind/beside torso)
    leftArm,
    rightArm,
    // Blocky Torso
    '<rect x="28" y="61" width="56" height="34" rx="9" fill="#2f4d91" stroke="#131c36" stroke-width="2.4"/>',
    // Chest control plate with + - x ÷ mini pips
    '<rect x="35" y="67" width="42" height="22" rx="5" fill="#142247" stroke="#5374bd" stroke-width="1.4"/>',
    '<text x="43" y="82" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="900" font-size="11" fill="#ffd166">+</text>',
    '<text x="52" y="82" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="900" font-size="11" fill="#06d6a0">−</text>',
    '<text x="61" y="82" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="900" font-size="11" fill="#38bdf8">×</text>',
    '<text x="70" y="82" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="900" font-size="11" fill="#ff758f">÷</text>',
    // Little robot feet
    '<rect x="36" y="94" width="14" height="6" rx="3" fill="#ffd166" stroke="#131c36" stroke-width="1.8"/>',
    '<rect x="62" y="94" width="14" height="6" rx="3" fill="#ffd166" stroke="#131c36" stroke-width="1.8"/>',
  ].join('');

  return svg;
}

/**
 * Subtle decorative circuit traces and mechanical gear corner cluster (pointer-events: none).
 */
export function createMachineCornerAccentSvg(): SVGSVGElement {
  const svg = createBaseSvg('0 0 100 88', 100, 88, 'mm-corner-accent');

  svg.innerHTML = [
    '<g fill="none" stroke-linecap="round" stroke-linejoin="round">',
    // Circuit traces
    '<path d="M6 16 H26 L36 26 H58" stroke="#38bdf8" stroke-width="2" stroke-opacity="0.45"/>',
    '<circle cx="58" cy="26" r="3" fill="#38bdf8" fill-opacity="0.45"/>',
    '<path d="M14 40 H30 L42 52 H72" stroke="#ffd166" stroke-width="1.8" stroke-opacity="0.38"/>',
    '<circle cx="72" cy="52" r="2.8" fill="#ffd166" fill-opacity="0.45"/>',
    // Gear wheel outline
    '<circle cx="24" cy="64" r="11" stroke="#ffd166" stroke-width="2" stroke-opacity="0.42" stroke-dasharray="4 3"/>',
    '<circle cx="24" cy="64" r="5" stroke="#06d6a0" stroke-width="1.6" stroke-opacity="0.45"/>',
    '</g>',
  ].join('');

  return svg;
}

/**
 * Celebratory blocky robot medallion for the round-complete header.
 */
export function createVictoryRobotSvg(): SVGSVGElement {
  const svg = createBaseSvg('0 0 56 56', 48, 48, 'mm-victory-robot');

  svg.innerHTML = [
    '<circle cx="28" cy="29" r="21" fill="#142247" stroke="#ffd166" stroke-width="2" stroke-opacity="0.86"/>',
    '<circle cx="28" cy="29" r="17.5" fill="none" stroke="#06d6a0" stroke-width="1" stroke-dasharray="3 3" stroke-opacity="0.65"/>',
    // Sparkles
    '<path d="M9 11 L10.3 14.2 L13.5 15.5 L10.3 16.8 L9 20 L7.7 16.8 L4.5 15.5 L7.7 14.2 Z" fill="#ffd166"/>',
    '<path d="M47.5 9 L48.4 11.4 L50.8 12.3 L48.4 13.2 L47.5 15.6 L46.6 13.2 L44.2 12.3 L46.6 11.4 Z" fill="#06d6a0"/>',
    '<circle cx="48.5" cy="43.5" r="2.2" fill="#ff758f"/>',
    '<circle cx="8" cy="42" r="2" fill="#38bdf8"/>',
    // Antenna
    '<line x1="28" y1="19" x2="28" y2="14" stroke="#ffd166" stroke-width="2" stroke-linecap="round"/>',
    '<circle cx="28" cy="13" r="2.3" fill="#ffd166" stroke="#131c36" stroke-width="1"/>',
    // Robot head
    '<rect x="16" y="19" width="24" height="20" rx="5" fill="#38bdf8" stroke="#131c36" stroke-width="1.6"/>',
    '<rect x="19" y="22.5" width="18" height="10" rx="2.5" fill="#131c36"/>',
    // Happy chevron eyes
    '<path d="M21.5 28.5 L23.8 26 L26.1 28.5" fill="none" stroke="#06d6a0" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
    '<path d="M29.9 28.5 L32.2 26 L34.5 28.5" fill="none" stroke="#06d6a0" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
    // Joyful smile
    '<path d="M24 35 Q28 38 32 35" fill="none" stroke="#131c36" stroke-width="1.6" stroke-linecap="round"/>',
  ].join('');

  return svg;
}

export function createTrophySvg(): SVGSVGElement {
  const svg = createBaseSvg('0 0 64 64', 56, 56, 'mm-victory-trophy');

  svg.innerHTML = [
    '<path d="M18 12h28v16c0 8.8-6.3 16-14 16s-14-7.2-14-16V12z" fill="#ffd166" stroke="#f59e0b" stroke-width="2.5"/>',
    '<path d="M18 16h-7c0 9 3.5 14 7 15M46 16h7c0 9-3.5 14-7 15" fill="none" stroke="#f59e0b" stroke-width="3" stroke-linecap="round"/>',
    '<rect x="28" y="44" width="8" height="8" rx="2" fill="#f59e0b"/>',
    '<rect x="20" y="52" width="24" height="6" rx="3" fill="#ffd166" stroke="#f59e0b" stroke-width="2"/>',
    '<path d="M32 19l2.2 4.5 5 .7-3.6 3.5.9 5-4.5-2.3-4.5 2.3.9-5-3.6-3.5 5-.7z" fill="#fffbeb"/>',
  ].join('');
  return svg;
}

export function createSvgStar(color: string, size: number): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('aria-hidden', 'true');

  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute(
    'd',
    'M12 2l2.9 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l7.1-1.01L12 2z',
  );
  path.setAttribute('fill', color);
  svg.appendChild(path);
  return svg;
}
