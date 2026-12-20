/**
 * Candidate Scoring Module
 * Computes multi-dimensional scores and a composite ranking score (0-100).
 */
export interface ScoringSignals {
  relationshipRelevance: number;
  emotionalSignificance: number;
  novelty: number;
  uniqueness: number;
  contextCompleteness: number;
  eventClarity: number;
  storyPotential: number;
  mediaRelevance: number;
  milestoneStrength: number;
  temporalImportance: number;
  sourceConfidence: number;
}

export interface ScoredCandidate {
  id: string;
  title: string;
  description?: string | null;
  type?: string | null;
  eventDate?: Date | null;
  sourceMessageIds: string[];
  mediaIds: string[];
  confidence: number;
  importance: number;
  signals: ScoringSignals;
  compositeScore: number;
  [key: string]: any;
}

const SIGNAL_WEIGHTS: Record<keyof ScoringSignals, number> = {
  relationshipRelevance: 0.15,
  emotionalSignificance: 0.15,
  novelty: 0.08,
  uniqueness: 0.10,
  contextCompleteness: 0.12,
  eventClarity: 0.10,
  storyPotential: 0.12,
  mediaRelevance: 0.08,
  milestoneStrength: 0.05,
  temporalImportance: 0.03,
  sourceConfidence: 0.02,
};

const HIGH_EMOTION_TYPES = [
  'birthday', 'anniversary', 'celebration', 'confession',
  'reconciliation', 'emotional_moment', 'first_time',
];

const MEDIA_RICH_TYPES = [
  'trip', 'celebration', 'birthday', 'achievement', 'milestone',
];

export function computeSignals(
  candidate: {
    title: string;
    description?: string | null;
    type?: string | null;
    confidence: number;
    importance: number;
    sourceMessageIds: string[];
    mediaIds: string[];
  },
  context: {
    totalMessages: number;
    totalCandidates: number;
    candidateTypeCounts: Record<string, number>;
    messageDensityInWindow: number;
  }
): ScoringSignals {
  const type = (candidate.type || '').toLowerCase();
  const desc = (candidate.description || '').toLowerCase();
  const title = candidate.title.toLowerCase();
  const messageSupport = Math.min(candidate.sourceMessageIds.length / 5, 1);
  const sourceConfidence = Math.round(messageSupport * 50 + (candidate.confidence / 100) * 50);
  const contextCompleteness = Math.min(
    Math.round((candidate.sourceMessageIds.length / Math.max(context.totalMessages, 1)) * 1000),
    100
  );
  const eventClarity = Math.min(
    Math.round(messageSupport * 40 + (candidate.confidence / 100) * 40 + (candidate.sourceMessageIds.length > 3 ? 20 : 0)),
    100
  );
  const mediaCount = candidate.mediaIds?.length || 0;
  const isMediaRichType = MEDIA_RICH_TYPES.some(t => type.includes(t));
  const mediaRelevance = Math.min(
    Math.round((mediaCount > 0 ? 50 : 0) + (mediaCount >= 3 ? 30 : mediaCount * 10) + (isMediaRichType ? 20 : 0)),
    100
  );
  const isHighEmotion = HIGH_EMOTION_TYPES.some(t => type.includes(t));
  const emotionalSignificance = Math.min(
    Math.round((isHighEmotion ? 60 : 30) + (candidate.importance / 100) * 30 + (/❤️|💕|😭|🥺|miss you|love you/i.test(desc + title) ? 10 : 0)),
    100
  );
  const isMilestone = type.includes('milestone') || type.includes('first_time') || type.includes('achievement') || type.includes('anniversary');
  const milestoneStrength = Math.min(Math.round((isMilestone ? 70 : 20) + (candidate.importance / 100) * 30), 100);
  const typeCount = context.candidateTypeCounts[type] || 1;
  const novelty = Math.max(0, Math.round(100 - (typeCount / Math.max(context.totalCandidates, 1)) * 100));
  const relationshipRelevance = Math.min(Math.round((context.messageDensityInWindow > 0.1 ? 60 : 40) + (candidate.importance / 100) * 40), 100);
  const storyPotential = Math.min(
    Math.round((candidate.sourceMessageIds.length >= 3 ? 40 : 20) + (mediaCount >= 2 ? 30 : mediaCount * 10) + (isHighEmotion || isMilestone ? 30 : 10)),
    100
  );
  const temporalImportance = 50;
  const uniqueness = 70;
  return {
    relationshipRelevance, emotionalSignificance, novelty, uniqueness,
    contextCompleteness, eventClarity, storyPotential, mediaRelevance,
    milestoneStrength, temporalImportance, sourceConfidence,
  };
}

export function computeCompositeScore(signals: ScoringSignals): number {
  let score = 0;
  for (const [key, weight] of Object.entries(SIGNAL_WEIGHTS)) {
    score += signals[key as keyof ScoringSignals] * weight;
  }
  return Math.round(Math.max(0, Math.min(100, score)));
}

export function scoreCandidates(
  candidates: Array<{
    id: string;
    title: string;
    description?: string | null;
    type?: string | null;
    eventDate?: Date | null;
    sourceMessageIds: string[];
    mediaIds: string[];
    confidence: number;
    importance: number;
    location?: string | null;
    quote?: string | null;
    [key: string]: unknown;
  }>,
  context: { totalMessages: number; totalCandidates: number }
): ScoredCandidate[] {
  const candidateTypeCounts: Record<string, number> = {};
  for (const c of candidates) {
    const t = (c.type || 'unknown').toLowerCase();
    candidateTypeCounts[t] = (candidateTypeCounts[t] || 0) + 1;
  }
  return candidates.map(c => {
    const signals = computeSignals(c, {
      ...context,
      totalCandidates: candidates.length,
      candidateTypeCounts,
      messageDensityInWindow: c.sourceMessageIds.length / Math.max(context.totalMessages, 1),
    });
    return { ...c, signals, compositeScore: computeCompositeScore(signals) };
  });
}
