export type MathOperator = '+' | '-' | '×' | '÷';

export const ALL_OPERATORS: readonly MathOperator[] = ['+', '-', '×', '÷'];

export type MissingSlotKind = 'result' | 'number' | 'sign';

export const ALL_MISSING_SLOTS: readonly MissingSlotKind[] = [
  'result',
  'number',
  'sign',
];

export type MissingPosition = 'operandA' | 'operator' | 'operandB' | 'result';

export type EquationOrientation = 'horizontal' | 'vertical';

export type OrientationMode = 'mixed' | 'horizontal' | 'vertical';

export const ORIENTATION_MODES: readonly OrientationMode[] = [
  'mixed',
  'horizontal',
  'vertical',
];

export type MaxNumberCeiling = 10 | 20 | 50 | 100 | 1000;

export const NUMBER_CEILINGS: readonly MaxNumberCeiling[] = [
  10,
  20,
  50,
  100,
  1000,
];

export type RoundLength = 5 | 10 | 15 | 20 | 30;

export const ROUND_LENGTHS: readonly RoundLength[] = [5, 10, 15, 20, 30];

export interface MathMachineConfig {
  operations: MathOperator[];
  missingSlots: MissingSlotKind[];
  maxCeiling: MaxNumberCeiling;
  allowNegatives: boolean;
  roundLength: RoundLength;
  orientationMode: OrientationMode;
  lockMainControls: boolean;
}

export const DEFAULT_MATH_CONFIG: Readonly<MathMachineConfig> = {
  operations: ['+', '-', '×', '÷'],
  missingSlots: ['result', 'number', 'sign'],
  maxCeiling: 20,
  allowNegatives: false,
  roundLength: 10,
  orientationMode: 'mixed',
  lockMainControls: false,
};

export interface EquationProblem {
  id: string;
  operandA: number;
  operator: MathOperator;
  operandB: number;
  result: number;
  missingPosition: MissingPosition;
  orientation: EquationOrientation;
}

export interface ChoiceTile {
  id: string;
  value: number | MathOperator;
  label: string;
}
