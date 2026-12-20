/**
 * Candidate Deduplication Module
 * 
 * Detects and removes duplicate or near-duplicate candidates that refer
 * to the same real-world event.
 */

export interface DedupCandidate {
  id: string;
  title: string;
  description?: string | null;
  eventDate?: Date | null;
  sourceMessageIds: string[];
  compositeScore: number;
  [key: string]: any;
}

/**
 * Simple string similarity using Jaccard index on word sets.
 */
function jaccardSimilarity(a: string, b: string): number {
  const wordsA = new Set(a.toLowerCase().split(/\s+/).filter(w => w.length > 2));
  const wordsB = new Set(b.toLowerCase().split(/\s+/).filter(w => w.length > 2));
  
  if (wordsA.size === 0 && wordsB.size === 0) return 1;
  if (wordsA.size === 0 || wordsB.size === 0) return 0;
  
  let intersection = 0;
  for (const word of wordsA) {
    if (wordsB.has(word)) intersection++;
  }
  
  const union = new Set([...wordsA, ...wordsB]).size;
  return union === 0 ? 0 : intersection / union;
}

/**
 * Compute message overlap ratio between two candidates.
 */
function messageOverlap(a: string[], b: string[]): number {
  if (a.length === 0 && b.length === 0) return 1;
  if (a.length === 0 || b.length === 0) return 0;
  
  const setA = new Set(a);
  const setB = new Set(b);
  
  let intersection = 0;
  for (const id of setA) {
    if (setB.has(id)) intersection++;
  }
  
  const union = new Set([...setA, ...setB]).size;
  return union === 0 ? 0 : intersection / union;
}

/**
 * Check if two dates are within a proximity window (default 3 days).
 */
function datesAreClose(a: Date | null | undefined, b: Date | null | undefined, windowDays = 3): boolean {
  if (!a || !b) return false;
  const diffMs = Math.abs(a.getTime() - b.getTime());
  return diffMs <= windowDays * 24 * 60 * 60 * 1000;
}

/**
 * Determine if two candidates are duplicates based on multiple signals.
 */
function areDuplicates(a: DedupCandidate, b: DedupCandidate): boolean {
  // High message overlap is the strongest signal
  const msgOverlap = messageOverlap(a.sourceMessageIds, b.sourceMessageIds);
  if (msgOverlap > 0.6) return true;
  
  // Title similarity + date proximity
  const titleSim = jaccardSimilarity(a.title, b.title);
  const dateClose = datesAreClose(a.eventDate, b.eventDate);
  
  if (titleSim > 0.5 && dateClose) return true;
  if (titleSim > 0.7) return true; // Very similar titles regardless of date
  
  // Description similarity + message overlap
  const descSim = jaccardSimilarity(a.description || '', b.description || '');
  if (descSim > 0.6 && msgOverlap > 0.3) return true;
  
  return false;
}

/**
 * Deduplicate candidates, keeping the highest-scored one from each cluster.
 */
export function deduplicateCandidates(candidates: DedupCandidate[]): DedupCandidate[] {
  if (candidates.length <= 1) return candidates;
  
  // Sort by score descending so we keep the best
  const sorted = [...candidates].sort((a, b) => b.compositeScore - a.compositeScore);
  
  const kept: DedupCandidate[] = [];
  const removed = new Set<string>();
  
  for (let i = 0; i < sorted.length; i++) {
    if (removed.has(sorted[i].id)) continue;
    
    kept.push(sorted[i]);
    
    // Mark all lower-scored duplicates as removed
    for (let j = i + 1; j < sorted.length; j++) {
      if (removed.has(sorted[j].id)) continue;
      if (areDuplicates(sorted[i], sorted[j])) {
        removed.add(sorted[j].id);
      }
    }
  }
  
  return kept;
}
