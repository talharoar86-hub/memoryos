export type ShareVisibility = 'private' | 'members' | 'link' | 'external';
export type ExportTier = 'standard' | 'hd' | 'hd_premium';

export interface ShareSelection {
  hero: boolean;
  story: boolean;
  facts: boolean;
  people: boolean;
  messages: boolean;
  location: boolean;
  evidence: boolean;
  comments: boolean;
  privateNotes: boolean;
}

export const DEFAULT_SHARE_SELECTION: ShareSelection = {
  hero: true,
  story: true,
  facts: true,
  people: true,
  messages: false,
  location: false,
  evidence: false,
  comments: false,
  privateNotes: false,
};

const PRIVATE_SHARE_KEYS: Array<keyof ShareSelection> = ['messages', 'location', 'evidence', 'comments', 'privateNotes'];

export function parseLimit(value: unknown, fallback = 20, max = 50): number {
  const numeric = typeof value === 'number' ? value : typeof value === 'string' && value.trim() ? Number(value) : NaN;
  if (!Number.isFinite(numeric)) return fallback;
  return Math.min(max, Math.max(1, Math.floor(numeric)));
}

/** Linked evidence only. A future import transcript would be a different endpoint. */
export const EVIDENCE_MESSAGE_SCOPE = 'memory_evidence' as const;
export const KEY_EVIDENCE_LIMIT = 6;

export function evidencePageMeta(input: { total: number; limit: number; nextCursor: string | null }) {
  return {
    total: input.total,
    limit: input.limit,
    nextCursor: input.nextCursor,
    scope: EVIDENCE_MESSAGE_SCOPE,
    completeConversation: false as const,
  };
}

/** Preserves source order and stops the page at the limit. */
export function evidenceWindow(orders: number[], limit: number): { page: number[]; nextCursor: string | null } {
  const page = orders.slice(0, limit);
  const more = orders.length > limit;
  return {
    page,
    nextCursor: more && page.length > 0 ? encodeMessageCursor(page[page.length - 1]) : null,
  };
}

export function evidenceReasonText(code: string): string | null {
  switch (code) {
    case 'messages_linked':
      return 'Messages from the import are linked to this memory.';
    case 'media_attached':
      return 'Media from the import is attached to this memory.';
    case 'date_known':
      return 'The memory date points to a specific day.';
    case 'score_only':
      return 'A confidence score is stored for this memory.';
    default:
      return null;
  }
}

export function evidenceHighlight(): { highlighted: true; relevance: 'evidence' } {
  return { highlighted: true, relevance: 'evidence' };
}

export function encodeMessageCursor(order: number): string {
  return Buffer.from(JSON.stringify({ o: order }), 'utf8').toString('base64url');
}

export function decodeMessageCursor(cursor: unknown): number | null {
  if (cursor == null || cursor === '') return null;
  if (typeof cursor !== 'string' || cursor.length > 200) {
    throw new Error('Invalid cursor');
  }
  try {
    const parsed = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')) as { o?: unknown };
    if (!Number.isInteger(parsed.o) || (parsed.o as number) < 0) throw new Error('Invalid cursor');
    return parsed.o as number;
  } catch {
    throw new Error('Invalid cursor');
  }
}

export function parseShareVisibility(value: unknown): ShareVisibility {
  switch (value) {
    case 'private':
    case 'only_me':
      return 'private';
    case 'members':
    case 'collection':
      return 'members';
    case 'link':
      return 'link';
    case 'external':
      return 'external';
    default:
      throw new Error('Choose who can see this share.');
  }
}

export function parseShareSelection(value: unknown): ShareSelection {
  const record = value && typeof value === 'object' ? value as Record<string, unknown> : {};
  const selection = { ...DEFAULT_SHARE_SELECTION };
  (Object.keys(selection) as Array<keyof ShareSelection>).forEach((key) => {
    if (typeof record[key] === 'boolean') selection[key] = record[key] as boolean;
  });
  PRIVATE_SHARE_KEYS.forEach((key) => {
    if (record[key] !== true) selection[key] = false;
  });
  return selection;
}

export type PublicShareState = 'available' | 'expired' | 'revoked' | 'unavailable';
export type MemberShareDecision = 'ok' | 'forbidden' | 'unavailable';

export function classifyPublicShare(input: {
  found: boolean;
  visibility?: string | null;
  expiresAt?: Date | string | null;
  revokedAt?: Date | string | null;
  memoryDeleted?: boolean;
  now?: Date;
}): PublicShareState {
  if (!input.found || input.memoryDeleted) return 'unavailable';
  if (input.revokedAt) return 'revoked';
  if (input.visibility !== 'link' && input.visibility !== 'external') return 'unavailable';
  const expiry = input.expiresAt ? new Date(input.expiresAt).getTime() : null;
  if (expiry != null && expiry < (input.now ?? new Date()).getTime()) return 'expired';
  return 'available';
}

