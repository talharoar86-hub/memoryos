/**
 * Temporal Diversity Module
 * 
 * Ensures candidates are distributed across the conversation timeline
 * rather than clustering in one short period.
 */

export interface TemporalCandidate {
  id: string;
  title: string;
  eventDate?: Date | null;
  compositeScore: number;
  sourceMessageIds: string[];
  [key: string]: any;
}

export interface TimelineEra {
  label: string;
  start: Date;
  end: Date;
  candidateIds: string[];
}

/**
 * Group candidates into chronological eras (months).
 */
function groupByMonth(candidates: TemporalCandidate[]): Map<string, TemporalCandidate[]> {
  const groups = new Map<string, TemporalCandidate[]>();
  
  for (const c of candidates) {
    if (!c.eventDate) {
      const key = 'unknown';
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(c);
      continue;
    }
    
    const d = new Date(c.eventDate);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(c);
  }
  
  return groups;
}

/**
 * Re-rank candidates to ensure temporal diversity.
 * Boosts candidates from underrepresented eras while keeping quality ordering.
 */
export function ensureTemporalDiversity(candidates: TemporalCandidate[]): TemporalCandidate[] {
  if (candidates.length <= 5) return candidates; // Too few to worry about
  
  const monthGroups = groupByMonth(candidates);
  
  // If all in one era, no adjustment needed
  const nonUnknownGroups = [...monthGroups.entries()].filter(([k]) => k !== 'unknown');
  if (nonUnknownGroups.length <= 1) return candidates;
  
  // Calculate what fraction of candidates each era should have vs. does have
  const totalCandidates = candidates.length;
  const totalMonths = nonUnknownGroups.length;
  const idealPerMonth = totalCandidates / totalMonths;
  
  // Identify over-represented eras
  const overRepresented = new Set<string>();
  for (const [month, cands] of nonUnknownGroups) {
    if (cands.length > idealPerMonth * 2) {
      overRepresented.add(month);
    }
  }
  
  // If nothing is over-represented, return as-is
  if (overRepresented.size === 0) return candidates;
  
  // Re-rank: take turns picking from each era (round-robin) while respecting scores
  const sortedByEra = new Map<string, TemporalCandidate[]>();
  for (const [month, cands] of monthGroups) {
    sortedByEra.set(month, [...cands].sort((a, b) => b.compositeScore - a.compositeScore));
  }
  
  const result: TemporalCandidate[] = [];
  const eraKeys = [...sortedByEra.keys()].sort();
  let added = true;
  
  while (added) {
    added = false;
    for (const era of eraKeys) {
      const eraCandidates = sortedByEra.get(era)!;
      if (eraCandidates.length > 0) {
        result.push(eraCandidates.shift()!);
        added = true;
      }
    }
  }
  
  return result;
}

/**
 * Get timeline eras with their candidate counts for analytics/UI.
 */
export function getTimelineEras(candidates: TemporalCandidate[]): TimelineEra[] {
  const monthGroups = groupByMonth(candidates);
  const eras: TimelineEra[] = [];
  
  for (const [key, cands] of monthGroups) {
    if (key === 'unknown') continue;
    
    const [year, month] = key.split('-').map(Number);
    const start = new Date(year, month - 1, 1);
    const end = new Date(year, month, 0, 23, 59, 59);
    
    eras.push({
      label: start.toLocaleDateString(undefined, { year: 'numeric', month: 'long' }),
      start,
      end,
      candidateIds: cands.map(c => c.id),
    });
  }
  
  return eras.sort((a, b) => a.start.getTime() - b.start.getTime());
}
