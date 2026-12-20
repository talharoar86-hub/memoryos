import { RenderContext, RenderResult } from '../types';
import { escapeXml, truncateText, wrapTextToWidth, resolveFont, resolveColor, renderImageBlock } from '../svg-utils';

export function renderInstagramStory(ctx: RenderContext): RenderResult {
  const { template, theme, payload, imageAssets } = ctx;
  const def = template.templateDefinition;
  const canvas = def.canvas || { width: 1080, height: 1920 };
  const W = canvas.width;
  const H = canvas.height;

  const colors = theme.colors || {};
  const typography = theme.typography || {};
  const radius = theme.borderRadius || {};

  const bgColor = resolveColor(colors, 'background', '#3B1F38');
  const bgAlt = resolveColor(colors, 'primary', resolveColor(colors, 'accent', '#5A2D52'));
  const textOnImage = resolveColor(colors, 'cardBackground', '#FFFFFF');
  const accent = resolveColor(colors, 'primaryAccent', resolveColor(colors, 'accent', '#E89AAE'));

  const title = truncateText(payload.title || '', 44);
  const quote = truncateText(payload.quote || '', 140);
  const date = truncateText(payload.date || '', 50);
  const heroImage = payload.heroImage || '';

  const titleLines = title ? wrapTextToWidth(title, W - 160, 72) : [];
  const quoteLines = quote ? wrapTextToWidth(quote, W - 160, 38) : [];

  const hasImage = !!heroImage;
  const bottomBlockHeight = 120 + titleLines.length * 90 + quoteLines.length * 50 + (date ? 50 : 0);
  const titleStartY = H - 140 - bottomBlockHeight + 90;

  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="storyBg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${bgColor}"/>
      <stop offset="100%" stop-color="${bgAlt}"/>
    </linearGradient>
    <linearGradient id="storyOverlay" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#000000" stop-opacity="0"/>
      <stop offset="55%" stop-color="#000000" stop-opacity="0.15"/>
      <stop offset="100%" stop-color="#000000" stop-opacity="0.75"/>
    </linearGradient>
    <style>
      .handle { font-family: ${resolveFont(typography, 'bodyFont')}; font-size: 30px; font-weight: 600; fill: ${textOnImage}; letter-spacing: 1px; }
      .title { font-family: ${resolveFont(typography, 'editorialFont')}; font-size: 72px; font-weight: 700; fill: ${textOnImage}; }
      .quote { font-family: ${resolveFont(typography, 'bodyFont')}; font-size: 38px; font-weight: 400; font-style: italic; fill: ${textOnImage}; opacity: 0.92; }
      .meta { font-family: ${resolveFont(typography, 'bodyFont')}; font-size: 24px; font-weight: 500; fill: ${textOnImage}; opacity: 0.8; letter-spacing: 2px; }
      .dot { font-family: ${resolveFont(typography, 'bodyFont')}; font-size: 24px; fill: ${accent}; }
    </style>
  </defs>

  <!-- Background -->
  <rect width="${W}" height="${H}" fill="url(#storyBg)"/>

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
          clipId: 'storyClip',
          fallbackUrl: heroImage,
        })
        }<rect width="${W}" height="${H}" fill="url(#storyOverlay)"/>`
      : ''
  }

  <!-- Handle -->
  <text x="80" y="90" class="handle">@memoryos</text>
  <circle cx="${W - 90}" cy="84" r="14" fill="${accent}"/>

  <!-- Title -->
  ${titleLines
    .map(
      (line, i) =>
        `<text x="80" y="${titleStartY + i * 90}" class="title">${escapeXml(line)}</text>`
    )
    .join('\n  ')}

  <!-- Quote -->
  ${quoteLines
    .map(
      (line, i) =>
        `<text x="80" y="${titleStartY + titleLines.length * 90 + 30 + i * 50}" class="quote">${escapeXml(line)}</text>`
    )
    .join('\n  ')}

  <!-- Date -->
  ${date ? `<text x="80" y="${H - 90}" class="meta">${escapeXml(date)}</text>` : ''}
</svg>`;

  return { svg, width: W, height: H };
}
