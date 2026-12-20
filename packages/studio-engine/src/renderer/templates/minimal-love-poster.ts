import { RenderContext, RenderResult } from '../types';
import { escapeXml, truncateText, resolveFont, resolveColor } from '../svg-utils';

export function renderMinimalLovePoster(ctx: RenderContext): RenderResult {
  const { template, theme, payload, imageAssets } = ctx;
  const def = template.templateDefinition;
  const canvas = def.canvas || { width: 1080, height: 1350 };
  const W = canvas.width;
  const H = canvas.height;

  const colors = theme.colors || {};
  const typography = theme.typography || {};
  const spacing = theme.spacing || {};
  const radius = theme.borderRadius || {};

  const bgColor = resolveColor(colors, 'background', '#FFF9F7');
  const textPrimary = resolveColor(colors, 'textPrimary', '#171318');
  const textSecondary = resolveColor(colors, 'textSecondary', '#6B655A');
  const textMuted = resolveColor(colors, 'textMuted', '#A8A49B');
  const accent = resolveColor(colors, 'accent', '#3B1F38');
  const border = resolveColor(colors, 'border', '#E4E2DD');

  const title = truncateText(payload.title || 'Untitled', 60);
  const subtitle = truncateText(payload.subtitle || '', 80);
  const quote = truncateText(payload.quote || '', 120);
  const date = truncateText(payload.date || '', 60);
  const location = truncateText(payload.location || '', 60);
  const heroImage = payload.heroImage || '';

  const pad = 100;
  const imgW = W - pad * 2;
  const imgH = 520;
  const imgY = 300;

  const imgX = pad;
  const imgYPos = imgY;

  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <style>
      .title { font-family: ${resolveFont(typography, 'editorialFont') || 'serif'}; font-size: 64px; font-weight: 700; fill: ${textPrimary}; }
      .subtitle { font-family: ${resolveFont(typography, 'bodyFont') || 'sans-serif'}; font-size: 28px; font-weight: 400; fill: ${textSecondary}; }
      .quote { font-family: ${resolveFont(typography, 'bodyFont') || 'sans-serif'}; font-size: 26px; font-weight: 400; font-style: italic; fill: ${textSecondary}; }
      .date { font-family: ${resolveFont(typography, 'bodyFont') || 'sans-serif'}; font-size: 22px; font-weight: 500; fill: ${textMuted}; letter-spacing: 2px; }
      .location { font-family: ${resolveFont(typography, 'bodyFont') || 'sans-serif'}; font-size: 20px; font-weight: 400; fill: ${textMuted}; }
      .mark { font-family: ${resolveFont(typography, 'editorialFont') || 'serif'}; font-size: 16px; font-weight: 600; fill: ${accent}; letter-spacing: 4px; text-transform: uppercase; }
    </style>
    <linearGradient id="imgFade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${bgColor}" stop-opacity="0"/>
      <stop offset="100%" stop-color="${bgColor}" stop-opacity="1"/>
    </linearGradient>
  </defs>

  <!-- Background -->
  <rect width="${W}" height="${H}" fill="${bgColor}"/>

  <!-- Top accent line -->
  <rect x="${pad}" y="80" width="${W - pad * 2}" height="4" fill="${accent}" opacity="0.6"/>

  <!-- Title -->
  <text x="${pad}" y="150" class="title">${escapeXml(title)}</text>

  <!-- Subtitle -->
  ${subtitle ? `<text x="${pad}" y="210" class="subtitle">${escapeXml(subtitle)}</text>` : ''}

  <!-- Hero Image or placeholder -->
  ${renderHeroImage(heroImage, imgX, imgYPos, imgW, imgH, imageAssets, bgColor, border, radius)}

  <!-- Date -->
  ${date ? `<text x="${pad}" y="${imgYPos + imgH + 60}" class="date">${escapeXml(date)}</text>` : ''}

  <!-- Location -->
  ${location ? `<text x="${pad}" y="${imgYPos + imgH + 95}" class="location">${escapeXml(location)}</text>` : ''}

  <!-- Divider -->
  <line x1="${pad}" y1="${imgYPos + imgH + 120}" x2="${W - pad}" y2="${imgYPos + imgH + 120}" stroke="${border}" stroke-width="1"/>

  <!-- Quote -->
  ${quote ? `<text x="${pad}" y="${imgYPos + imgH + 170}" class="quote">"${escapeXml(quote)}"</text>` : ''}

  <!-- MemoryOS mark -->
  <text x="${W / 2}" y="${H - 40}" text-anchor="middle" class="mark">MEMORYOS</text>
</svg>`;

  return { svg, width: W, height: H };
}

function renderHeroImage(
  url: string,
  x: number,
  y: number,
  w: number,
  h: number,
  imageAssets: Record<string, string> | undefined,
  bgColor: string,
  border: string,
  radius: Record<string, any>
): string {
  const r = typeof radius.md === 'string' ? parseInt(radius.md.replace('px', ''), 10) : 12;

  if (!url) {
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${bgColor}" stroke="${border}" stroke-width="1"/>
      <text x="${x + w / 2}" y="${y + h / 2 + 10}" text-anchor="middle" font-family="sans-serif" font-size="20" fill="#A8A49B">Your Photo</text>`;
  }

  const assetUrl = imageAssets?.['heroImage'] || url;

  return `<clipPath id="heroClip"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/></clipPath>
    <image href="${escapeXml(assetUrl)}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice" clip-path="url(#heroClip)"/>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="url(#imgFade)" opacity="0.3"/>`;
}
