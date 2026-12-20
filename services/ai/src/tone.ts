export const AI_TONES = ['warm', 'nostalgic', 'concise', 'poetic'] as const;

export type AiTone = (typeof AI_TONES)[number];

/** Used when a user has no saved tone or the stored value is not one of the supported tones. */
export const DEFAULT_AI_TONE: AiTone = 'warm';

const INSTRUCTIONS: Record<AiTone, string> = {
  warm: 'Voice: warm and gentle. Stay faithful to the supplied source and do not invent people, dates, or events.',
  nostalgic: 'Voice: nostalgic and reflective. Stay faithful to the supplied source and do not invent people, dates, or events.',
  concise: 'Voice: concise and direct. Stay faithful to the supplied source and do not invent people, dates, or events.',
  poetic: 'Voice: poetic, while remaining faithful to the supplied source. Do not invent people, dates, or events.',
};

export function normalizeAiTone(value: unknown): AiTone {
  if (typeof value !== 'string') return DEFAULT_AI_TONE;
  const tone = value.trim().toLowerCase();
  if ((AI_TONES as readonly string[]).includes(tone)) return tone as AiTone;
  return DEFAULT_AI_TONE;
}

export function toneInstruction(value: unknown): string {
  return INSTRUCTIONS[normalizeAiTone(value)];
}

export function prependTone(prompt: string, value: unknown): string {
  return `${toneInstruction(value)}\n\n${prompt}`;
}
