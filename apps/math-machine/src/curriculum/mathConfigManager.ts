import {
  ALL_MISSING_SLOTS,
  ALL_OPERATORS,
  DEFAULT_MATH_CONFIG,
  NUMBER_CEILINGS,
  ORIENTATION_MODES,
  ROUND_LENGTHS,
  type MathMachineConfig,
  type MathOperator,
  type MaxNumberCeiling,
  type MissingSlotKind,
  type OrientationMode,
  type RoundLength,
} from './mathTypes';

function cloneConfig(config: MathMachineConfig): MathMachineConfig {
  return {
    operations: [...config.operations],
    missingSlots: [...config.missingSlots],
    maxCeiling: config.maxCeiling,
    allowNegatives: config.allowNegatives,
    roundLength: config.roundLength,
    orientationMode: config.orientationMode,
    lockMainControls: config.lockMainControls,
  };
}

export function sanitizeMathConfig(
  raw: Partial<MathMachineConfig> | null | undefined,
): MathMachineConfig {
  if (!raw || typeof raw !== 'object') {
    return cloneConfig(DEFAULT_MATH_CONFIG);
  }

  const validOps = Array.isArray(raw.operations)
    ? ALL_OPERATORS.filter((op) => raw.operations!.includes(op))
    : [];
  const operations: MathOperator[] =
    validOps.length > 0 ? [...validOps] : [...DEFAULT_MATH_CONFIG.operations];

  const validSlots = Array.isArray(raw.missingSlots)
    ? ALL_MISSING_SLOTS.filter((slot) => raw.missingSlots!.includes(slot))
    : [];
  const missingSlots: MissingSlotKind[] =
    validSlots.length > 0
      ? [...validSlots]
      : [...DEFAULT_MATH_CONFIG.missingSlots];

  const maxCeiling: MaxNumberCeiling = (
    NUMBER_CEILINGS as readonly number[]
  ).includes(raw.maxCeiling as number)
    ? (raw.maxCeiling as MaxNumberCeiling)
    : DEFAULT_MATH_CONFIG.maxCeiling;

  const roundLength: RoundLength = (ROUND_LENGTHS as readonly number[]).includes(
    raw.roundLength as number,
  )
    ? (raw.roundLength as RoundLength)
    : DEFAULT_MATH_CONFIG.roundLength;

  const orientationMode: OrientationMode = (
    ORIENTATION_MODES as readonly string[]
  ).includes(raw.orientationMode as string)
    ? (raw.orientationMode as OrientationMode)
    : DEFAULT_MATH_CONFIG.orientationMode;

  return {
    operations,
    missingSlots,
    maxCeiling,
    allowNegatives:
      typeof raw.allowNegatives === 'boolean'
        ? raw.allowNegatives
        : DEFAULT_MATH_CONFIG.allowNegatives,
    roundLength,
    orientationMode,
    lockMainControls:
      typeof raw.lockMainControls === 'boolean'
        ? raw.lockMainControls
        : DEFAULT_MATH_CONFIG.lockMainControls,
  };
}

export class MathConfigManager {
  private config: MathMachineConfig;
  private listeners = new Set<(config: MathMachineConfig) => void>();

  constructor(initial?: Partial<MathMachineConfig>) {
    this.config = sanitizeMathConfig(initial);
  }

  public getConfig(): MathMachineConfig {
    return cloneConfig(this.config);
  }

  public replaceConfig(next: Partial<MathMachineConfig>): MathMachineConfig {
    this.config = sanitizeMathConfig(next);
    this.notify();
    return this.getConfig();
  }

  public toggleOperation(op: MathOperator): boolean {
    const exists = this.config.operations.includes(op);
    if (exists) {
      if (this.config.operations.length <= 1) {
        return false;
      }
      this.config.operations = this.config.operations.filter((item) => item !== op);
    } else {
      this.config.operations = ALL_OPERATORS.filter(
        (item) => item === op || this.config.operations.includes(item),
      );
    }
    this.notify();
    return true;
  }

  public toggleMissingSlot(slot: MissingSlotKind): boolean {
    const exists = this.config.missingSlots.includes(slot);
    if (exists) {
      if (this.config.missingSlots.length <= 1) {
        return false;
      }
      this.config.missingSlots = this.config.missingSlots.filter(
        (item) => item !== slot,
      );
    } else {
      this.config.missingSlots = ALL_MISSING_SLOTS.filter(
        (item) => item === slot || this.config.missingSlots.includes(item),
      );
    }
    this.notify();
    return true;
  }

  public setMaxCeiling(ceiling: MaxNumberCeiling): void {
    if (!(NUMBER_CEILINGS as readonly number[]).includes(ceiling)) {
      return;
    }
    this.config.maxCeiling = ceiling;
    this.notify();
  }

  public setAllowNegatives(allow: boolean): void {
    this.config.allowNegatives = allow;
    this.notify();
  }

  public toggleAllowNegatives(): boolean {
    this.config.allowNegatives = !this.config.allowNegatives;
    this.notify();
    return this.config.allowNegatives;
  }

  public setRoundLength(length: RoundLength): void {
    if (!(ROUND_LENGTHS as readonly number[]).includes(length)) {
      return;
    }
    this.config.roundLength = length;
    this.notify();
  }

  public setOrientationMode(mode: OrientationMode): void {
    if (!(ORIENTATION_MODES as readonly string[]).includes(mode)) {
      return;
    }
    this.config.orientationMode = mode;
    this.notify();
  }

  public cycleOrientationMode(): OrientationMode {
    const idx = ORIENTATION_MODES.indexOf(this.config.orientationMode);
    const next = ORIENTATION_MODES[(idx + 1) % ORIENTATION_MODES.length];
    this.config.orientationMode = next;
    this.notify();
    return next;
  }

  public setLockMainControls(locked: boolean): void {
    this.config.lockMainControls = locked;
    this.notify();
  }

  public resetDefaults(): MathMachineConfig {
    this.config = cloneConfig(DEFAULT_MATH_CONFIG);
    this.notify();
    return this.getConfig();
  }

  public exportJson(): string {
    return JSON.stringify(this.config, null, 2);
  }

  public importJson(raw: string): MathMachineConfig {
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new Error('Invalid JSON file.');
    }

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Math Machine preset JSON must be a configuration object.');
    }

    const obj = parsed as Record<string, unknown>;
    if (!Array.isArray(obj.operations) && !Array.isArray(obj.missingSlots)) {
      throw new Error('Preset JSON is missing operations or missingSlots.');
    }

    this.config = sanitizeMathConfig(obj as Partial<MathMachineConfig>);
    this.notify();
    return this.getConfig();
  }

  public onChange(listener: (config: MathMachineConfig) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    const snapshot = this.getConfig();
    for (const listener of this.listeners) {
      listener(snapshot);
    }
  }
}
