import { describe, expect, it } from 'vitest';
import {
  checkAnswerForProblem,
  formatEquationString,
  formatEquationToSpeech,
  getCanonicalAnswer,
  isEquationTrue,
} from './evaluateEquation';
import {
  DEFAULT_MATH_CONFIG,
  NUMBER_CEILINGS,
  type EquationProblem,
  type MathMachineConfig,
} from './mathTypes';
import { buildChoiceTiles, generateRoundProblems } from './problemGenerator';

function createSeededRng(seed = 123456789): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

describe('evaluateEquation', () => {
  it('evaluates exact integer arithmetic and rejects remainders or division by zero', () => {
    expect(isEquationTrue(3, '+', 4, 7)).toBe(true);
    expect(isEquationTrue(10, '-', 14, -4)).toBe(true);
    expect(isEquationTrue(-3, '×', -4, 12)).toBe(true);
    expect(isEquationTrue(24, '÷', 6, 4)).toBe(true);
    expect(isEquationTrue(7, '÷', 2, 3)).toBe(false);
    expect(isEquationTrue(0, '÷', 0, 0)).toBe(false);
    expect(isEquationTrue(2.5, '+', 2.5, 5)).toBe(false);
  });

  it('accepts any mathematically true answer for ambiguous puzzles', () => {
    const plusOrTimes: EquationProblem = {
      id: 'ambig-1',
      operandA: 2,
      operator: '+',
      operandB: 2,
      result: 4,
      missingPosition: 'operator',
      orientation: 'horizontal',
    };
    expect(checkAnswerForProblem(plusOrTimes, '+')).toBe(true);
    expect(checkAnswerForProblem(plusOrTimes, '×')).toBe(true);
    expect(checkAnswerForProblem(plusOrTimes, '-')).toBe(false);
    expect(checkAnswerForProblem(plusOrTimes, '÷')).toBe(false);

    const minusOrDiv: EquationProblem = {
      id: 'ambig-2',
      operandA: 4,
      operator: '-',
      operandB: 2,
      result: 2,
      missingPosition: 'operator',
      orientation: 'vertical',
    };
    expect(checkAnswerForProblem(minusOrDiv, '-')).toBe(true);
    expect(checkAnswerForProblem(minusOrDiv, '÷')).toBe(true);
    expect(checkAnswerForProblem(minusOrDiv, '+')).toBe(false);
  });

  it('formats equations cleanly for display and Web Speech API', () => {
    const negProblem: EquationProblem = {
      id: 'neg-1',
      operandA: 5,
      operator: '+',
      operandB: -4,
      result: 1,
      missingPosition: 'result',
      orientation: 'horizontal',
    };
    expect(formatEquationString(negProblem, '?')).toBe('5 + (−4) = ?');
    expect(formatEquationString(negProblem)).toBe('5 + (−4) = 1');
    expect(formatEquationToSpeech(negProblem)).toBe(
      '5 plus negative 4 equals what?',
    );

    const signProblem: EquationProblem = {
      id: 'sign-1',
      operandA: 6,
      operator: '×',
      operandB: 3,
      result: 18,
      missingPosition: 'operator',
      orientation: 'vertical',
    };
    expect(formatEquationString(signProblem, '?')).toBe('6 ? 3 = 18');
    expect(formatEquationToSpeech(signProblem)).toBe(
      '6 mystery sign 3 equals 18.',
    );
  });
});

