import { describe, expect, it } from 'vitest';
import { normalizeAiTone, prependTone, toneInstruction } from './tone';

describe('AI tone instructions', () => {
  it('changes the assembled instruction when the preference changes', () => {
    const warm = prependTone('Write the chapter.', 'warm');
    const poetic = prependTone('Write the chapter.', 'poetic');
    expect(warm).not.toBe(poetic);
    expect(warm).toContain(toneInstruction('warm'));
    expect(poetic).toContain(toneInstruction('poetic'));
    expect(poetic.startsWith(toneInstruction('poetic'))).toBe(true);
    expect(poetic.endsWith('Write the chapter.')).toBe(true);
  });

  it('uses warm when the preference is missing or unsupported', () => {
    expect(normalizeAiTone(undefined)).toBe('warm');
    expect(normalizeAiTone('surprise me')).toBe('warm');
    expect(prependTone('Prompt', undefined)).toContain(toneInstruction('warm'));
  });
});
