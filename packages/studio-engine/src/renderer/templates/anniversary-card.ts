import { RenderContext, RenderResult } from '../types';
import { escapeXml, truncateText, wrapTextToWidth, resolveFont, resolveColor, renderImageBlock } from '../svg-utils';

export function renderAnniversaryCard(ctx: RenderContext): RenderResult {
  const { template, theme, payload, imageAssets } = ctx;
  const def = template.templateDefinition;
  const canvas = def.canvas || { width: 1080, height: 1350 };
  const W = canvas.width;
  const H = canvas.height;

  const colors = theme.colors || {};
  const typography = theme.typography || {};
  const spacing = theme.spacing || {};
  const radius = theme.borderRadius || {};

  const bgColor = resolveColor(colors, 'cardBackground', resolveColor(colors, 'background', '#FFFFFF'));
  const textPrimary = resolveColor(colors, 'textPrimary', '#171318');
  const textSecondary = resolveColor(colors, 'textSecondary', '#6B655A');
  const textMuted = resolveColor(colors, 'textMuted', '#A8A49B');
  const accent = resolveColor(colors, 'accent', resolveColor(colors, 'primaryAccent', '#E89AAE'));
  const border = resolveColor(colors, 'border', '#E4E2DD');

  const title = truncateText(payload.title || 'Happy Anniversary', 40);
  const subtitle = truncateText(payload.subtitle || '', 60);
  const quote = truncateText(payload.quote || '', 160);
  const date = truncateText(payload.date || '', 50);
  const location = truncateText(payload.location || '', 50);
  const heroImage = payload.heroImage || '';

  const pad = 90;
  const frame = 36;
  const imgX = pad;
  const imgY = 470;
  const imgW = W - pad * 2;
  const imgH = 560;

  const titleLines = wrapTextToWidth(title, W - pad * 2, 76);
  const quoteLines = quote ? wrapTextToWidth(quote, W - pad * 2 - 40, 34) : [];

  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <style>
      .eyebrow { font-family: ${resolveFont(typography, 'bodyFont')}; font-size: 22px; font-weight: 600; fill: ${accent}; letter-spacing: 6px; text-transform: uppercase; }
      .title { font-family: ${resolveFont(typography, 'editorialFont')}; font-size: 76px; font-weight: 700; fill: ${textPrimary}; }
      .subtitle { font-family: ${resolveFont(typography, 'bodyFont')}; font-size: 26px; font-weight: 400; fill: ${textSecondary}; }
      .quote { font-family: ${resolveFont(typography, 'bodyFont')}; font-size: 34px; font-weight: 400; font-style: italic; fill: ${textSecondary}; }
      .meta { font-family: ${resolveFont(typography, 'bodyFont')}; font-size: 22px; font-weight: 500; fill: ${textMuted}; letter-spacing: 2px; }
      .mark { font-family: ${resolveFont(typography, 'editorialFont')}; font-size: 18px; font-weight: 600; fill: ${accent}; letter-spacing: 4px; text-transform: uppercase; }
    </style>
  </defs>

  <!-- Background -->
  <rect width="${W}" height="${H}" fill="${bgColor}"/>

  <!-- Keepsake frame -->
  <rect x="${frame}" y="${frame}" width="${W - frame * 2}" height="${H - frame * 2}" rx="28" fill="none" stroke="${border}" stroke-width="2"/>
  <rect x="${frame + 14}" y="${frame + 14}" width="${W - frame * 2 - 28}" height="${H - frame * 2 - 28}" rx="20" fill="none" stroke="${accent}" stroke-width="1" opacity="0.5"/>

  <!-- Eyebrow -->
  <text x="${W / 2}" y="150" text-anchor="middle" class="eyebrow">Anniversary</text>

  <!-- Title -->
  ${titleLines
    .map(
      (line, i) =>
        `<text x="${W / 2}" y="${210 + i * 84}" text-anchor="middle" class="title">${escapeXml(line)}</text>`
    )
    .join('\n  ')}

  <!-- Subtitle -->
  ${subtitle ? `<text x="${W / 2}" y="${210 + titleLines.length * 84 + 20}" text-anchor="middle" class="subtitle">${escapeXml(subtitle)}</text>` : ''}

  <!-- Hero image -->
  ${renderImageBlock({
    x: imgX,
    y: imgY,
    w: imgW,
    h: imgH,
    imageAssets,
    bgColor,
    border,
    radius,
    placeholderLabel: 'Add a Photo',
    clipId: 'cardClip',
    fallbackUrl: heroImage,
  })}

  <!-- Quote -->
  ${quoteLines
    .map(
      (line, i) =>
        `<text x="${W / 2}" y="${imgY + imgH + 70 + i * 44}" text-anchor="middle" class="quote">${escapeXml(line)}</text>`
    )
    .join('\n  ')}

  <!-- Date / location -->
  <text x="${W / 2}" y="${H - 110}" text-anchor="middle" class="meta">${escapeXml([date, location].filter(Boolean).join('  ·  '))}</text>

  <!-- Mark -->
  <text x="${W / 2}" y="${H - 60}" text-anchor="middle" class="mark">MemoryOS</text>
</svg>`;

  return { svg, width: W, height: H };
}
