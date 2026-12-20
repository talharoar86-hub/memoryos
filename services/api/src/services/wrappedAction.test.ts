import { describe, expect, it } from 'vitest';
import { USE_IN_WRAPPED, wrappedDestination } from '../../../../apps/app/src/components/memory/detail/wrappedAction';

describe('use in wrapped', () => {
  it('does not claim a memory was attached', () => {
    expect(USE_IN_WRAPPED.action).toBe('Use in Wrapped');
    expect(USE_IN_WRAPPED.explanation).toMatch(/collection/);
    expect(USE_IN_WRAPPED.attachesMemory).toBe(false);
  });

  it('opens the collection Wrapped, or the only existing one', () => {
    expect(wrappedDestination(null, ['w1'])).toBeNull();
    expect(wrappedDestination('', [])).toBeNull();
    expect(wrappedDestination('col-1', [])).toBe('/collection/col-1/wrapped');
    expect(wrappedDestination('col-1', ['w1'])).toBe('/collection/col-1/wrapped/w1');
    expect(wrappedDestination('col-1', ['w1', 'w2'])).toBe('/collection/col-1/wrapped');
  });
});
