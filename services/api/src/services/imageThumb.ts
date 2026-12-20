export function wantsThumbnail(query: Record<string, unknown>): boolean {
  const width = query.w;
  const thumb = query.thumb;
  return width === '400' || thumb === '1' || thumb === 'true';
}

export function isRasterImage(mime?: string | null, category?: string | null): boolean {
  const kind = `${mime || ''} ${category || ''}`.toLowerCase();
  if (!kind.trim()) return false;
  if (kind.includes('video') || kind.includes('audio') || kind.includes('svg')) return false;
  return kind.includes('image') || kind.includes('photo');
}
