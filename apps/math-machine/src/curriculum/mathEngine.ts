import {
  checkAnswerForProblem,
  getCanonicalAnswer,
  isMathOperator,
} from './evaluateEquation';
import {
  DEFAULT_MATH_CONFIG,
  type ChoiceTile,
  type EquationProblem,
  type MathMachineConfig,
  type MathOperator,
} from './mathTypes';
import { buildChoiceTiles } from './problemGenerator';

export const MAX_CONSECUTIVE_STRIKES = 3;

export type MathInputOutcome =
  | 'problem-complete'
  | 'wrong-answer'
  | 'problem-failed'
  | 'ignored';

export interface ProblemResult {
  problem: EquationProblem;
  solvedValue: number | MathOperator | null;
  mistakes: number;
  failures: number;
  skipped: boolean;
}

export interface MathEngineSnapshot {
  problemIndex: number;
  totalProblems: number;
  completedProblems: number;
  queueLength: number;
  currentProblem: EquationProblem;
  choices: ChoiceTile[];
  typedBuffer: string;
  solvedValue: number | MathOperator | null;
  mistakesOnProblem: number;
  consecutiveMistakes: number;
  maxStrikes: number;
  totalMistakes: number;
  score: number;
  isProblemComplete: boolean;
  isProblemFailed: boolean;
  isRoundComplete: boolean;
  roundResults: ProblemResult[];
}

interface ProblemStats {
  problem: EquationProblem;
  solvedValue: number | MathOperator | null;
  totalMistakes: number;
  failures: number;
  completed: boolean;
  skipped: boolean;
}

export class MathEngine {
  private problems: EquationProblem[];
  private queue: EquationProblem[] = [];
  private config: MathMachineConfig;
  private readonly rng: () => number;

  private problemIndex = 0;
  private choices: ChoiceTile[] = [];
  private typedBuffer = '';
  private solvedValue: number | MathOperator | null = null;
  private mistakesOnProblem = 0;
  private consecutiveMistakes = 0;
  private totalMistakes = 0;
  private score = 0;
  private isProblemComplete = false;
  private isProblemFailed = false;
  private isRoundComplete = false;
  private problemStats = new Map<string, ProblemStats>();
  private resultOrder: string[] = [];

  constructor(
    problems: readonly EquationProblem[],
    config: MathMachineConfig = DEFAULT_MATH_CONFIG,
    rng: () => number = Math.random,
  ) {
    if (problems.length === 0) {
      throw new Error('MathEngine requires at least one problem.');
    }
    this.problems = problems.map((p) => ({ ...p }));
    this.config = {
      ...config,
      operations: [...config.operations],
      missingSlots: [...config.missingSlots],
    };
    this.rng = rng;
    this.queue = [...this.problems];
    this.loadProblem(0);
  }

  public setProblems(
    problems: readonly EquationProblem[],
    config?: MathMachineConfig,
  ): void {
    if (problems.length === 0) {
      throw new Error('MathEngine requires at least one problem.');
    }
    if (config) {
      this.config = {
        ...config,
        operations: [...config.operations],
        missingSlots: [...config.missingSlots],
      };
    }
    this.problems = problems.map((p) => ({ ...p }));
    this.reset();
  }

  public getProblems(): readonly EquationProblem[] {
    return this.problems;
  }

  public getSnapshot(): MathEngineSnapshot {
    return {
      problemIndex: this.problemIndex,
      totalProblems: this.problems.length,
      completedProblems: this.getCompletedProblemsCount(),
      queueLength: this.queue.length,
      currentProblem: { ...this.queue[this.problemIndex] },
      choices: this.choices.map((c) => ({ ...c })),
      typedBuffer: this.typedBuffer,
      solvedValue: this.solvedValue,
      mistakesOnProblem: this.mistakesOnProblem,
      consecutiveMistakes: this.consecutiveMistakes,
      maxStrikes: MAX_CONSECUTIVE_STRIKES,
      totalMistakes: this.totalMistakes,
      score: this.score,
      isProblemComplete: this.isProblemComplete,
      isProblemFailed: this.isProblemFailed,
      isRoundComplete: this.isRoundComplete,
      roundResults: this.buildRoundResults(),
    };
  }

