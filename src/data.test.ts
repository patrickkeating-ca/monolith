import { describe, expect, it } from 'vitest';
import { allocationData, formatCurrency, formatPercent, holdings, portfolioSummary } from './data';

describe('mock investing data', () => {
  it('formats dashboard metrics for a US investing account', () => {
    expect(formatCurrency(portfolioSummary.value)).toBe('$248,932.18');
    expect(formatPercent(portfolioSummary.dayChangePercent)).toBe('+0.75%');
    expect(formatPercent(-0.21)).toBe('-0.21%');
  });

  it('keeps allocation data aligned with holdings', () => {
    expect(allocationData).toHaveLength(holdings.length);
    expect(allocationData[0]).toEqual({ x: 'VTI', y: 29.9 });
  });
});
