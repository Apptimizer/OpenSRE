import { describe, expect, it } from 'vitest';
import { canEditAsRows, coerceLimitValue, limitsToRows, rowsToLimits } from './limitsRows';

describe('limitsRows', () => {
  it('coerces digits, booleans and strings', () => {
    expect(coerceLimitValue(' 200 ')).toBe(200);
    expect(coerceLimitValue('1.5')).toBe(1.5);
    expect(coerceLimitValue('true')).toBe(true);
    expect(coerceLimitValue('false')).toBe(false);
    expect(coerceLimitValue('gpt-4')).toBe('gpt-4');
  });

  it('round-trips scalar objects', () => {
    const obj = { max_turns: 200, strict: false, tier: 'gold' };
    expect(canEditAsRows(obj)).toBe(true);
    expect(rowsToLimits(limitsToRows(obj))).toEqual({ value: obj });
  });

  it('refuses rows mode when a value would change type or is nested', () => {
    expect(canEditAsRows({ a: { b: 1 } })).toBe(false);
    expect(canEditAsRows({ a: [1] })).toBe(false);
    expect(canEditAsRows({ a: null })).toBe(false);
    expect(canEditAsRows({ a: '200' })).toBe(false);
    expect(canEditAsRows([])).toBe(false);
    expect(canEditAsRows({})).toBe(true);
  });

  it('ignores blank rows and reports half-filled or duplicate rows', () => {
    expect(rowsToLimits([{ key: '', value: '' }])).toEqual({ value: {} });
    expect(rowsToLimits([{ key: 'a', value: '' }]).error).toMatch(/value/);
    expect(rowsToLimits([{ key: ' ', value: '3' }]).error).toMatch(/name/);
    expect(
      rowsToLimits([
        { key: 'a', value: '1' },
        { key: 'a ', value: '2' },
      ]).error,
    ).toMatch(/twice/);
  });
});