  public submitTile(tileId: string): MathInputOutcome {
    if (this.isRoundComplete || this.isProblemComplete || this.isProblemFailed) {
      return 'ignored';
    }
    const tile = this.choices.find((c) => c.id === tileId);
    if (!tile) {
      return 'ignored';
    }
    return this.submitValue(tile.value);
  }

  public submitValue(candidate: number | MathOperator): MathInputOutcome {
    if (this.isRoundComplete || this.isProblemComplete || this.isProblemFailed) {
      return 'ignored';
    }

    const current = this.queue[this.problemIndex];
    if (current.missingPosition === 'operator') {
      if (!isMathOperator(candidate)) {
        return 'ignored';
      }
    } else if (typeof candidate !== 'number' || !Number.isInteger(candidate)) {
      return 'ignored';
    }

    this.typedBuffer = '';

    if (!checkAnswerForProblem(current, candidate)) {
      return this.recordWrongInput();
    }

    return this.acceptCorrectAnswer(candidate);
  }

  public handleKeyChar(
    rawKey: string,
  ): { bufferChanged: boolean; outcome: MathInputOutcome } {
    if (this.isRoundComplete || this.isProblemComplete || this.isProblemFailed) {
      return { bufferChanged: false, outcome: 'ignored' };
    }

    const current = this.queue[this.problemIndex];
    if (current.missingPosition === 'operator') {
      const mapped = mapKeyToOperator(rawKey);
      if (!mapped) {
        return { bufferChanged: false, outcome: 'ignored' };
      }
      return { bufferChanged: false, outcome: this.submitValue(mapped) };
    }

    if (rawKey === '-' || rawKey === '−') {
      if (this.config.allowNegatives && this.typedBuffer === '') {
        this.typedBuffer = '-';
        return { bufferChanged: true, outcome: 'ignored' };
      }
      return { bufferChanged: false, outcome: 'ignored' };
    }

    if (/^[0-9]$/.test(rawKey)) {
      const maxLen = this.typedBuffer.startsWith('-') ? 5 : 4;
      if (this.typedBuffer.length >= maxLen) {
        return { bufferChanged: false, outcome: 'ignored' };
      }
      if (this.typedBuffer === '0') {
        this.typedBuffer = rawKey;
      } else if (this.typedBuffer === '-0') {
        this.typedBuffer = `-${rawKey}`;
      } else {
        this.typedBuffer += rawKey;
      }
      return { bufferChanged: true, outcome: 'ignored' };
    }

    return { bufferChanged: false, outcome: 'ignored' };
  }

  public backspace(): boolean {
    if (
      this.isRoundComplete ||
      this.isProblemComplete ||
      this.isProblemFailed ||
      this.typedBuffer.length === 0
    ) {
      return false;
    }
    this.typedBuffer = this.typedBuffer.slice(0, -1);
    return true;
  }

  public submitTypedBuffer(): MathInputOutcome {
    if (this.isRoundComplete || this.isProblemComplete || this.isProblemFailed) {
      return 'ignored';
    }
    const current = this.queue[this.problemIndex];
    if (current.missingPosition === 'operator') {
      return 'ignored';
    }
    if (this.typedBuffer === '' || this.typedBuffer === '-') {
      return 'ignored';
    }
    const parsed = Number.parseInt(this.typedBuffer, 10);
    if (!Number.isInteger(parsed)) {
      this.typedBuffer = '';
      return 'ignored';
    }
    return this.submitValue(parsed);
  }

  public advanceToNextProblem(): boolean {
    if (this.isRoundComplete) {
      return false;
    }

    if (this.problemIndex + 1 >= this.queue.length) {
      this.isRoundComplete = true;
      return true;
    }

    this.loadProblem(this.problemIndex + 1);
    return true;
  }

  public skipProblem(): void {
    if (this.isRoundComplete) {
      return;
    }
    if (!this.isProblemComplete && !this.isProblemFailed) {
      const current = this.queue[this.problemIndex];
      const stats = this.getOrCreateProblemStats(current);
      stats.skipped = true;
      stats.completed = false;
    }
    this.advanceToNextProblem();
  }