/**
 * A public bearer link is independent of collection membership and privacy.
 * Removing a member or making the collection private does not revoke it.
 * It stops only when it expires, someone with access revokes it, or the memory is gone.
 */
export function bearerLinkSurvivesMembershipChange(input: {
  found: boolean;
  visibility?: string | null;
  expiresAt?: Date | string | null;
  revokedAt?: Date | string | null;
  memoryDeleted?: boolean;
}): PublicShareState {
  return classifyPublicShare(input);
}

/** The creator, memory owner, or collection owner may revoke a link, and only while they still have collection access. */
export function canRevokeMemoryShare(input: {
  requesterId: string;
  createdBy: string;
  memoryOwnerId: string;
  requesterRole: string | null;
  requesterHasCollectionAccess: boolean;
}): boolean {
  if (!input.requesterHasCollectionAccess) return false;
  if (input.requesterId === input.createdBy || input.requesterId === input.memoryOwnerId) return true;
  return input.requesterRole === 'OWNER';
}

/** Authenticated share reads. A token is not accepted here. */
export function memberShareDecision(input: {
  visibility: ShareVisibility;
  createdBy: string;
  requesterId: string;
  memoryAccessible: boolean;
  revoked: boolean;
  expired: boolean;
}): MemberShareDecision {
  if (input.revoked || input.expired) return 'unavailable';
  if (!input.memoryAccessible) return 'forbidden';
  if (input.visibility === 'private' && input.createdBy !== input.requesterId) return 'forbidden';
  switch (input.visibility) {
    case 'private':
    case 'members':
    case 'link':
    case 'external':
      return 'ok';
    default: {
      const unreachable: never = input.visibility;
      return unreachable;
    }
  }
}

/** Public documents keep the selected fields and never carry a private media route. */
export function sealPublicShareDocument(document: ShareDocument, token: string): ShareDocument {
  return {
    title: document.title,
    date: document.date,
    hero: document.hero ? `/api/shares/${token}/hero` : null,
    story: document.story,
    selectedFacts: document.selectedFacts,
    selectedPeople: document.selectedPeople,
    location: document.location,
    evidence: document.evidence,
    messages: document.messages,
    comments: document.comments || [],
    privateNotes: document.privateNotes || [],
    branding: document.branding,
  };
}

export function publicShareHeroAllowed(input: {
  state: PublicShareState;
  heroSelected: boolean;
  mediaBelongsToMemory: boolean;
}): boolean {
  return input.state === 'available' && input.heroSelected && input.mediaBelongsToMemory;
}

export type ExportEntitlement = { available: true } | { available: false; reason: 'premium_export_not_available' };

/** The only entitlement source. Payments replace this later; do not hardcode prices. */
export function exportEntitlement(tier: ExportTier): ExportEntitlement {
  switch (tier) {
    case 'standard':
      return { available: true };
    case 'hd':
    case 'hd_premium':
      return { available: false, reason: 'premium_export_not_available' };
    default: {
      const unreachable: never = tier;
      return unreachable;
    }
  }
}

export function parseExportTier(value: unknown): ExportTier {
  switch (value) {
    case 'standard':
    case 'hd':
    case 'hd_premium':
      return value;
    default:
      throw new Error('Choose an export tier.');
  }
}

export function exportEntitlements() {
  return {
    standard: exportEntitlement('standard'),
    hd: exportEntitlement('hd'),
    hd_premium: exportEntitlement('hd_premium'),
  };
}

/** A new row. A completed job is never reused or moved back to processing. */
export function exportCreateDecision(tier: ExportTier):
  | { create: true; status: 'queued'; progress: 0; format: 'image'; tier: ExportTier }
  | { create: false; available: false; reason: 'premium_export_not_available'; tier: ExportTier } {
  const entitlement = exportEntitlement(tier);
  if (!entitlement.available) {
    return { create: false, available: false, reason: entitlement.reason, tier };
  }
  return { create: true, status: 'queued', progress: 0, format: 'image', tier };
}

export type ExportJobStatus = 'queued' | 'processing' | 'ready' | 'failed';

export interface ExportJobView {
  jobId: string;
  status: ExportJobStatus;
  progress: number;
  tier: ExportTier;
  previewUrl: string | null;
  downloadUrl: string | null;
  error: string | null;
}

