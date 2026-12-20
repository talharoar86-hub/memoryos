import { fetchAuthenticatedBlob } from '@memoryos/api-client';

export interface MemoryCardMessage {
  sender: string;
  text: string;
}

export interface MemoryCardInput {
  title: string;
  date: string;
  story: string;
  people: string;
  emotion: string;
  tags: string[];
  place: string;
  messageCount: number | null;
  mediaCount: number | null;
  heroUrl: string | null;
  messages: MemoryCardMessage[];
}

const WIDTH = 720;
const SCALE = 2;
const PAGE = '#FFF9F7';
const CARD = '#FFFFFF';
const INK = '#3B1F38';
const TEXT = '#171318';
const MUTED = '#6B655A';
const CHIP = '#FFF5F2';
const FONT = 'Segoe UI, sans-serif';

function mediaApiPath(url: string): string | null {
  if (url.startsWith('/api/')) return url;
  try {
    const parsed = new URL(url, 'http://localhost');
    if (parsed.pathname.startsWith('/api/')) return `${parsed.pathname}${parsed.search}`;
  } catch {
    return null;
  }
  return null;
}

function sharpHeroPath(url: string): string | null {
  const path = mediaApiPath(url);
  if (!path) return null;
  const [base, query] = path.split('?');
  if (!query) return path;
  const params = new URLSearchParams(query);
  params.delete('w');
  const rest = params.toString();
  return rest ? `${base}?${rest}` : base;
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, limit = 12): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  words.forEach((word) => {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  });
  if (line) lines.push(line);
  return lines.slice(0, limit);
}

function rounded(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
}

async function loadHero(url: string | null): Promise<ImageBitmap | null> {
  const path = url ? sharpHeroPath(url) : null;
  if (!path) return null;
  const blob = await fetchAuthenticatedBlob(path);
  return createImageBitmap(blob);
}

function strokeIcon(ctx: CanvasRenderingContext2D, draw: (ctx: CanvasRenderingContext2D) => void) {
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.fillStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  draw(ctx);
  ctx.restore();
}

function drawCalendar(ctx: CanvasRenderingContext2D, x: number, y: number) {
  strokeIcon(ctx, (pen) => {
    rounded(pen, x, y + 2, 14, 12, 2);
    pen.stroke();
    pen.beginPath();
    pen.moveTo(x, y + 6);
    pen.lineTo(x + 14, y + 6);
    pen.moveTo(x + 4, y);
    pen.lineTo(x + 4, y + 4);
    pen.moveTo(x + 10, y);
    pen.lineTo(x + 10, y + 4);
    pen.stroke();
  });
}

function drawPeople(ctx: CanvasRenderingContext2D, x: number, y: number) {
  strokeIcon(ctx, (pen) => {
    pen.beginPath();
    pen.arc(x + 5, y + 5, 2.4, 0, Math.PI * 2);
    pen.stroke();
    pen.beginPath();
    pen.arc(x + 11, y + 6, 2, 0, Math.PI * 2);
    pen.stroke();
    pen.beginPath();
    pen.moveTo(x, y + 14);
    pen.bezierCurveTo(x, y + 10, x + 3, y + 9, x + 6, y + 9);
    pen.bezierCurveTo(x + 9, y + 9, x + 10, y + 11, x + 10, y + 14);
    pen.stroke();
  });
}

function drawHeart(ctx: CanvasRenderingContext2D, x: number, y: number) {
  strokeIcon(ctx, (pen) => {
    pen.beginPath();
    pen.moveTo(x + 8, y + 13);
    pen.bezierCurveTo(x + 1, y + 8, x + 1, y + 3, x + 5, y + 3);
    pen.bezierCurveTo(x + 7, y + 3, x + 8, y + 5, x + 8, y + 5);
    pen.bezierCurveTo(x + 8, y + 5, x + 9, y + 3, x + 11, y + 3);
    pen.bezierCurveTo(x + 15, y + 3, x + 15, y + 8, x + 8, y + 13);
    pen.stroke();
  });
}

