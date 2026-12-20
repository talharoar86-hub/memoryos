/**
 * Adaptive Candidate Count Module
 * 
 * Determines how many candidates to target based on conversation volume,
 * chunk count, event density, signal strength, diversity, and story potential.
 * 
 * Uses the scaling table from the product spec:
 *   50–150 messages:   5–12 candidates
 *   150–300:          10–20
 *   300–500:          15–30
 *   500–1,000:        25–50
 *   1,000–3,000:      40–80
 *   3,000+:           60–120
 */

export interface AdaptiveTargetInput {
  messageCount: number;
  chunkCount: number;
  /** Messages per day — higher density = more events to find */
  eventDensity: number;
  /** Ratio of media-rich messages to total (0-1) */
  mediaRatio: number;
  /** Number of distinct participants */
  participantCount: number;
  /** Span of the conversation in days */
  conversationSpanDays: number;
}

export interface AdaptiveTargetResult {
  min: number;
  max: number;
  target: number;
}

/**
 * Compute the adaptive target candidate count.
 */
export function computeAdaptiveTarget(input: AdaptiveTargetInput): AdaptiveTargetResult {
  const { messageCount, chunkCount, eventDensity, mediaRatio, participantCount, conversationSpanDays } = input;

  // Base range from message count
  let baseMin: number;
  let baseMax: number;

  if (messageCount < 50) {
    baseMin = 3; baseMax = 8;
  } else if (messageCount < 150) {
    baseMin = 5; baseMax = 12;
  } else if (messageCount < 300) {
    baseMin = 10; baseMax = 20;
  } else if (messageCount < 500) {
    baseMin = 15; baseMax = 30;
  } else if (messageCount < 1000) {
    baseMin = 25; baseMax = 50;
  } else if (messageCount < 3000) {
    baseMin = 40; baseMax = 80;
  } else {
    baseMin = 60; baseMax = 120;
  }

  // Adjustments based on signal strength
  let adjustment = 1.0;

  // More chunks = more distinct events possible
  if (chunkCount > 5) adjustment += 0.1;
  if (chunkCount > 10) adjustment += 0.1;
  if (chunkCount > 20) adjustment += 0.1;

  // High event density (messages per day) suggests more memorable moments
  if (eventDensity > 50) adjustment += 0.1;
  if (eventDensity > 100) adjustment += 0.1;

  // Media-rich conversations have more media-linked candidates
  if (mediaRatio > 0.1) adjustment += 0.05;
  if (mediaRatio > 0.2) adjustment += 0.05;

  // More participants = more relationship dynamics
  if (participantCount > 2) adjustment += 0.05;
  if (participantCount > 5) adjustment += 0.05;

  // Long conversation spans have more temporal diversity
  if (conversationSpanDays > 30) adjustment += 0.05;
  if (conversationSpanDays > 90) adjustment += 0.05;
  if (conversationSpanDays > 365) adjustment += 0.1;

  // Cap adjustment to prevent runaway counts
  adjustment = Math.min(adjustment, 1.5);

  const min = Math.max(3, Math.round(baseMin * adjustment));
  const max = Math.max(min + 1, Math.round(baseMax * adjustment));
  const target = Math.round((min + max) / 2);

  return { min, max, target };
}
