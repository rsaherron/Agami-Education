import { describe, expect, it } from 'vitest';
import { MAX_CONSECUTIVE_STRIKES, MathEngine } from './mathEngine';
import { DEFAULT_MATH_CONFIG, type EquationProblem } from './mathTypes';

const SAMPLE_PROBLEMS: EquationProblem[] = [
  {
    id: 'q1',
    operandA: 6,
    operator: '+',
    operandB: 8,
    result: 14,
    missingPosition: 'result',
    orientation: 'horizontal',
  },
  {
    id: 'q2',
    operandA: 2,
    operator: '+',
    operandB: 2,
    result: 4,
    missingPosition: 'operator',
    orientation: 'vertical',
  },
  {
    id: 'q3',
    operandA: 5,
    operator: '-',
    operandB: 9,
    result: -4,
    missingPosition: 'result',
    orientation: 'vertical',
  },
];

describe('MathEngine', () => {
  it('supports choice tile submission, scoring, and round completion', () => {
    const engine = new MathEngine(SAMPLE_PROBLEMS.slice(0, 2), DEFAULT_MATH_CONFIG, () => 0.4);
    let snap = engine.getSnapshot();
    expect(snap.problemIndex).toBe(0);
    expect(snap.choices).toHaveLength(6);

    const correctTile = snap.choices.find((c) => c.value === 14)!;
    expect(engine.submitTile(correctTile.id)).toBe('problem-complete');
    snap = engine.getSnapshot();
    expect(snap.score).toBe(10);
    expect(snap.isProblemComplete).toBe(true);
    expect(snap.solvedValue).toBe(14);

    expect(engine.advanceToNextProblem()).toBe(true);
    snap = engine.getSnapshot();
    expect(snap.problemIndex).toBe(1);
    expect(snap.choices.map((c) => c.value)).toEqual(['+', '-', '×', '÷']);

    // Ambiguous puzzle 2 ? 2 = 4 accepts both + and ×
    expect(engine.submitValue('×')).toBe('problem-complete');
    snap = engine.getSnapshot();
    expect(snap.score).toBe(20);
    expect(snap.solvedValue).toBe('×');

    expect(engine.advanceToNextProblem()).toBe(true);
    snap = engine.getSnapshot();
    expect(snap.isRoundComplete).toBe(true);
    expect(snap.roundResults).toHaveLength(2);
    expect(snap.roundResults[1].solvedValue).toBe('×');
  });

  it('supports keyboard digit buffer, negative entry, backspace, and operator keys', () => {
    const engine = new MathEngine(
      SAMPLE_PROBLEMS,
      { ...DEFAULT_MATH_CONFIG, allowNegatives: true },
      () => 0.5,
    );

    // Problem 1: 6 + 8 = 14
    expect(engine.handleKeyChar('1').bufferChanged).toBe(true);
    expect(engine.handleKeyChar('9').bufferChanged).toBe(true);
    expect(engine.backspace()).toBe(true);
    expect(engine.handleKeyChar('4').bufferChanged).toBe(true);
    expect(engine.getSnapshot().typedBuffer).toBe('14');
    expect(engine.submitTypedBuffer()).toBe('problem-complete');

    // Problem 2: 2 ? 2 = 4 via '*' key
    engine.advanceToNextProblem();
    const opRes = engine.handleKeyChar('*');
    expect(opRes.outcome).toBe('problem-complete');
    expect(engine.getSnapshot().solvedValue).toBe('×');

    // Problem 3: 5 - 9 = -4 via negative keyboard entry
    engine.advanceToNextProblem();
    expect(engine.handleKeyChar('-').bufferChanged).toBe(true);
    expect(engine.handleKeyChar('4').bufferChanged).toBe(true);
    expect(engine.getSnapshot().typedBuffer).toBe('-4');
    expect(engine.submitTypedBuffer()).toBe('problem-complete');
    expect(engine.getSnapshot().score).toBe(30);
  });

  it('re-queues a problem randomly later after 3 consecutive strikes and conserves mistake counts', () => {
    const engine = new MathEngine(SAMPLE_PROBLEMS, DEFAULT_MATH_CONFIG, () => 0.5);

    expect(engine.submitValue(99)).toBe('wrong-answer');
    expect(engine.submitValue(98)).toBe('wrong-answer');
    expect(engine.getSnapshot().consecutiveMistakes).toBe(2);

    expect(engine.submitValue(97)).toBe('problem-failed');
    let snap = engine.getSnapshot();
    expect(snap.isProblemFailed).toBe(true);
    expect(snap.consecutiveMistakes).toBe(MAX_CONSECUTIVE_STRIKES);
    expect(snap.queueLength).toBe(4);
    expect(snap.totalMistakes).toBe(3);

    // Next problem should NOT be the failed q1 back-to-back
    engine.advanceToNextProblem();
    expect(engine.getSnapshot().currentProblem.id).toBe('q2');
    engine.submitValue('+');
    engine.advanceToNextProblem();

    // q1 was inserted at index 2 (after q2) or 3; complete remaining queue
    while (!engine.getSnapshot().isRoundComplete) {
      engine.revealCurrentProblem();
      engine.advanceToNextProblem();
    }

    snap = engine.getSnapshot();
    expect(snap.isRoundComplete).toBe(true);
    const totalReportedMistakes = snap.roundResults.reduce(
      (sum, r) => sum + r.mistakes,
      0,
    );
    expect(totalReportedMistakes).toBe(snap.totalMistakes);
    const q1Report = snap.roundResults.find((r) => r.problem.id === 'q1')!;
    expect(q1Report.mistakes).toBe(3);
    expect(q1Report.failures).toBe(1);
  });

  it('supports skipProblem, jumpToProblem, and reset', () => {
    const engine = new MathEngine(SAMPLE_PROBLEMS, DEFAULT_MATH_CONFIG, () => 0.2);
    engine.skipProblem();
    expect(engine.getSnapshot().currentProblem.id).toBe('q2');

    engine.jumpToProblem(0);
    expect(engine.getSnapshot().currentProblem.id).toBe('q1');

    engine.revealCurrentProblem();
    expect(engine.getSnapshot().isProblemComplete).toBe(true);

    engine.reset();
    const snap = engine.getSnapshot();
    expect(snap.problemIndex).toBe(0);
    expect(snap.score).toBe(0);
    expect(snap.totalMistakes).toBe(0);
    expect(snap.isRoundComplete).toBe(false);
  });
});