function drawPin(ctx: CanvasRenderingContext2D, x: number, y: number) {
  strokeIcon(ctx, (pen) => {
    pen.beginPath();
    pen.arc(x + 8, y + 6, 3, 0, Math.PI * 2);
    pen.stroke();
    pen.beginPath();
    pen.moveTo(x + 8, y + 14);
    pen.bezierCurveTo(x + 8, y + 14, x + 13, y + 9, x + 13, y + 6);
    pen.stroke();
    pen.beginPath();
    pen.moveTo(x + 8, y + 14);
    pen.bezierCurveTo(x + 8, y + 14, x + 3, y + 9, x + 3, y + 6);
    pen.stroke();
  });
}

function drawBubble(ctx: CanvasRenderingContext2D, x: number, y: number) {
  strokeIcon(ctx, (pen) => {
    rounded(pen, x, y + 1, 14, 10, 2);
    pen.stroke();
    pen.beginPath();
    pen.moveTo(x + 3, y + 11);
    pen.lineTo(x + 1, y + 14);
    pen.lineTo(x + 6, y + 11);
    pen.stroke();
  });
}

function drawPhoto(ctx: CanvasRenderingContext2D, x: number, y: number) {
  strokeIcon(ctx, (pen) => {
    rounded(pen, x, y + 1, 14, 12, 2);
    pen.stroke();
    pen.beginPath();
    pen.moveTo(x + 1, y + 11);
    pen.lineTo(x + 5, y + 7);
    pen.lineTo(x + 9, y + 11);
    pen.lineTo(x + 13, y + 6);
    pen.stroke();
  });
}

function drawMark(ctx: CanvasRenderingContext2D, x: number, y: number) {
  strokeIcon(ctx, (pen) => {
    pen.beginPath();
    pen.arc(x + 7, y + 7, 6, 0, Math.PI * 2);
    pen.stroke();
    pen.beginPath();
    pen.arc(x + 7, y + 7, 2.4, 0, Math.PI * 2);
    pen.fill();
  });
}