function knownExportStatus(value: string): ExportJobStatus | null {
  switch (value) {
    case 'queued':
    case 'processing':
    case 'ready':
    case 'failed':
      return value;
    default:
      return null;
  }
}

function knownExportTier(value: string): ExportTier | null {
  switch (value) {
    case 'standard':
    case 'hd':
    case 'hd_premium':
      return value;
    default:
      return null;
  }
}

/** The file route is the only preview and download URL. Storage keys stay on the server. */
export function presentExportJob(row: {
  id: string;
  status: string;
  progress: number;
  tier: string;
  storageKey: string | null;
  errorCode: string | null;
}): ExportJobView {
  const status = knownExportStatus(row.status) ?? 'failed';
  const tier = knownExportTier(row.tier) ?? 'standard';
  const ready = status === 'ready' && Boolean(row.storageKey);
  const fileUrl = ready ? `/api/exports/${row.id}/file` : null;
  return {
    jobId: row.id,
    status,
    progress: row.progress,
    tier,
    previewUrl: fileUrl,
    downloadUrl: fileUrl,
    error: status === 'failed' ? (row.errorCode || 'EXPORT_FAILED') : null,
  };
}

/** Download is allowed only for the job owner, a ready file, and a memory they can still access. */
export function canDownloadExport(input: {
  jobUserId: string;
  requesterId: string;
  status: string;
  storageKey: string | null;
  memoryAccessible: boolean;
}): boolean {
  return input.memoryAccessible
    && input.jobUserId === input.requesterId
    && input.status === 'ready'
    && Boolean(input.storageKey);
}

export interface ShareDocument {
  title: string;
  date: Date | string | null;
  hero: string | null;
  story: string | null;
  selectedFacts: string[];
  selectedPeople: string[];
  location: { placeName: string | null; latitude: number | null; longitude: number | null } | null;
  evidence: { confidenceLabel: string | null; messageCount: number | null; mediaCount: number | null } | null;
  messages: Array<{ senderName: string; text: string }>;
  comments?: Array<{ authorName: string; text: string }>;
  privateNotes?: Array<{ authorName: string; text: string }>;
  branding: { name: 'MemoryOS' };
}

/** Selected fields only. Messages, location, and evidence stay out unless that flag is true. */
export function buildShareDocument(input: {
  title: string;
  date: Date | string | null;
  description: string | null;
  place: string | null;
  latitude: number | null;
  longitude: number | null;
  people: string[];
  emotion: string | null;
  tags: string[];
  heroUrl: string | null;
  confidenceLabel: string | null;
  messageCount: number | null;
  mediaCount: number | null;
  excerpts: Array<{ senderName: string; text: string }>;
  comments?: Array<{ authorName: string; text: string }>;
  privateNotes?: Array<{ authorName: string; text: string }>;
}, selection: ShareSelection): ShareDocument {
  return {
    title: input.title,
    date: selection.story || selection.facts ? input.date : null,
    hero: selection.hero ? input.heroUrl : null,
    story: selection.story && input.description ? input.description.slice(0, 500) : null,
    selectedFacts: selection.facts ? [input.emotion, ...input.tags.slice(0, 4)].filter((item): item is string => Boolean(item)) : [],
    selectedPeople: selection.people ? input.people : [],
    location: selection.location ? {
      placeName: input.place,
      latitude: input.latitude,
      longitude: input.longitude,
    } : null,
    evidence: selection.evidence ? {
      confidenceLabel: input.confidenceLabel,
      messageCount: input.messageCount,
      mediaCount: input.mediaCount,
    } : null,
    messages: selection.messages ? input.excerpts.slice(0, 5) : [],
    comments: selection.comments ? (input.comments || []).slice(0, 20) : [],
    privateNotes: selection.privateNotes ? (input.privateNotes || []).slice(0, 10) : [],
    branding: { name: 'MemoryOS' },
  };
}

export const AI_UNDERSTANDING_UNAVAILABLE = 'AI understanding isn\'t available for this memory yet.';

export type AiAnalysisStatus = 'absent' | 'queued' | 'failed' | 'ready';

export interface AiAnalysisView {
  available: boolean;
  status: AiAnalysisStatus;
  summary: string | null;
  whyItMatters: string | null;
  importance: string | null;
  milestoneType: string | null;
  themes: string[];
  context: string | null;
  insights: Array<{ id: string; text: string }>;
  confidence: string | null;
  model: string | null;
  modelVersion: string | null;
  generatedAt: string | null;
  message: string | null;
}

const CONFIDENCE_LABELS = new Set(['High confidence', 'Medium confidence', 'Needs review']);

