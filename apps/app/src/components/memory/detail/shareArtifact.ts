const artifacts = new Map<string, { blob: Blob; url: string }>();

export function holdShareArtifact(memoryId: string, blob: Blob): string {
  const previous = artifacts.get(memoryId);
  if (previous) URL.revokeObjectURL(previous.url);
  const url = URL.createObjectURL(blob);
  artifacts.set(memoryId, { blob, url });
  return url;
}

export function readShareArtifact(memoryId: string): { blob: Blob; url: string } | null {
  return artifacts.get(memoryId) ?? null;
}
