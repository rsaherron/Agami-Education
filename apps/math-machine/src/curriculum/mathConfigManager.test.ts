import { describe, expect, it, vi } from 'vitest';
import { MathConfigManager, sanitizeMathConfig } from './mathConfigManager';
import { DEFAULT_MATH_CONFIG } from './mathTypes';

describe('MathConfigManager', () => {
  it('sanitizes invalid config payloads and enforces non-empty ops and missing slots', () => {
    const sanitized = sanitizeMathConfig({
      operations: [],
      missingSlots: [],
      maxCeiling: 999 as unknown as 100,
      roundLength: 17 as unknown as 10,
      allowNegatives: 'yes' as unknown as boolean,
    });
    expect(sanitized).toEqual(DEFAULT_MATH_CONFIG);
  });

  it('prevents disabling the last active operation or missing-slot kind', () => {
    const manager = new MathConfigManager({
      operations: ['+'],
      missingSlots: ['result'],
    });
    const listener = vi.fn();
    manager.onChange(listener);

    expect(manager.toggleOperation('+')).toBe(false);
    expect(manager.toggleMissingSlot('result')).toBe(false);
    expect(listener).not.toHaveBeenCalled();

    expect(manager.toggleOperation('×')).toBe(true);
    expect(manager.getConfig().operations).toEqual(['+', '×']);
    expect(manager.toggleOperation('+')).toBe(true);
    expect(manager.getConfig().operations).toEqual(['×']);

    expect(manager.toggleMissingSlot('sign')).toBe(true);
    expect(manager.getConfig().missingSlots).toEqual(['result', 'sign']);
    expect(listener).toHaveBeenCalledTimes(3);
  });

  it('updates ceilings, negative toggle, round length, lock, and supports JSON import/export', () => {
    const manager = new MathConfigManager();
    expect(manager.getConfig().orientationMode).toBe('mixed');
    manager.setMaxCeiling(100);
    manager.setAllowNegatives(true);
    manager.setRoundLength(20);
    manager.setOrientationMode('vertical');
    manager.setLockMainControls(true);

    const exported = manager.exportJson();
    const restored = new MathConfigManager();
    restored.importJson(exported);

    expect(restored.getConfig()).toEqual({
      operations: ['+', '-', '×', '÷'],
      missingSlots: ['result', 'number', 'sign'],
      maxCeiling: 100,
      allowNegatives: true,
      roundLength: 20,
      orientationMode: 'vertical',
      lockMainControls: true,
    });

    expect(restored.cycleOrientationMode()).toBe('mixed');
    expect(restored.cycleOrientationMode()).toBe('horizontal');
    expect(restored.cycleOrientationMode()).toBe('vertical');

    // Legacy config payloads without orientationMode default safely to 'mixed'
    expect(
      sanitizeMathConfig({
        operations: ['+'],
        missingSlots: ['result'],
        maxCeiling: 10,
      }).orientationMode,
    ).toBe('mixed');

    expect(() => restored.importJson('{bad json')).toThrow('Invalid JSON file.');
    expect(() => restored.importJson('[]')).toThrow(
      'Math Machine preset JSON must be a configuration object.',
    );

    restored.resetDefaults();
    expect(restored.getConfig()).toEqual(DEFAULT_MATH_CONFIG);
  });
});
