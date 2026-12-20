import { RenderContext, RenderResult } from '../types';
import { escapeXml, truncateText, wrapTextToWidth, resolveFont, resolveColor, renderImageBlock } from '../svg-utils';

export function renderCinematicAnniversary(ctx: RenderContext): RenderResult {
  const { template, theme, payload, imageAssets } = ctx;
  const def = template.templateDefinition;
  const canvas = def.canvas || { width: 1080, height: 1350 };
  const W = canvas.width;
  const H = canvas.height;

  const colors = theme.colors || {};
  const typography = theme.typography || {};
  const radius = theme.borderRadius || {};

  const dark = resolveColor(colors, 'dark', resolveColor(colors, 'primary', '#171318'));
  const textOnDark = resolveColor(colors, 'cardBackground', '#F7F3EF');
  const textMuted = resolveColor(colors, 'textMuted', '#C9B7D8');
  const accent = resolveColor(colors, 'primaryAccent', resolveColor(colors, 'accent', '#E89AAE'));

  const title = truncateText(payload.title || '', 44);
  const quote = truncateText(payload.quote || '', 170);
  const date = truncateText(payload.date || '', 50);
  const location = truncateText(payload.location || '', 50);
  const heroImage = payload.heroImage || '';

  const titleLines = title ? wrapTextToWidth(title, W - 160, 80) : [''];
  const quoteLines = quote ? wrapTextToWidth(quote, W - 160, 36) : [];

  const imgX = 0;
  const imgY = 0;
  const imgW = W;
  const imgH = H;

  const letterbox = 70;

  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <radialGradient id="cineVignette" cx="50%" cy="42%" r="75%">
      <stop offset="0%" stop-color="#000000" stop-opacity="0"/>
      <stop offset="100%" stop-color="#000000" stop-opacity="0.55"/>
    </radialGradient>
    <linearGradient id="cineBottom" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#000000" stop-opacity="0"/>
      <stop offset="100%" stop-color="#000000" stop-opacity="0.8"/>
    </linearGradient>
    <style>
      .eyebrow { font-family: ${resolveFont(typography, 'bodyFont')}; font-size: 22px; font-weight: 600; fill: ${accent}; letter-spacing: 8px; text-transform: uppercase; }
      .title { font-family: ${resolveFont(typography, 'editorialFont')}; font-size: 80px; font-weight: 700; fill: ${textOnDark}; }
      .quote { font-family: ${resolveFont(typography, 'bodyFont')}; font-size: 36px; font-weight: 400; font-style: italic; fill: ${textOnDark}; opacity: 0.9; }
      .meta { font-family: ${resolveFont(typography, 'bodyFont')}; font-size: 22px; font-weight: 500; fill: ${textMuted}; letter-spacing: 3px; }
    </style>
  </defs>

  <!-- Background -->
  <rect width="${W}" height="${H}" fill="${dark}"/>

  <!-- Hero image full-bleed -->
  ${
    heroImage
      ? `${renderImageBlock({
          x: imgX,
          y: imgY,
          w: imgW,
          h: imgH,
          imageAssets,
          bgColor: dark,
          border: 'none',
          radius,
          clipId: 'cineClip',
          fallbackUrl: heroImage,
        })}
        <rect width="${W}" height="${H}" fill="url(#cineVignette)"/>
        <rect width="${W}" height="${H}" fill="url(#cineBottom)"/>`
      : `<rect width="${W}" height="${H}" fill="${dark}"/>`
  }

  <!-- Cinematic letterbox bars -->
  <rect x="0" y="0" width="${W}" height="${letterbox}" fill="#000000" opacity="0.85"/>
  <rect x="0" y="${H - letterbox}" width="${W}" height="${letterbox}" fill="#000000" opacity="0.85"/>

  <!-- Eyebrow -->
  <text x="${W / 2}" y="190" text-anchor="middle" class="eyebrow">A MemoryOS Film</text>

  <!-- Title -->
  ${titleLines
    .map(
      (line, i) =>
        `<text x="${W / 2}" y="${H - 360 + i * 92}" text-anchor="middle" class="title">${escapeXml(line)}</text>`
    )
    .join('\n  ')}

  <!-- Quote -->
  ${quoteLines
    .map(
      (line, i) =>
        `<text x="${W / 2}" y="${H - 360 + titleLines.length * 92 + 30 + i * 48}" text-anchor="middle" class="quote">${escapeXml(line)}</text>`
    )
    .join('\n  ')}

  <!-- Date / location -->
  <text x="${W / 2}" y="${H - letterbox - 30}" text-anchor="middle" class="meta">${escapeXml([date, location].filter(Boolean).join('  ·  '))}</text>
</svg>`;

  return { svg, width: W, height: H };
}
