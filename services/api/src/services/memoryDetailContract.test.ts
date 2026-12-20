import { describe, expect, it } from 'vitest';
import { presentMemory, locationDetail } from './memoryExperience';
import {
  buildShareDocument,
  canDownloadExport,
  bearerLinkSurvivesMembershipChange,
  canRevokeMemoryShare,
  classifyPublicShare,
  decodeMessageCursor,
  encodeMessageCursor,
  evidenceHighlight,
  evidencePageMeta,
  evidenceReasonText,
  evidenceWindow,
  exportCreateDecision,
  exportEntitlement,
  memberShareDecision,
  parseLimit,
  parseShareSelection,
  parseShareVisibility,
  presentAiAnalysis,
  presentExportJob,
  publicShareHeroAllowed,
  sealPublicShareDocument,
  storedAnalysisDocument,
  AI_UNDERSTANDING_UNAVAILABLE,
  DEFAULT_SHARE_SELECTION,
  KEY_EVIDENCE_LIMIT,
} from './memoryDetailContract';

describe('memory detail contract', () => {
  it('does not invent significance or coordinates', () => {
    const presented = presentMemory({
      source: 'AI',
      placeName: 'Lahore',
      location: { name: 'Lahore' },
      metadata: {},
      confidence: 80,
    });
    expect(presented.whyItMatters).toBeNull();
    expect(presented.importance).toBeNull();
    expect(presented.milestoneType).toBeNull();
    expect(presented.aiSummary).toBeNull();
    expect(presented.locationDetail).toMatchObject({
      placeName: 'Lahore',
      latitude: null,
      longitude: null,
    });
  });

  it('returns stored coordinates and ignores loose significance text', () => {
    const presented = presentMemory({
      source: 'AI',
      placeName: 'Lahore, Pakistan',
      location: { name: 'Lahore, Pakistan', latitude: 31.5, longitude: 74.3 },
      metadata: { whyItMatters: 'A personal turn.', importance: 90, milestoneType: 'anniversary' },
    });
    expect(presented.whyItMatters).toBeNull();
    expect(presented.importance).toBeNull();
    expect(presented.milestoneType).toBeNull();
    expect(presented.aiSummary).toBeNull();
    expect(presented.locationDetail).toMatchObject({
      city: 'Lahore',
      country: 'Pakistan',
      latitude: 31.5,
      longitude: 74.3,
    });
  });

  it('surfaces significance only from a ready analysis document', () => {
    const presented = presentMemory({
      source: 'AI',
      metadata: {
        aiAnalysis: {
          status: 'ready',
          whyItMatters: 'A traced reading.',
          importance: 'A reunion',
          milestoneType: 'reunion',
          summary: 'They met again.',
          model: 'gemini-3.5-flash',
          generatedAt: '2026-10-05T00:00:00.000Z',
        },
      },
    });
    expect(presented.whyItMatters).toBe('A traced reading.');
    expect(presented.importance).toBe('A reunion');
    expect(presented.milestoneType).toBe('reunion');
    expect(presented.aiSummary).toBe('They met again.');
  });

  it('does not treat a place name as a coordinate', () => {
    expect(locationDetail('Paris', { name: 'Paris', latitude: '48.8' }, [], []).latitude).toBeNull();
  });

  it('shows AI understanding only from a traced stored document', () => {
    expect(presentAiAnalysis({}).status).toBe('absent');
    expect(presentAiAnalysis({}).message).toBe(AI_UNDERSTANDING_UNAVAILABLE);
    expect(presentAiAnalysis({ aiAnalysis: { status: 'failed', errorCode: 'ANALYSIS_FAILED' } })).toMatchObject({
      available: false,
      status: 'failed',
      whyItMatters: null,
      insights: [],
      confidence: null,
    });
    const ready = storedAnalysisDocument({
      status: 'ready',
      output: {
        summary: 'A short account.',
        whyItMatters: null,
        importance: 90,
        milestoneType: 'reunion',
        themes: ['family'],
        insights: [{ text: 'They kept the ticket.' }],
        confidence: 'High confidence',
      },
      model: 'gemini-3.5-flash',
      modelVersion: 'v1',
      promptVersion: 'analysis-v1',
      generatedAt: '2026-10-05T00:00:00.000Z',
    });
    const view = presentAiAnalysis({ aiAnalysis: ready });
    expect(view.available).toBe(true);
    expect(view.whyItMatters).toBeNull();
    expect(view.importance).toBeNull();
    expect(view.insights).toEqual([{ id: 'They kept the ticket.', text: 'They kept the ticket.' }]);
    expect(view.confidence).toBe('High confidence');
    expect(view.model).toBe('gemini-3.5-flash');
    expect(view.modelVersion).toBe('v1');
    expect(view).not.toHaveProperty('promptVersion');
    const replaced = presentAiAnalysis({
      aiAnalysis: storedAnalysisDocument({
        status: 'ready',
        output: { whyItMatters: 'A later reading.', insights: [] },
        model: 'gemini-3.5-flash',
        modelVersion: 'v1',
        generatedAt: '2026-10-06T00:00:00.000Z',
      }),
    });
    expect(replaced.whyItMatters).toBe('A later reading.');
    expect(replaced.insights).toEqual([]);
    expect(replaced.generatedAt).toBe('2026-10-06T00:00:00.000Z');
    expect(presentAiAnalysis({ aiAnalysis: { status: 'queued' } }).status).toBe('queued');
  });

  it('pages linked evidence in source order without claiming the import', () => {
    const window = evidenceWindow([2, 5, 9, 14], 2);
    expect(window.page).toEqual([2, 5]);
    expect(decodeMessageCursor(window.nextCursor)).toBe(5);
    const meta = evidencePageMeta({ total: 4, limit: KEY_EVIDENCE_LIMIT, nextCursor: window.nextCursor });
    expect(meta.scope).toBe('memory_evidence');
    expect(meta.completeConversation).toBe(false);
    expect(meta.limit).toBe(6);
    expect(evidenceHighlight()).toEqual({ highlighted: true, relevance: 'evidence' });
    expect(evidenceReasonText('messages_linked')).toMatch(/linked/);
    expect(evidenceReasonText('unknown')).toBeNull();
  });

  it('pages with an opaque cursor and a hard limit', () => {
    expect(parseLimit('500')).toBe(50);
    expect(parseLimit('0')).toBe(1);
    expect(parseLimit(undefined)).toBe(20);
    const cursor = encodeMessageCursor(12);
    expect(decodeMessageCursor(cursor)).toBe(12);
    expect(() => decodeMessageCursor('nope')).toThrow(/cursor/);
  });

  it('keeps private share fields off unless explicitly enabled', () => {
    expect(parseShareSelection({ hero: false, messages: 'yes', location: true })).toEqual({
      hero: false,
      story: true,
      facts: true,
      people: true,
      messages: false,
      location: true,
      evidence: false,
      comments: false,
      privateNotes: false,
    });
    expect(parseShareVisibility('only_me')).toBe('private');
    expect(parseShareVisibility('collection')).toBe('members');
  });

  it('keeps paid export tiers locked', () => {
    expect(exportEntitlement('standard')).toEqual({ available: true });
    expect(exportEntitlement('hd')).toEqual({ available: false, reason: 'premium_export_not_available' });
    expect(exportEntitlement('hd_premium').available).toBe(false);
  });

  it('creates a new queued standard job and refuses locked tiers', () => {
    expect(exportCreateDecision('standard')).toEqual({
      create: true,
      status: 'queued',
      progress: 0,
      format: 'image',
      tier: 'standard',
    });
    expect(exportCreateDecision('hd')).toMatchObject({ create: false, reason: 'premium_export_not_available' });
    expect(exportCreateDecision('hd_premium').create).toBe(false);
    const first = exportCreateDecision('standard');
    const second = exportCreateDecision('standard');
    expect(first.create).toBe(true);
    expect(second.create).toBe(true);
    if (first.create && second.create) {
      expect(first.status).toBe('queued');
      expect(second.status).toBe('queued');
    }
    expect(first).not.toHaveProperty('jobId');
    expect(first).toEqual(second);
  });

  it('presents each export status without a public storage url', () => {
    expect(presentExportJob({
      id: 'job-1', status: 'queued', progress: 0, tier: 'standard', storageKey: null, errorCode: null,
    })).toMatchObject({ status: 'queued', progress: 0, previewUrl: null, downloadUrl: null });
    expect(presentExportJob({
      id: 'job-1', status: 'processing', progress: 25, tier: 'standard', storageKey: null, errorCode: null,
    }).status).toBe('processing');
    const ready = presentExportJob({
      id: 'job-1', status: 'ready', progress: 100, tier: 'standard', storageKey: 'exports/user/job-1.png', errorCode: null,
    });
    expect(ready.previewUrl).toBe('/api/exports/job-1/file');
    expect(ready.downloadUrl).toBe(ready.previewUrl);
    expect(ready.previewUrl).not.toContain('exports/user');
    expect(presentExportJob({
      id: 'job-1', status: 'failed', progress: 25, tier: 'standard', storageKey: null, errorCode: 'EXPORT_FAILED',
    })).toMatchObject({ status: 'failed', error: 'EXPORT_FAILED', downloadUrl: null });
  });

  it('allows a download only for the owner of a ready memory export', () => {
    const ready = {
      jobUserId: 'owner',
      requesterId: 'owner',
      status: 'ready',
      storageKey: 'exports/owner/job.png',
      memoryAccessible: true,
    };
    expect(canDownloadExport(ready)).toBe(true);
    expect(canDownloadExport({ ...ready, requesterId: 'other' })).toBe(false);
    expect(canDownloadExport({ ...ready, status: 'processing' })).toBe(false);
    expect(canDownloadExport({ ...ready, status: 'queued', storageKey: null })).toBe(false);
    expect(canDownloadExport({ ...ready, memoryAccessible: false })).toBe(false);
    expect(canDownloadExport({ ...ready, storageKey: null })).toBe(false);
  });

  it('keeps a completed export unchanged when a new job is created', () => {
    const completed = presentExportJob({
      id: 'job-1', status: 'ready', progress: 100, tier: 'standard', storageKey: 'exports/a/job-1.png', errorCode: null,
    });
    const regenerated = presentExportJob({
      id: 'job-2', status: 'queued', progress: 0, tier: 'standard', storageKey: null, errorCode: null,
    });
    expect(regenerated.jobId).not.toBe(completed.jobId);
    expect(completed.status).toBe('ready');
    expect(regenerated.status).toBe('queued');
  });

  it('keeps a private token from opening a share', () => {
    expect(classifyPublicShare({ found: true, visibility: 'private' })).toBe('unavailable');
    expect(classifyPublicShare({ found: true, visibility: 'members' })).toBe('unavailable');
    expect(classifyPublicShare({ found: false })).toBe('unavailable');
  });

  it('accepts a live link token and rejects expiry and revocation', () => {
    const now = new Date('2026-10-05T00:00:00.000Z');
    expect(classifyPublicShare({
      found: true,
      visibility: 'link',
      expiresAt: '2026-11-05T00:00:00.000Z',
      now,
    })).toBe('available');
    expect(classifyPublicShare({
      found: true,
      visibility: 'external',
      expiresAt: '2026-10-04T00:00:00.000Z',
      now,
    })).toBe('expired');
    expect(classifyPublicShare({
      found: true,
      visibility: 'link',
      revokedAt: now,
      expiresAt: '2026-11-05T00:00:00.000Z',
      now,
    })).toBe('revoked');
  });

  it('keeps a bearer link after removal or a privacy change until it is revoked', () => {
    const live = {
      found: true,
      visibility: 'link' as const,
      expiresAt: '2026-11-05T00:00:00.000Z',
      revokedAt: null,
      memoryDeleted: false,
    };
    expect(bearerLinkSurvivesMembershipChange(live)).toBe('available');
    expect(canRevokeMemoryShare({
      requesterId: 'owner',
      createdBy: 'removed',
      memoryOwnerId: 'author',
      requesterRole: 'OWNER',
      requesterHasCollectionAccess: true,
    })).toBe(true);
    expect(canRevokeMemoryShare({
      requesterId: 'removed',
      createdBy: 'removed',
      memoryOwnerId: 'author',
      requesterRole: 'CONTRIBUTOR',
      requesterHasCollectionAccess: false,
    })).toBe(false);
    expect(canRevokeMemoryShare({
      requesterId: 'editor',
      createdBy: 'removed',
      memoryOwnerId: 'author',
      requesterRole: 'EDITOR',
      requesterHasCollectionAccess: true,
    })).toBe(false);
  });

  it('allows the owner and members, and refuses everyone else', () => {
    const base = { revoked: false, expired: false, memoryAccessible: true };
    expect(memberShareDecision({ ...base, visibility: 'private', createdBy: 'owner', requesterId: 'owner' })).toBe('ok');
    expect(memberShareDecision({ ...base, visibility: 'members', createdBy: 'owner', requesterId: 'member' })).toBe('ok');
    expect(memberShareDecision({ ...base, visibility: 'members', createdBy: 'owner', requesterId: 'stranger', memoryAccessible: false })).toBe('forbidden');
    expect(memberShareDecision({ ...base, visibility: 'private', createdBy: 'owner', requesterId: 'member' })).toBe('forbidden');
    expect(memberShareDecision({ ...base, visibility: 'link', createdBy: 'owner', requesterId: 'member', revoked: true })).toBe('unavailable');
  });

  it('serves a public hero only for a live share of this memory', () => {
    const sealed = sealPublicShareDocument({
      title: 'First trip',
      date: '2024-01-01',
      hero: '/api/media/chat/secret',
      story: 'We stayed late.',
      selectedFacts: [],
      selectedPeople: [],
      location: null,
      evidence: null,
      messages: [],
      branding: { name: 'MemoryOS' },
    }, 'opaque-token');
    expect(sealed.hero).toBe('/api/shares/opaque-token/hero');
    expect(sealed.hero).not.toContain('/api/media/chat');
    expect(sealPublicShareDocument({ ...sealed, sourceImportId: 'secret' } as typeof sealed, 'opaque-token')).not.toHaveProperty('sourceImportId');
    expect(publicShareHeroAllowed({ state: 'available', heroSelected: true, mediaBelongsToMemory: true })).toBe(true);
    expect(publicShareHeroAllowed({ state: 'available', heroSelected: false, mediaBelongsToMemory: true })).toBe(false);
    expect(publicShareHeroAllowed({ state: 'expired', heroSelected: true, mediaBelongsToMemory: true })).toBe(false);
    expect(publicShareHeroAllowed({ state: 'available', heroSelected: true, mediaBelongsToMemory: false })).toBe(false);
  });

  it('leaves private evidence out of a share preview', () => {
    const document = buildShareDocument({
      title: 'First trip',
      date: '2024-01-01',
      description: 'We stayed late.',
      place: 'Lahore',
      latitude: 31.5,
      longitude: 74.3,
      people: ['Ava'],
      emotion: 'Joy',
      tags: ['travel'],
      heroUrl: '/api/media/chat/cover',
      confidenceLabel: 'High confidence',
      messageCount: 40,
      mediaCount: 2,
      excerpts: [{ senderName: 'Ava', text: 'private line' }],
    }, DEFAULT_SHARE_SELECTION);
    expect(document.story).toBe('We stayed late.');
    expect(document.messages).toEqual([]);
    expect(document.evidence).toBeNull();
    expect(document.location).toBeNull();
    expect(document).not.toHaveProperty('sourceImportId');
  });

  it('includes a field only when that field is selected', () => {
    const input = {
      title: 'First trip',
      date: '2024-01-01',
      description: 'We stayed late.',
      place: 'Lahore',
      latitude: 31.5,
      longitude: 74.3,
      people: ['Ava'],
      emotion: 'Joy',
      tags: ['travel'],
      heroUrl: '/api/media/chat/cover',
      confidenceLabel: 'High confidence',
      messageCount: 40,
      mediaCount: 2,
      excerpts: [{ senderName: 'Ava', text: 'private line' }],
    };
    const selected = buildShareDocument(input, {
      ...DEFAULT_SHARE_SELECTION,
      messages: true,
      location: true,
      evidence: true,
    });
    expect(selected.messages).toEqual([{ senderName: 'Ava', text: 'private line' }]);
    expect(selected.location?.placeName).toBe('Lahore');
    expect(selected.evidence?.messageCount).toBe(40);
    expect(selected.hero).toBe('/api/media/chat/cover');
    const hidden = buildShareDocument(input, { ...DEFAULT_SHARE_SELECTION, hero: false, story: false, people: false, facts: false });
    expect(hidden.hero).toBeNull();
    expect(hidden.story).toBeNull();
    expect(hidden.selectedPeople).toEqual([]);
    expect(hidden.selectedFacts).toEqual([]);
    expect(hidden.messages).toEqual([]);
  });
});
