import { RenderContext, RenderResult } from '../types';
import { escapeXml, truncateText, wrapTextToWidth, resolveFont, resolveColor, renderImageBlock } from '../svg-utils';

export function renderMinimalQuoteWallpaper(ctx: RenderContext): RenderResult {
  const { template, theme, payload, imageAssets } = ctx;
  const def = template.templateDefinition;
  const canvas = def.canvas || { width: 1080, height: 1920 };
  const W = canvas.width;
  const H = canvas.height;

  const colors = theme.colors || {};
  const typography = theme.typography || {};
  const radius = theme.borderRadius || {};

  const bgColor = resolveColor(colors, 'background', '#FFF9F7');
  const secondary = resolveColor(colors, 'secondaryPeach', resolveColor(colors, 'secondaryLavender', bgColor));
  const textPrimary = resolveColor(colors, 'textPrimary', '#171318');
  const textMuted = resolveColor(colors, 'textMuted', '#A8A49B');
  const accent = resolveColor(colors, 'accent', '#3B1F38');

  const title = truncateText(payload.title || '', 40);
  const quote = truncateText(payload.quote || '', 220);
  const date = truncateText(payload.date || '', 50);
  const heroImage = payload.heroImage || '';

  const quoteLines = quote ? wrapTextToWidth(quote, W - 180, 70) : [''];
  const totalQuoteHeight = quoteLines.length * 92;
  const quoteStartY = H / 2 - totalQuoteHeight / 2 + 40;

  const hasImage = !!heroImage;

  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="wallBg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${bgColor}"/>
      <stop offset="100%" stop-color="${secondary}"/>
    </linearGradient>
    <linearGradient id="wallOverlay" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${bgColor}" stop-opacity="0.15"/>
      <stop offset="35%" stop-color="${bgColor}" stop-opacity="0.55"/>
      <stop offset="100%" stop-color="${bgColor}" stop-opacity="0.85"/>
    </linearGradient>
    <style>
      .title { font-family: ${resolveFont(typography, 'bodyFont')}; font-size: 26px; font-weight: 600; fill: ${accent}; letter-spacing: 4px; text-transform: uppercase; }
      .quote { font-family: ${resolveFont(typography, 'editorialFont')}; font-size: 70px; font-weight: 700; fill: ${textPrimary}; }
      .meta { font-family: ${resolveFont(typography, 'bodyFont')}; font-size: 24px; font-weight: 500; fill: ${textMuted}; letter-spacing: 2px; }
    </style>
  </defs>

  <!-- Background -->
  <rect width="${W}" height="${H}" fill="url(#wallBg)"/>

  ${
    hasImage
      ? `${renderImageBlock({
          x: 0,
          y: 0,
          w: W,
          h: H,
          imageAssets,
          bgColor,
          border: 'none',
          radius,
          clipId: 'wallClip',
          fallbackUrl: heroImage,
        })
        }<rect width="${W}" height="${H}" fill="url(#wallOverlay)"/>`
      : ''
  }

  <!-- Title -->
  ${title ? `<text x="${W / 2}" y="180" text-anchor="middle" class="title">${escapeXml(title)}</text>` : ''}

  <!-- Quote -->
  ${quoteLines
    .map(
      (line, i) =>
        `<text x="${W / 2}" y="${quoteStartY + i * 92}" text-anchor="middle" class="quote">${escapeXml(line)}</text>`
    )
    .join('\n  ')}

  <!-- Date -->
  ${date ? `<text x="${W / 2}" y="${H - 160}" text-anchor="middle" class="meta">${escapeXml(date)}</text>` : ''}
</svg>`;

  return { svg, width: W, height: H };
}
