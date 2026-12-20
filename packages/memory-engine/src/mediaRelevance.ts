export interface MediaForRelevance {
  id: string;
  importId: string;
  messageId: string | null;
  originalFilename: string | null;
}

export interface MessageForMedia {
  id: string;
  importId: string;
  sentAt: Date;
  mediaReference?: string | null;
}

/**
 * Keep only media that belongs to this import and to a message in the candidate context.
 * Prefer explicit messageId links; fall back to filename match on mediaReference.
 */
export function filterRelevantMediaIds(input: {
  importId: string;
  candidateMessageIds: string[];
  allMessages: MessageForMedia[];
  allMedia: MediaForRelevance[];
  proposedMediaIds: string[];
}): string[] {
  const allowedMessages = new Set(
    input.candidateMessageIds.filter((id) =>
      input.allMessages.some((m) => m.id === id && m.importId === input.importId),
    ),
  );
  if (allowedMessages.size === 0) return [];

  const byId = new Map(input.allMedia.filter((m) => m.importId === input.importId).map((m) => [m.id, m]));
  const filenameByMessage = new Map<string, string>();
  for (const msg of input.allMessages) {
    if (msg.mediaReference) filenameByMessage.set(msg.id, msg.mediaReference);
  }

  const valid: string[] = [];
  for (const mediaId of input.proposedMediaIds) {
    const media = byId.get(mediaId);
    if (!media) continue;
    if (media.messageId && allowedMessages.has(media.messageId)) {
      valid.push(media.id);
      continue;
    }
    const linkedByName = [...allowedMessages].some((messageId) => {
      const ref = filenameByMessage.get(messageId);
      return !!ref && media.originalFilename && (ref === media.originalFilename || ref.endsWith(media.originalFilename));
    });
    if (linkedByName) valid.push(media.id);
  }
  return Array.from(new Set(valid));
}

/** Rank media that is actually attached to candidate messages (not nearby dump). */
export function mediaIdsForCandidateMessages(input: {
  importId: string;
  candidateMessageIds: string[];
  allMedia: MediaForRelevance[];
}): string[] {
  const allowed = new Set(input.candidateMessageIds);
  return input.allMedia
    .filter((m) => m.importId === input.importId && m.messageId && allowed.has(m.messageId))
    .map((m) => m.id);
}
