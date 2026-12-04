import {
  checkAnswerForProblem,
  formatOperatorDisplay,
  formatSignedNumber,
  getCanonicalAnswer,
} from './evaluateEquation';
import {
  ALL_OPERATORS,
  type ChoiceTile,
  type EquationOrientation,
  type EquationProblem,
  type MathMachineConfig,
  type MathOperator,
  type MissingPosition,
  type MissingSlotKind,
} from './mathTypes';

function randInt(min: number, max: number, rng: () => number): number {
  const low = Math.ceil(min);
  const high = Math.floor(max);
  if (high <= low) {
    return low;
  }
  return low + Math.floor(rng() * (high - low + 1));
}

function shuffleInPlace<T>(items: T[], rng: () => number): T[] {
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

function pickMissingPosition(
  slotKind: MissingSlotKind,
  rng: () => number,
): MissingPosition {
  if (slotKind === 'result') {
    return 'result';
  }
  if (slotKind === 'sign') {
    return 'operator';
  }
  return rng() < 0.5 ? 'operandA' : 'operandB';
}

function pickNonTrivialFactorPair(
  cap: number,
  rng: () => number,
): [number, number] | null {
  const maxX = Math.floor(cap / 2);
  if (maxX < 2) {
    return null;
  }
  let totalWeight = 0;
  for (let x = 2; x <= maxX; x += 1) {
    totalWeight += Math.floor(cap / x) - 1;
  }
  if (totalWeight <= 0) {
    return null;
  }
  let target = Math.floor(rng() * totalWeight);
  for (let x = 2; x <= maxX; x += 1) {
    const count = Math.floor(cap / x) - 1;
    if (target < count) {
      return [x, 2 + target];
    }
    target -= count;
  }
  return [2, 2];
}

function pickFactorMagnitude(maxAbs: number, rng: () => number): number {
  if (maxAbs <= 1) {
    return maxAbs;
  }
  // Allow 0 occasionally (~10%) and keep multi-digit caps balanced toward factor pairs
  if (rng() < 0.1) {
    return 0;
  }
  if (maxAbs > 20 && rng() < 0.72) {
    const sweetSpotMax = Math.min(maxAbs, Math.max(12, Math.floor(Math.sqrt(maxAbs) * 2)));
    return randInt(2, sweetSpotMax, rng);
  }
  return randInt(1, maxAbs, rng);
}

function pickNonZeroDivisor(
  cap: number,
  allowNegatives: boolean,
  wantNegative: boolean,
  rng: () => number,
): number {
  const sweetSpotMax =
    cap > 20 && rng() < 0.75
      ? Math.min(cap, Math.max(12, Math.floor(Math.sqrt(cap) * 2)))
      : cap;
  const mag = cap <= 1 ? 1 : randInt(rng() < 0.15 ? 1 : 2, sweetSpotMax, rng);
  if (allowNegatives && (wantNegative ? rng() < 0.55 : rng() < 0.35)) {
    return -mag;
  }
  return mag;
}

function isInfiniteSolutionPuzzle(
  a: number,
  op: MathOperator,
  b: number,
  result: number,
  missingPosition: MissingPosition,
): boolean {
  if (op === '×') {
    if (missingPosition === 'operandA' && b === 0 && result === 0) {
      return true;
    }
    if (missingPosition === 'operandB' && a === 0 && result === 0) {
      return true;
    }
  }
  if (op === '÷' && missingPosition === 'operandB' && a === 0 && result === 0) {
    return true;
  }
  return false;
}

function generateEquationCandidate(
  op: MathOperator,
  missingPosition: MissingPosition,
  cap: number,
  allowNegatives: boolean,
  wantNegative: boolean,
  rng: () => number,
): { operandA: number; operator: MathOperator; operandB: number; result: number } {
  let a = 0;
  let b = 0;
  let result = 0;

  switch (op) {
    case '+': {
      if (!allowNegatives) {
        const minA = cap >= 4 && rng() < 0.85 ? 1 : 0;
        a = randInt(minA, cap, rng);
        const maxB = cap - a;
        const minB = maxB >= 2 && rng() < 0.85 ? 1 : 0;
        b = randInt(minB, maxB, rng);
        result = a + b;
      } else {
        a = wantNegative ? randInt(-cap, -1, rng) : randInt(-cap, cap, rng);
        const minB = Math.max(-cap, -cap - a);
        const maxB = Math.min(cap, cap - a);
        b = randInt(minB, maxB, rng);
        if (wantNegative && a >= 0 && b >= 0 && minB < 0) {
          b = randInt(minB, -1, rng);
        }
        result = a + b;
      }
      break;
    }

    case '-': {
      if (!allowNegatives) {
        const minA = cap >= 2 && rng() < 0.9 ? 1 : 0;
        a = randInt(minA, cap, rng);
        const minB = a >= 2 && rng() < 0.85 ? 1 : 0;
        b = randInt(minB, a, rng);
        result = a - b;
      } else {
        a = randInt(-cap, cap, rng);
        const minB = Math.max(-cap, a - cap);
        const maxB = Math.min(cap, a + cap);
        b = randInt(minB, maxB, rng);
        if (wantNegative && a >= 0 && b <= a && maxB > a) {
          b = randInt(a + 1, maxB, rng);
        }
        result = a - b;
      }
      break;
    }

    case '×': {
      let magA = 0;
      let magB = 0;
      const nonTrivial = rng() < 0.9 ? pickNonTrivialFactorPair(cap, rng) : null;
      if (nonTrivial) {
        [magA, magB] = nonTrivial;
      } else {
        magA = pickFactorMagnitude(cap, rng);
        if (missingPosition === 'operandB' && magA === 0) {
          magA = randInt(1, Math.max(1, Math.min(cap, 10)), rng);
        }
        const maxAbsB = magA === 0 ? cap : Math.floor(cap / magA);
        magB = pickFactorMagnitude(maxAbsB, rng);
        if (missingPosition === 'operandA' && magB === 0) {
          magB = randInt(1, Math.max(1, Math.min(maxAbsB, 10)), rng);
        }
      }

      if (!allowNegatives) {
        a = magA;
        b = magB;
      } else {
        const signA = magA !== 0 && (wantNegative ? rng() < 0.6 : rng() < 0.35) ? -1 : 1;
        const signB = magB !== 0 && (wantNegative && signA > 0 ? rng() < 0.75 : rng() < 0.35) ? -1 : 1;
        a = magA * signA;
        b = magB * signB;
      }
      result = a * b;
      break;
    }

    case '÷': {
      let magB = 1;
      let magC = 1;
      const nonTrivial = rng() < 0.9 ? pickNonTrivialFactorPair(cap, rng) : null;
      if (nonTrivial) {
        [magB, magC] = nonTrivial;
      } else {
        magB = Math.abs(pickNonZeroDivisor(cap, false, false, rng));
        const maxAbsResult = Math.floor(cap / magB);
        magC =
          missingPosition === 'operandB'
            ? randInt(1, Math.max(1, maxAbsResult), rng)
            : pickFactorMagnitude(maxAbsResult, rng);
        if (missingPosition === 'operandB' && magC === 0) {
          magC = 1;
        }
      }

      if (!allowNegatives) {
        b = magB;
        result = magC;
      } else {
        const signB = wantNegative ? (rng() < 0.55 ? -1 : 1) : (rng() < 0.35 ? -1 : 1);
        const signC =
          magC !== 0 && (wantNegative && signB > 0 ? rng() < 0.75 : rng() < 0.35)
            ? -1
            : 1;
        b = magB * signB;
        result = magC * signC;
      }
      a = b * result;
      break;
    }
  }

  return { operandA: a, operator: op, operandB: b, result };
}

export function generateRoundProblems(
  config: MathMachineConfig,
  rng: () => number = Math.random,
): EquationProblem[] {
  const ops = config.operations.length > 0 ? config.operations : ['+'];
  const slots = config.missingSlots.length > 0 ? config.missingSlots : ['result'];
  const cap = config.maxCeiling;
  const count = config.roundLength;

  const pairPlan: Array<{
    op: MathOperator;
    slot: MissingSlotKind;
    orientation: EquationOrientation;
  }> = [];
  for (let i = 0; i < count; i += 1) {
    const plannedOrientation: EquationOrientation =
      config.orientationMode === 'horizontal'
        ? 'horizontal'
        : config.orientationMode === 'vertical'
          ? 'vertical'
          : i % 2 === 0
            ? 'horizontal'
            : 'vertical';
    pairPlan.push({
      op: ops[i % ops.length] as MathOperator,
      slot: slots[Math.floor(i / ops.length) % slots.length] as MissingSlotKind,
      orientation: plannedOrientation,
    });
  }
  shuffleInPlace(pairPlan, rng);

  const problems: EquationProblem[] = [];
  const seenKeys = new Set<string>();

  for (let i = 0; i < pairPlan.length; i += 1) {
    const { op, slot, orientation: plannedOrientation } = pairPlan[i];
    const wantNegative = config.allowNegatives && i % 2 === 1;

    let chosen: EquationProblem | null = null;
    for (let attempt = 0; attempt < 45; attempt += 1) {
      const missingPosition = pickMissingPosition(slot, rng);
      const orientation: EquationOrientation =
        op === '÷' && missingPosition === 'operator'
          ? 'horizontal'
          : plannedOrientation;
      const eq = generateEquationCandidate(
        op,
        missingPosition,
        cap,
        config.allowNegatives,
        wantNegative,
        rng,
      );

      if (
        isInfiniteSolutionPuzzle(
          eq.operandA,
          eq.operator,
          eq.operandB,
          eq.result,
          missingPosition,
        )
      ) {
        continue;
      }

      if (
        Math.abs(eq.operandA) > cap ||
        Math.abs(eq.operandB) > cap ||
        Math.abs(eq.result) > cap
      ) {
        continue;
      }

      if (!config.allowNegatives && (eq.operandA < 0 || eq.operandB < 0 || eq.result < 0)) {
        continue;
      }

      const key = `${eq.operandA}|${eq.operator}|${eq.operandB}|${eq.result}|${missingPosition}`;
      if (!seenKeys.has(key) || attempt === 44) {
        seenKeys.add(key);
        chosen = {
          id: `p-${i + 1}-${eq.operandA}${eq.operator}${eq.operandB}-${missingPosition}`,
          ...eq,
          missingPosition,
          orientation,
        };
        break;
      }
    }

    if (chosen) {
      problems.push(chosen);
    } else {
      // Safe deterministic fallback if all 45 attempts hit collisions on tiny ceilings
      const fallbackPos = pickMissingPosition(slot, rng);
      problems.push({
        id: `p-${i + 1}-fallback`,
        operandA: 1,
        operator: '+',
        operandB: 1,
        result: 2,
        missingPosition: fallbackPos,
        orientation: plannedOrientation,
      });
    }
  }

  return problems;
}

export function buildChoiceTiles(
  problem: EquationProblem,
  config: MathMachineConfig,
  rng: () => number = Math.random,
): ChoiceTile[] {
  if (problem.missingPosition === 'operator') {
    return ALL_OPERATORS.map((op, idx) => ({
      id: `${problem.id}-op-${idx}`,
      value: op,
      label: formatOperatorDisplay(op),
    }));
  }

  const canonical = getCanonicalAnswer(problem) as number;
  const minBound = config.allowNegatives ? -config.maxCeiling : 0;
  const maxBound = config.maxCeiling;

  const distractors: number[] = [];
  const usedValues = new Set<number>([canonical]);

  const tryAdd = (candidate: number): void => {
    if (distractors.length >= 5) {
      return;
    }
    if (!Number.isInteger(candidate)) {
      return;
    }
    if (candidate < minBound || candidate > maxBound) {
      return;
    }
    if (usedValues.has(candidate)) {
      return;
    }
    if (checkAnswerForProblem(problem, candidate)) {
      return;
    }
    usedValues.add(candidate);
    distractors.push(candidate);
  };

  // Plausible nearby & conceptual distractors
  const candidates: number[] = [];
  if (config.allowNegatives && canonical !== 0) {
    candidates.push(-canonical);
  }
  candidates.push(
    canonical + 1,
    canonical - 1,
    canonical + 2,
    canonical - 2,
    canonical + 3,
    canonical - 3,
    canonical + 10,
    canonical - 10,
  );
  if (problem.missingPosition === 'result') {
    candidates.push(
      problem.operandA + problem.operandB,
      problem.operandA - problem.operandB,
      problem.operandA * problem.operandB,
    );
  } else {
    candidates.push(
      problem.result + problem.operandB,
      problem.result + problem.operandA,
      Math.abs(problem.result - problem.operandB),
      Math.abs(problem.result - problem.operandA),
    );
  }

  shuffleInPlace(candidates, rng);
  for (const c of candidates) {
    tryAdd(c);
  }

  // Local window fallback
  let attempts = 0;
  const localLow = Math.max(minBound, canonical - 12);
  const localHigh = Math.min(maxBound, canonical + 12);
  while (distractors.length < 5 && attempts < 80) {
    attempts += 1;
    tryAdd(randInt(localLow, localHigh, rng));
  }

  // Full range random fallback
  attempts = 0;
  while (distractors.length < 5 && attempts < 120) {
    attempts += 1;
    tryAdd(randInt(minBound, maxBound, rng));
  }

  // Deterministic sweep fallback for very small ceilings (e.g., maxCeiling === 10)
  for (let delta = 1; distractors.length < 5 && delta <= maxBound - minBound; delta += 1) {
    tryAdd(canonical + delta);
    tryAdd(canonical - delta);
  }

  const allValues = shuffleInPlace([canonical, ...distractors], rng);
  return allValues.map((val, idx) => ({
    id: `${problem.id}-num-${idx}-${val}`,
    value: val,
    label: formatSignedNumber(val),
  }));
}
