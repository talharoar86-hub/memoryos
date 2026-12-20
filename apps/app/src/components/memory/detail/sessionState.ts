export type ShareVisibility = 'only_me' | 'collection' | 'link';

export interface ShareSelection {
  hero: boolean;
  story: boolean;
  people: boolean;
  facts: boolean;
  messages: boolean;
  location: boolean;
  evidence: boolean;
  comments: boolean;
  privateNotes: boolean;
}

export interface ShareConfig {
  visibility: ShareVisibility;
  selection: ShareSelection;
}

export const DEFAULT_SHARE: ShareConfig = {
  visibility: 'only_me',
  selection: {
    hero: true,
    story: true,
    people: true,
    facts: true,
    messages: false,
    location: false,
    evidence: false,
    comments: false,
    privateNotes: false,
  },
};

export type ExportTier = 'standard' | 'hd' | 'hd_premium';

const shareKey = (id: string) => `memoryos.share.${id}`;
const exportKey = (id: string) => `memoryos.export.${id}`;
const exportJobKey = (id: string) => `memoryos.export.job.${id}`;
const mediaKey = (id: string) => `memoryos.media.${id}`;

function isVisibility(value: unknown): value is ShareVisibility {
  return value === 'only_me' || value === 'collection' || value === 'link';
}

function isTier(value: unknown): value is ExportTier {
  return value === 'standard' || value === 'hd' || value === 'hd_premium';
}

export function visibilityLabel(value: ShareVisibility): string {
  switch (value) {
    case 'only_me':
      return 'Only me';
    case 'collection':
      return 'Collection members';
    case 'link':
      return 'Anyone with link';
    default: {
      const unreachable: never = value;
      return unreachable;
    }
  }
}

export function exportTierLabel(tier: ExportTier): string {
  switch (tier) {
    case 'standard':
      return 'Standard';
    case 'hd':
      return 'HD';
    case 'hd_premium':
      return 'HD Premium';
    default: {
      const unreachable: never = tier;
      return unreachable;
    }
  }
}

export function readShareConfig(id: string): ShareConfig {
  if (typeof window === 'undefined') return DEFAULT_SHARE;
  try {
    const raw = sessionStorage.getItem(shareKey(id));
    if (!raw) return DEFAULT_SHARE;
    const parsed = JSON.parse(raw) as { visibility?: unknown; selection?: Partial<ShareSelection> };
    const selection = { ...DEFAULT_SHARE.selection };
    if (parsed.selection) {
      (Object.keys(selection) as Array<keyof ShareSelection>).forEach((key) => {
        if (typeof parsed.selection?.[key] === 'boolean') selection[key] = parsed.selection[key] as boolean;
      });
    }
    return {
      visibility: isVisibility(parsed.visibility) ? parsed.visibility : DEFAULT_SHARE.visibility,
      selection,
    };
  } catch {
    return DEFAULT_SHARE;
  }
}

export function writeShareConfig(id: string, config: ShareConfig): void {
  sessionStorage.setItem(shareKey(id), JSON.stringify(config));
}

export interface StoredShare {
  shareId: string;
  shareUrl: string | null;
  visibility: 'private' | 'members' | 'link' | 'external';
  expiresAt: string | null;
}

export function readStoredShare(id: string): StoredShare | null {
  if (typeof window === 'undefined') return null;
  const raw = sessionStorage.getItem(`${shareKey(id)}.result`);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<StoredShare>;
    if (!parsed.shareId || !parsed.visibility) return null;
    return {
      shareId: parsed.shareId,
      shareUrl: parsed.shareUrl ?? null,
      visibility: parsed.visibility,
      expiresAt: parsed.expiresAt ?? null,
    };
  } catch {
    return null;
  }
}

export function writeStoredShare(id: string, share: StoredShare): void {
  sessionStorage.setItem(`${shareKey(id)}.result`, JSON.stringify(share));
}

export function readExportTier(id: string): ExportTier {
  if (typeof window === 'undefined') return 'standard';
  const raw = sessionStorage.getItem(exportKey(id));
  return isTier(raw) ? raw : 'standard';
}

export function writeExportTier(id: string, tier: ExportTier): void {
  sessionStorage.setItem(exportKey(id), tier);
}

export function readExportJobId(id: string): string | null {
  if (typeof window === 'undefined') return null;
  const raw = sessionStorage.getItem(exportJobKey(id));
  return raw && raw.length > 0 ? raw : null;
}

export function writeExportJobId(id: string, jobId: string): void {
  sessionStorage.setItem(exportJobKey(id), jobId);
}

export function clearExportJobId(id: string): void {
  sessionStorage.removeItem(exportJobKey(id));
}

export function readMediaIndex(id: string): number | null {
  if (typeof window === 'undefined') return null;
  const raw = sessionStorage.getItem(mediaKey(id));
  if (raw == null) return null;
  const index = Number(raw);
  return Number.isInteger(index) && index >= 0 ? index : null;
}

export function writeMediaIndex(id: string, index: number): void {
  sessionStorage.setItem(mediaKey(id), String(index));
}
