import { describe, expect, it } from 'vitest';
import { formatScheduleDaysInput, parseScheduleDaysInput } from './dunning';

describe('dunning schedule input helpers', () => {
  it('parses comma/space separated days, deduping and sorting', () => {
    expect(parseScheduleDaysInput('30, 7, 14 7')).toEqual([7, 14, 30]);
    expect(parseScheduleDaysInput('')).toEqual([]);
    expect(parseScheduleDaysInput('0, -1, 1.5, abc, 400, 365')).toEqual([365]);
  });

  it('formats days for the input', () => {
    expect(formatScheduleDaysInput([7, 14, 30])).toBe('7, 14, 30');
  });
});