describe('problemGenerator', () => {
  it('strictly respects every maxCeiling (10..1000) for all operands and results', () => {
    const rng = createSeededRng(42);
    for (const ceiling of NUMBER_CEILINGS) {
      const config: MathMachineConfig = {
        ...DEFAULT_MATH_CONFIG,
        maxCeiling: ceiling,
        roundLength: 30,
      };
      const problems = generateRoundProblems(config, rng);
      expect(problems).toHaveLength(30);

      for (const p of problems) {
        expect(p.operandA).toBeGreaterThanOrEqual(0);
        expect(p.operandB).toBeGreaterThanOrEqual(0);
        expect(p.result).toBeGreaterThanOrEqual(0);
        expect(p.operandA).toBeLessThanOrEqual(ceiling);
        expect(p.operandB).toBeLessThanOrEqual(ceiling);
        expect(p.result).toBeLessThanOrEqual(ceiling);
        expect(isEquationTrue(p.operandA, p.operator, p.operandB, p.result)).toBe(
          true,
        );
      }
    }
  });

  it('balances selected operations and missing slot types and produces exact division', () => {
    const rng = createSeededRng(99);
    const config: MathMachineConfig = {
      operations: ['÷'],
      missingSlots: ['result', 'number'],
      maxCeiling: 50,
      allowNegatives: false,
      roundLength: 20,
      orientationMode: 'mixed',
      lockMainControls: false,
    };
    const problems = generateRoundProblems(config, rng);
    expect(problems).toHaveLength(20);
    for (const p of problems) {
      expect(p.operator).toBe('÷');
      expect(p.operandB).not.toBe(0);
      expect(p.operandA).toBe(p.operandB * p.result);
      expect(['result', 'operandA', 'operandB']).toContain(p.missingPosition);
    }
  });

  it('includes negative numbers within [-ceiling, +ceiling] when allowNegatives is enabled', () => {
    const rng = createSeededRng(777);
    const config: MathMachineConfig = {
      operations: ['+', '-', '×', '÷'],
      missingSlots: ['result', 'number', 'sign'],
      maxCeiling: 20,
      allowNegatives: true,
      roundLength: 20,
      orientationMode: 'mixed',
      lockMainControls: false,
    };
    const problems = generateRoundProblems(config, rng);
    let negativeSeen = 0;

    for (const p of problems) {
      expect(Math.abs(p.operandA)).toBeLessThanOrEqual(20);
      expect(Math.abs(p.operandB)).toBeLessThanOrEqual(20);
      expect(Math.abs(p.result)).toBeLessThanOrEqual(20);
      expect(isEquationTrue(p.operandA, p.operator, p.operandB, p.result)).toBe(
        true,
      );
      if (p.operandA < 0 || p.operandB < 0 || p.result < 0) {
        negativeSeen += 1;
      }
    }

    expect(negativeSeen).toBeGreaterThan(0);
  });

  it('builds 4 operator tiles for missing sign and 6 unique numeric tiles with no accidental true distractors', () => {
    const rng = createSeededRng(2026);
    const config: MathMachineConfig = {
      operations: ['+', '-', '×', '÷'],
      missingSlots: ['result', 'number', 'sign'],
      maxCeiling: 10,
      allowNegatives: false,
      roundLength: 30,
      orientationMode: 'mixed',
      lockMainControls: false,
    };
    const problems = generateRoundProblems(config, rng);

    for (const p of problems) {
      const tiles = buildChoiceTiles(p, config, rng);
      if (p.missingPosition === 'operator') {
        expect(tiles).toHaveLength(4);
        expect(tiles.map((t) => t.value)).toEqual(['+', '-', '×', '÷']);
      } else {
        expect(tiles).toHaveLength(6);
        const values = tiles.map((t) => t.value as number);
        expect(new Set(values).size).toBe(6);

        const canonical = getCanonicalAnswer(p) as number;
        expect(values).toContain(canonical);

        const trueChoices = values.filter((v) => checkAnswerForProblem(p, v));
        expect(trueChoices).toEqual([canonical]);
        for (const v of values) {
          expect(v).toBeGreaterThanOrEqual(0);
          expect(v).toBeLessThanOrEqual(10);
        }
      }
    }
  });

  it('produces mixed, horizontal-only, and vertical-only layouts while keeping missing-sign division horizontal', () => {
    const rng = createSeededRng(31415);

    const mixedProblems = generateRoundProblems(
      {
        ...DEFAULT_MATH_CONFIG,
        orientationMode: 'mixed',
        roundLength: 20,
      },
      rng,
    );
    expect(mixedProblems.some((p) => p.orientation === 'horizontal')).toBe(true);
    expect(mixedProblems.some((p) => p.orientation === 'vertical')).toBe(true);

    const horizProblems = generateRoundProblems(
      {
        ...DEFAULT_MATH_CONFIG,
        orientationMode: 'horizontal',
        roundLength: 10,
      },
      rng,
    );
    expect(horizProblems.every((p) => p.orientation === 'horizontal')).toBe(true);

    const vertProblems = generateRoundProblems(
      {
        ...DEFAULT_MATH_CONFIG,
        operations: ['+', '-', '×'],
        missingSlots: ['result', 'number', 'sign'],
        orientationMode: 'vertical',
        roundLength: 15,
      },
      rng,
    );
    expect(vertProblems.every((p) => p.orientation === 'vertical')).toBe(true);

    const divVertProblems = generateRoundProblems(
      {
        ...DEFAULT_MATH_CONFIG,
        operations: ['÷'],
        missingSlots: ['result', 'number', 'sign'],
        orientationMode: 'vertical',
        roundLength: 15,
      },
      rng,
    );
    for (const p of divVertProblems) {
      if (p.missingPosition === 'operator') {
        expect(p.orientation).toBe('horizontal');
      } else {
        expect(p.orientation).toBe('vertical');
      }
    }
  });

  it('produces diverse non-trivial multiplication and division factor pairs within maxCeiling 20', () => {
    const rng = createSeededRng(202612);

    const divProblems = generateRoundProblems(
      {
        ...DEFAULT_MATH_CONFIG,
        operations: ['÷'],
        missingSlots: ['result', 'number'],
        maxCeiling: 20,
        roundLength: 30,
      },
      rng,
    );
    const nonTrivialDiv = divProblems.filter(
      (p) => Math.abs(p.operandB) >= 2 && Math.abs(p.result) >= 2,
    );
    expect(nonTrivialDiv.length).toBeGreaterThanOrEqual(21);
    expect(new Set(divProblems.map((p) => p.result)).size).toBeGreaterThanOrEqual(4);

    const mulProblems = generateRoundProblems(
      {
        ...DEFAULT_MATH_CONFIG,
        operations: ['×'],
        missingSlots: ['result', 'number'],
        maxCeiling: 20,
        roundLength: 30,
      },
      rng,
    );
    const nonTrivialMul = mulProblems.filter(
      (p) => Math.abs(p.operandA) >= 2 && Math.abs(p.operandB) >= 2,
    );
    expect(nonTrivialMul.length).toBeGreaterThanOrEqual(21);
    expect(new Set(mulProblems.map((p) => p.result)).size).toBeGreaterThanOrEqual(4);
  });
});
