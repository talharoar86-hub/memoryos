export function escapeXml(str: string): string {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function truncateText(text: string, maxLength: number): string {
  if (!text) return '';
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength - 3) + '...';
}

export function resolveFont(typography: Record<string, any>, fontKey: string): string {
  const fonts = typography || {};
  return fonts[fontKey] || fonts.bodyFont || 'sans-serif';
}

export function resolveColor(colors: Record<string, any>, colorKey: string, fallback: string): string {
  const c = colors || {};
  return c[colorKey] || fallback;
}

function estimateCharsPerLine(availableWidth: number, fontSize: number): number {
  const avgCharWidth = fontSize * 0.52;
  return Math.max(8, Math.floor(availableWidth / avgCharWidth));
}

export function wrapText(text: string, maxCharsPerLine: number): string[] {
  if (!text) return [''];
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    if (!current) {
      current = word;
      continue;
    }
    const candidate = `${current} ${word}`;
    if (candidate.length > maxCharsPerLine) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export function wrapTextToWidth(text: string, availableWidth: number, fontSize: number): string[] {
  return wrapText(text, estimateCharsPerLine(availableWidth, fontSize));
}

export interface ImageBlockOptions {
  x: number;
  y: number;
  w: number;
  h: number;
  imageAssets?: Record<string, string>;
  assetKey?: string;
  bgColor: string;
  border: string;
  radius: Record<string, any>;
  placeholderLabel?: string;
  clipId: string;
  fallbackUrl?: string;
}

export function renderImageBlock(opts: ImageBlockOptions): string {
  const {
    x,
    y,
    w,
    h,
    imageAssets,
    assetKey = 'heroImage',
    bgColor,
    border,
    radius,
    placeholderLabel = 'Your Photo',
    clipId,
    fallbackUrl,
  } = opts;

  const r = typeof radius.md === 'string' ? parseInt(radius.md.replace('px', ''), 10) : 12;
  const url = fallbackUrl || '';

  if (!url) {
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${bgColor}" stroke="${border}" stroke-width="1"/>
      <text x="${x + w / 2}" y="${y + h / 2 + 8}" text-anchor="middle" font-family="sans-serif" font-size="22" fill="#A8A49B">${escapeXml(placeholderLabel)}</text>`;
  }

  const assetUrl = imageAssets?.[assetKey] || url;

  return `<clipPath id="${clipId}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/></clipPath>
    <image href="${escapeXml(assetUrl)}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${clipId})"/>`;
}
