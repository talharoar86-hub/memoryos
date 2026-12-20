/** Wrapped is generated from a collection import. This action never attaches one memory. */
export const USE_IN_WRAPPED = {
  action: 'Use in Wrapped',
  explanation: 'Wrapped is generated from the memories in this collection.',
  empty: 'No Wrapped yet for this collection.',
  noCollection: 'This memory is not in a collection.',
  attachesMemory: false,
} as const;

export function wrappedDestination(collectionId: string | null | undefined, wrappedIds: string[]): string | null {
  if (!collectionId) return null;
  if (wrappedIds.length === 1) return `/collection/${collectionId}/wrapped/${wrappedIds[0]}`;
  return `/collection/${collectionId}/wrapped`;
}