function recordOf(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function textOrNull(value: unknown, max = 500): string | null {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  if (!text || text.length > max) return null;
  return text;
}

function knownAnalysisStatus(value: unknown): AiAnalysisStatus {
  switch (value) {
    case 'queued':
    case 'failed':
    case 'ready':
      return value;
    default:
      return 'absent';
  }
}

function emptyAnalysis(status: Exclude<AiAnalysisStatus, 'ready'>, message: string): AiAnalysisView {
  return {
    available: false,
    status,
    summary: null,
    whyItMatters: null,
    importance: null,
    milestoneType: null,
    themes: [],
    context: null,
    insights: [],
    confidence: null,
    model: null,
    modelVersion: null,
    generatedAt: null,
    message,
  };
}

/** Only a traced, stored document is an AI result. Numbers and prompts are dropped. */
export function presentAiAnalysis(metadata: unknown): AiAnalysisView {
  const doc = recordOf(recordOf(metadata).aiAnalysis);
  const status = knownAnalysisStatus(doc.status);
  switch (status) {
    case 'absent':
      return emptyAnalysis('absent', AI_UNDERSTANDING_UNAVAILABLE);
    case 'queued':
      return emptyAnalysis('queued', 'AI understanding is being prepared.');
    case 'failed':
      return emptyAnalysis('failed', AI_UNDERSTANDING_UNAVAILABLE);
    case 'ready': {
      const model = textOrNull(doc.model, 80);
      const generatedAt = textOrNull(doc.generatedAt, 40);
      if (!model || !generatedAt) return emptyAnalysis('absent', AI_UNDERSTANDING_UNAVAILABLE);
      const themes = Array.isArray(doc.themes)
        ? doc.themes.flatMap((item) => {
          const text = textOrNull(item, 40);
          return text ? [text] : [];
        }).slice(0, 8)
        : [];
      const insights = Array.isArray(doc.insights)
        ? doc.insights.flatMap((item) => {
          const text = textOrNull(recordOf(item).text, 240);
          return text ? [{ id: text.slice(0, 40), text }] : [];
        }).slice(0, 8)
        : [];
      const confidence = typeof doc.confidence === 'string' && CONFIDENCE_LABELS.has(doc.confidence)
        ? doc.confidence
        : null;
      return {
        available: true,
        status: 'ready',
        summary: textOrNull(doc.summary),
        whyItMatters: textOrNull(doc.whyItMatters),
        importance: textOrNull(doc.importance, 80),
        milestoneType: textOrNull(doc.milestoneType, 80),
        themes,
        context: textOrNull(doc.context),
        insights,
        confidence,
        model,
        modelVersion: textOrNull(doc.modelVersion, 40),
        generatedAt,
        message: null,
      };
    }
    default: {
      const unreachable: never = status;
      return unreachable;
    }
  }
}

export function storedAnalysisDocument(input: {
  status: 'queued' | 'failed' | 'ready';
  output?: {
    summary?: string | null;
    whyItMatters?: string | null;
    importance?: unknown;
    milestoneType?: string | null;
    themes?: string[];
    context?: string | null;
    insights?: Array<{ text?: string }>;
    confidence?: unknown;
  };
  model?: string | null;
  modelVersion?: string | null;
  promptVersion?: string | null;
  generatedAt?: string | null;
  errorCode?: string | null;
}): Record<string, unknown> {
  if (input.status !== 'ready') {
    return {
      status: input.status,
      errorCode: input.errorCode || null,
      generatedAt: input.generatedAt || null,
    };
  }
  const view = presentAiAnalysis({
    aiAnalysis: {
      status: 'ready',
      summary: input.output?.summary,
      whyItMatters: input.output?.whyItMatters,
      importance: input.output?.importance,
      milestoneType: input.output?.milestoneType,
      themes: input.output?.themes,
      context: input.output?.context,
      insights: input.output?.insights,
      confidence: input.output?.confidence,
      model: input.model,
      modelVersion: input.modelVersion,
      generatedAt: input.generatedAt,
    },
  });
  if (!view.available) {
    return { status: 'failed', errorCode: 'INVALID_OUTPUT', generatedAt: input.generatedAt || null };
  }
  return {
    status: 'ready',
    summary: view.summary,
    whyItMatters: view.whyItMatters,
    importance: view.importance,
    milestoneType: view.milestoneType,
    themes: view.themes,
    context: view.context,
    insights: view.insights.map((item) => ({ text: item.text })),
    confidence: view.confidence,
    model: view.model,
    modelVersion: view.modelVersion,
    promptVersion: textOrNull(input.promptVersion, 40),
    generatedAt: view.generatedAt,
    errorCode: null,
  };
}
