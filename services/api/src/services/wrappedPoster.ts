import type { CollectionAnalytics } from './wrapped';

/**
 * Wrapped poster template — a single-page visual composition rendered from the
 * PERSISTED collection analytics of one Wrapped. This is presentation-only:
 * the underlying data model stays independent of the template, so other
 * templates (Year in Review, Anniversary, Group Recap, Minimal, Cinematic)
 * can render the same Wrapped data later.
 *
 * Palette matches the MemoryOS design system (warm ivory / deep plum / rose).
 */

function esc(s: string | null | undefined): string {
  if (!s) return '';
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function formatNumber(n: number): string {
  return n.toLocaleString('en-US');
}

function formatDay(dayKey: string | null): string {
  if (!dayKey) return '';
  const d = new Date(`${dayKey}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dayKey;
  return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

const W = 1080;
const H = 1350;

export function buildWrappedPosterSvg(
  analytics: Partial<CollectionAnalytics>,
  title: string,
  participants: string[]
): string {
  const subtitle = participants.length > 0 ? participants.join(' · ') : 'Your conversation, wrapped.';
  const messageCount = Number(analytics.messageCount || 0);
  const activeDays = Number(analytics.activeDays || 0);
  const memoryCount = Number(analytics.memoryCount || 0);

  const activityRows: Array<{ label: string; value: string }> = [];
  if (analytics.busiestMonth) activityRows.push({ label: 'Most active month', value: analytics.busiestMonth });
  if (analytics.busiestWeekday) activityRows.push({ label: 'Busiest day', value: analytics.busiestWeekday });
  if (analytics.favoriteHour) activityRows.push({ label: 'Favorite chat hour', value: analytics.favoriteHour });
  if (analytics.longestStreak && analytics.longestStreak > 1) activityRows.push({ label: 'Longest streak', value: `${analytics.longestStreak} days` });

  const participantRows = (analytics.participantShares || []).slice(0, 5);
  const maxShare = participantRows.length > 0 ? Math.max(...participantRows.map((p) => p.messageCount), 1) : 1;

  const barY = 640;
  const barGap = 64;
  const participantBars = participantRows
    .map((p, i) => {
      const y = barY + i * barGap;
      const w = Math.max(8, Math.round((p.messageCount / maxShare) * 560));
      return `
  <text x="120" y="${y - 8}" font-family="Manrope, sans-serif" font-size="26" font-weight="600" fill="#171318">${esc(p.name)}${p.isCurrentUser ? ' (you)' : ''}</text>
  <text x="${120 + w + 16}" y="${y - 8}" font-family="Manrope, sans-serif" font-size="24" fill="#8A857A">${p.percent}%</text>
  <rect x="120" y="${y}" width="${w}" height="16" rx="8" fill="#E89AAE"/>
  <rect x="120" y="${y}" width="560" height="16" rx="8" fill="none" stroke="#F0EFEC"/>`;
    })
    .join('');

  const activityItems = activityRows
    .map(
      (row, i) => `
  <text x="120" y="${950 + i * 46}" font-family="Manrope, sans-serif" font-size="24" fill="#8A857A">${esc(row.label)}</text>
  <text x="${W - 120}" y="${950 + i * 46}" text-anchor="end" font-family="Manrope, sans-serif" font-size="26" font-weight="600" fill="#3B1F38">${esc(row.value)}</text>`
    )
    .join('');

  const memoryRows = (analytics.memoryHighlights || []).slice(0, 3);
  const memoryItems = memoryRows
    .map(
      (m, i) => `
  <text x="120" y="${1170 + i * 40}" font-family="Manrope, sans-serif" font-size="24" font-weight="600" fill="#3B1F38">${m.isFavorite ? '♥ ' : ''}${esc(m.title)}</text>`
    )
    .join('');
  const memoryEmpty = memoryRows.length === 0
    ? `
  <text x="120" y="1170" font-family="Manrope, sans-serif" font-size="24" fill="#8A857A">No saved memories from this conversation yet.</text>`
    : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#FFF9F7"/>
      <stop offset="1" stop-color="#FFF5F2"/>
    </linearGradient>
  </defs>
  <rect width="${W}" height="${H}" rx="0" fill="url(#bg)"/>
  <rect x="60" y="60" width="${W - 120}" height="${H - 120}" rx="36" fill="#FFFFFF" stroke="#E4E2DD"/>
  <text x="120" y="190" font-family="Manrope, sans-serif" font-size="24" font-weight="700" letter-spacing="6" fill="#E89AAE">WRAPPED</text>
  <text x="120" y="270" font-family="'Playfair Display', Georgia, serif" font-size="64" font-weight="600" fill="#3B1F38">${esc(title)}</text>
  <text x="120" y="320" font-family="Manrope, sans-serif" font-size="28" fill="#6B655A">${esc(subtitle)}</text>
  <text x="120" y="470" font-family="'Playfair Display', Georgia, serif" font-size="140" font-weight="600" fill="#3B1F38">${formatNumber(messageCount)}</text>
  <text x="120" y="520" font-family="Manrope, sans-serif" font-size="28" fill="#8A857A">Messages exchanged</text>
  <text x="620" y="450" font-family="Manrope, sans-serif" font-size="26" fill="#8A857A">Active days</text>
  <text x="620" y="500" font-family="'Playfair Display', Georgia, serif" font-size="52" font-weight="600" fill="#3B1F38">${formatNumber(activeDays)}</text>
  <text x="860" y="450" font-family="Manrope, sans-serif" font-size="26" fill="#8A857A">Memories kept</text>
  <text x="860" y="500" font-family="'Playfair Display', Georgia, serif" font-size="52" font-weight="600" fill="#3B1F38">${formatNumber(memoryCount)}</text>
  ${participantBars}
  ${activityItems}
  ${memoryItems}${memoryEmpty}
  <text x="120" y="${H - 90}" font-family="Manrope, sans-serif" font-size="22" fill="#A8A49B">Created with MemoryOS</text>
</svg>`;
}
