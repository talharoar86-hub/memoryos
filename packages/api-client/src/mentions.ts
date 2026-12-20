export function mentionQueryAtCursor(text: string, cursor: number): string | null {
  const safeCursor = Math.max(0, Math.min(cursor, text.length));
  const match = text.slice(0, safeCursor).match(/(^|\s)@([^\s@]*)$/);
  return match ? match[2] : null;
}

export function retainedMentionIds(
  text: string,
  selected: Array<{ userId: string; displayName: string }>,
): string[] {
  const seen = new Set<string>();
  const ids: string[] = [];
  for (const member of selected) {
    const name = member.displayName.trim();
    if (!name || !text.includes(`@${name}`) || seen.has(member.userId)) continue;
    seen.add(member.userId);
    ids.push(member.userId);
  }
  return ids;
}

/** Drops the author, non-members, duplicates, and blank ids. Invalid ids do not fail the comment. */
export function eligibleMentionIds(input: {
  actorId: string;
  requestedIds: string[];
  activeMemberIds: string[];
}): string[] {
  const active = new Set(input.activeMemberIds);
  const seen = new Set<string>();
  const ids: string[] = [];
  for (const id of input.requestedIds) {
    if (!id || id === input.actorId || !active.has(id) || seen.has(id)) continue;
    seen.add(id);
    ids.push(id);
  }
  return ids;
}

export function mentionDedupeKey(commentId: string): string {
  return `mention:${commentId}`;
}