  public jumpToProblem(index: number): void {
    const clamped = Math.max(0, Math.min(index, this.queue.length - 1));
    this.isRoundComplete = false;
    this.loadProblem(clamped);
  }

  public revealCurrentProblem(): void {
    if (this.isRoundComplete || this.isProblemComplete || this.isProblemFailed) {
      return;
    }
    const canonical = getCanonicalAnswer(this.queue[this.problemIndex]);
    this.submitValue(canonical);
  }

  public reset(newProblems?: readonly EquationProblem[]): void {
    if (newProblems && newProblems.length > 0) {
      this.problems = newProblems.map((p) => ({ ...p }));
    }
    this.score = 0;
    this.totalMistakes = 0;
    this.isRoundComplete = false;
    this.problemStats.clear();
    this.resultOrder = [];
    this.queue = [...this.problems];
    this.loadProblem(0);
  }

  private recordWrongInput(): MathInputOutcome {
    const current = this.queue[this.problemIndex];
    const stats = this.getOrCreateProblemStats(current);

    this.mistakesOnProblem += 1;
    this.consecutiveMistakes += 1;
    this.totalMistakes += 1;
    stats.totalMistakes += 1;

    if (this.consecutiveMistakes >= MAX_CONSECUTIVE_STRIKES) {
      this.isProblemFailed = true;
      stats.failures += 1;
      this.requeueFailedProblem(current);
      return 'problem-failed';
    }

    return 'wrong-answer';
  }

  private requeueFailedProblem(problem: EquationProblem): void {
    const remainingCount = this.queue.length - (this.problemIndex + 1);
    if (remainingCount > 0) {
      const offset = Math.max(
        0,
        Math.min(remainingCount - 1, Math.floor(this.rng() * remainingCount)),
      );
      const insertIndex = this.problemIndex + 2 + offset;
      this.queue.splice(insertIndex, 0, problem);
    } else {
      this.queue.push(problem);
    }
  }

  private acceptCorrectAnswer(answer: number | MathOperator): MathInputOutcome {
    this.consecutiveMistakes = 0;
    this.isProblemComplete = true;
    this.solvedValue = answer;

    const current = this.queue[this.problemIndex];
    const stats = this.getOrCreateProblemStats(current);
    this.score += stats.totalMistakes === 0 ? 10 : 5;
    stats.completed = true;
    stats.skipped = false;
    stats.solvedValue = answer;

    return 'problem-complete';
  }

  private getOrCreateProblemStats(problem: EquationProblem): ProblemStats {
    let stats = this.problemStats.get(problem.id);
    if (!stats) {
      stats = {
        problem,
        solvedValue: null,
        totalMistakes: 0,
        failures: 0,
        completed: false,
        skipped: false,
      };
      this.problemStats.set(problem.id, stats);
      this.resultOrder.push(problem.id);
    }
    return stats;
  }

  private getCompletedProblemsCount(): number {
    let count = 0;
    for (const stats of this.problemStats.values()) {
      if (stats.completed || stats.skipped) {
        count += 1;
      }
    }
    return count;
  }

  private buildRoundResults(): ProblemResult[] {
    const results: ProblemResult[] = [];
    for (const id of this.resultOrder) {
      const stats = this.problemStats.get(id);
      if (stats && (stats.completed || stats.skipped)) {
        results.push({
          problem: { ...stats.problem },
          solvedValue: stats.solvedValue,
          mistakes: stats.totalMistakes,
          failures: stats.failures,
          skipped: stats.skipped,
        });
      }
    }
    return results;
  }

  private loadProblem(index: number): void {
    this.problemIndex = index;
    this.typedBuffer = '';
    this.solvedValue = null;
    this.mistakesOnProblem = 0;
    this.consecutiveMistakes = 0;
    this.isProblemComplete = false;
    this.isProblemFailed = false;
    this.choices = buildChoiceTiles(this.queue[index], this.config, this.rng);
  }
}

function mapKeyToOperator(key: string): MathOperator | null {
  switch (key) {
    case '+':
      return '+';
    case '-':
    case '−':
      return '-';
    case '*':
    case 'x':
    case 'X':
    case '×':
      return '×';
    case '/':
    case '÷':
      return '÷';
    default:
      return null;
  }
}