function paint(input: MemoryCardInput, hero: ImageBitmap | null): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not available');

  const margin = 24;
  const cardW = WIDTH - margin * 2;
  const pad = 20;
  const inner = cardW - pad * 2;
  const textX = margin + pad + 24;

  ctx.font = `650 28px ${FONT}`;
  const titleLines = wrap(ctx, input.title || 'Memory', inner, 3);
  ctx.font = `500 16px ${FONT}`;
  const storyLines = input.story ? wrap(ctx, input.story, inner, 8) : [];
  const messageBlocks = input.messages.slice(0, 5).map((message) => {
    ctx.font = `500 14px ${FONT}`;
    return { sender: message.sender, lines: wrap(ctx, message.text, inner - 24, 4) };
  });
  ctx.font = `650 12px ${FONT}`;
  const chips = input.tags.filter(Boolean).map((tag) => ({
    tag,
    width: Math.min(inner, ctx.measureText(tag).width + 20),
  }));

  let body = pad;
  if (hero) body += inner + 16;
  body += titleLines.length * 34 + 8;
  if (input.date) body += 26;
  if (storyLines.length) body += storyLines.length * 24 + 8;
  if (input.people) body += 26;
  if (input.emotion) body += 26;
  if (chips.length) {
    let row = 28;
    let used = 0;
    chips.forEach((chip) => {
      if (used > 0 && used + chip.width + 6 > inner) {
        row += 30;
        used = 0;
      }
      used += chip.width + 6;
    });
    body += row + 4;
  }
  if (input.place) body += 26;
  if (input.messageCount != null || input.mediaCount != null) body += 28;
  messageBlocks.forEach((block) => {
    body += 22 + block.lines.length * 20 + 16;
  });
  body += 36;

  const cardH = body + pad;
  const height = margin + cardH + margin;
  canvas.width = WIDTH * SCALE;
  canvas.height = height * SCALE;
  ctx.scale(SCALE, SCALE);
  ctx.fillStyle = PAGE;
  ctx.fillRect(0, 0, WIDTH, height);
  ctx.fillStyle = CARD;
  rounded(ctx, margin, margin, cardW, cardH, 20);
  ctx.fill();

  let y = margin + pad;
  const x = margin + pad;
  if (hero) {
    const scale = Math.max(inner / hero.width, inner / hero.height);
    const sw = inner / scale;
    const sh = inner / scale;
    const sx = Math.max(0, (hero.width - sw) / 2);
    const sy = Math.max(0, (hero.height - sh) / 2);
    ctx.save();
    rounded(ctx, x, y, inner, inner, 16);
    ctx.clip();
    ctx.drawImage(hero, sx, sy, sw, sh, x, y, inner, inner);
    ctx.restore();
    y += inner + 16;
  }

  ctx.fillStyle = INK;
  ctx.font = `650 28px ${FONT}`;
  titleLines.forEach((line) => {
    ctx.fillText(line, x, y + 26);
    y += 34;
  });
  y += 4;

  ctx.font = `500 14px ${FONT}`;
  ctx.fillStyle = MUTED;
  if (input.date) {
    drawCalendar(ctx, x, y + 2);
    ctx.fillText(input.date, textX, y + 14);
    y += 26;
  }
  if (storyLines.length) {
    ctx.fillStyle = TEXT;
    ctx.font = `500 16px ${FONT}`;
    storyLines.forEach((line) => {
      ctx.fillText(line, x, y + 16);
      y += 24;
    });
    y += 6;
    ctx.font = `500 14px ${FONT}`;
  }
  if (input.people) {
    drawPeople(ctx, x, y + 1);
    ctx.fillStyle = MUTED;
    ctx.fillText(input.people, textX, y + 14);
    y += 26;
  }
  if (input.emotion) {
    drawHeart(ctx, x, y + 1);
    ctx.fillStyle = MUTED;
    ctx.fillText(input.emotion, textX, y + 14);
    y += 26;
  }
  if (chips.length) {
    let chipX = x;
    ctx.font = `650 12px ${FONT}`;
    chips.forEach((chip) => {
      if (chipX > x && chipX + chip.width > x + inner) {
        chipX = x;
        y += 30;
      }
      ctx.fillStyle = CHIP;
      rounded(ctx, chipX, y, chip.width, 24, 12);
      ctx.fill();
      ctx.fillStyle = MUTED;
      ctx.fillText(chip.tag, chipX + 10, y + 16);
      chipX += chip.width + 6;
    });
    y += 32;
    ctx.font = `500 14px ${FONT}`;
  }
  if (input.place) {
    drawPin(ctx, x, y + 1);
    ctx.fillStyle = MUTED;
    ctx.fillText(input.place, textX, y + 14);
    y += 26;
  }
  if (input.messageCount != null || input.mediaCount != null) {
    let countX = x;
    ctx.fillStyle = MUTED;
    ctx.font = `650 13px ${FONT}`;
    if (input.messageCount != null) {
      const label = `${input.messageCount} ${input.messageCount === 1 ? 'message' : 'messages'}`;
      drawBubble(ctx, countX, y + 1);
      ctx.fillText(label, countX + 20, y + 14);
      countX += ctx.measureText(label).width + 36;
    }
    if (input.mediaCount != null) {
      const label = `${input.mediaCount} ${input.mediaCount === 1 ? 'photo' : 'photos'}`;
      drawPhoto(ctx, countX, y + 1);
      ctx.fillStyle = MUTED;
      ctx.fillText(label, countX + 20, y + 14);
    }
    y += 30;
  }
  messageBlocks.forEach((block) => {
    const blockH = 16 + block.lines.length * 20 + 12;
    ctx.fillStyle = CHIP;
    rounded(ctx, x, y, inner, blockH, 12);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.font = `700 12px ${FONT}`;
    ctx.fillText(block.sender, x + 12, y + 18);
    ctx.fillStyle = TEXT;
    ctx.font = `500 14px ${FONT}`;
    block.lines.forEach((line, index) => {
      ctx.fillText(line, x + 12, y + 38 + index * 20);
    });
    y += blockH + 8;
  });

  drawMark(ctx, x, y + 4);
  ctx.fillStyle = INK;
  ctx.font = `700 12px ${FONT}`;
  ctx.fillText('MemoryOS', x + 20, y + 16);
  return canvas;
}

/** Share-card painting. Memory export files come from the export job, not this canvas. */
export function renderMemoryCard(input: MemoryCardInput): Promise<Blob> {
  return (async () => {
    const hero = await loadHero(input.heroUrl).catch(() => null);
    const canvas = paint(input, hero);
    return new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((result) => {
        if (result) resolve(result);
        else reject(new Error('Could not create the image'));
      }, 'image/png');
    });
  })();
}
