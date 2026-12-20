import { resolveContainedPath } from '@memoryos/storage';

export type StudioOutputDecision = 'ok' | 'missing' | 'forbidden';

export function resolveStudioOutputPath(root: string, key: string): string | null {
  return resolveContainedPath(root, key);
}

export function studioOutputDecision(
  creation: { userId: string } | null | undefined,
  requesterId: string,
): StudioOutputDecision {
  if (!creation) return 'missing';
  if (creation.userId !== requesterId) return 'forbidden';
  return 'ok';
}

/** Template, theme, and category payloads are public catalog data, not generated files. */
export function isPublicStudioAssetPath(urlPath: string): boolean {
  return urlPath === '/api/studio/templates'
    || urlPath.startsWith('/api/studio/templates/')
    || urlPath === '/api/studio/themes'
    || urlPath.startsWith('/api/studio/themes/')
    || urlPath === '/api/studio/categories';
}
