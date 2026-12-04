import {
  ALL_OPERATORS,
  type EquationProblem,
  type MathOperator,
} from './mathTypes';

const OPERATOR_DISPLAY: Record<MathOperator, string> = {
  '+': '+',
  '-': '−',
  '×': '×',
  '÷': '÷',
};

const OPERATOR_SPEECH: Record<MathOperator, string> = {
  '+': 'plus',
  '-': 'minus',
  '×': 'times',
  '÷': 'divided by',
};

export function isMathOperator(value: unknown): value is MathOperator {
  return (
    typeof value === 'string' &&
    (ALL_OPERATORS as readonly string[]).includes(value)
  );
}

export function formatOperatorDisplay(op: MathOperator): string {
  return OPERATOR_DISPLAY[op];
}

export function isEquationTrue(
  a: number,
  op: MathOperator,
  b: number,
  c: number,
): boolean {
  if (!Number.isInteger(a) || !Number.isInteger(b) || !Number.isInteger(c)) {
    return false;
  }

  switch (op) {
    case '+':
      return a + b === c;
    case '-':
      return a - b === c;
    case '×':
      return a * b === c;
    case '÷':
      return b !== 0 && b * c === a;
    default:
      return false;
  }
}

export function checkAnswerForProblem(
  problem: EquationProblem,
  candidate: number | MathOperator,
): boolean {
  if (problem.missingPosition === 'operator') {
    if (!isMathOperator(candidate)) {
      return false;
    }
    return isEquationTrue(
      problem.operandA,
      candidate,
      problem.operandB,
      problem.result,
    );
  }

  if (typeof candidate !== 'number' || !Number.isInteger(candidate)) {
    return false;
  }

  switch (problem.missingPosition) {
    case 'operandA':
      return isEquationTrue(
        candidate,
        problem.operator,
        problem.operandB,
        problem.result,
      );
    case 'operandB':
      return isEquationTrue(
        problem.operandA,
        problem.operator,
        candidate,
        problem.result,
      );
    case 'result':
      return isEquationTrue(
        problem.operandA,
        problem.operator,
        problem.operandB,
        candidate,
      );
  }
}

export function getCanonicalAnswer(
  problem: EquationProblem,
): number | MathOperator {
  switch (problem.missingPosition) {
    case 'operandA':
      return problem.operandA;
    case 'operator':
      return problem.operator;
    case 'operandB':
      return problem.operandB;
    case 'result':
      return problem.result;
  }
}

export function formatSignedNumber(n: number): string {
  if (n < 0) {
    return `−${Math.abs(n)}`;
  }
  return String(n);
}

export function formatOperandForDisplay(
  n: number,
  wrapNegative: boolean,
): string {
  const formatted = formatSignedNumber(n);
  if (wrapNegative && n < 0) {
    return `(${formatted})`;
  }
  return formatted;
}

export function formatEquationString(
  problem: EquationProblem,
  fillValue?: number | MathOperator | '?',
): string {
  const slotValue = (
    pos: EquationProblem['missingPosition'],
    actual: number | MathOperator,
    wrapNegative: boolean,
  ): string => {
    const val =
      problem.missingPosition === pos && fillValue !== undefined
        ? fillValue
        : actual;

    if (val === '?') {
      return '?';
    }
    if (isMathOperator(val)) {
      return formatOperatorDisplay(val);
    }
    return formatOperandForDisplay(val, wrapNegative);
  };

  const aStr = slotValue('operandA', problem.operandA, false);
  const opStr = slotValue('operator', problem.operator, false);
  const bStr = slotValue('operandB', problem.operandB, true);
  const cStr = slotValue('result', problem.result, false);

  return `${aStr} ${opStr} ${bStr} = ${cStr}`;
}

function numberToSpeech(n: number): string {
  if (n < 0) {
    return `negative ${Math.abs(n)}`;
  }
  return String(n);
}

export function formatEquationToSpeech(problem: EquationProblem): string {
  const aSpeech =
    problem.missingPosition === 'operandA'
      ? 'what'
      : numberToSpeech(problem.operandA);
  const opSpeech =
    problem.missingPosition === 'operator'
      ? 'mystery sign'
      : OPERATOR_SPEECH[problem.operator];
  const bSpeech =
    problem.missingPosition === 'operandB'
      ? 'what'
      : numberToSpeech(problem.operandB);
  const cSpeech =
    problem.missingPosition === 'result'
      ? 'what'
      : numberToSpeech(problem.result);

  if (problem.missingPosition === 'operator') {
    return `${aSpeech} ${opSpeech} ${bSpeech} equals ${cSpeech}.`;
  }
  return `${aSpeech} ${opSpeech} ${bSpeech} equals ${cSpeech}?`;
}
