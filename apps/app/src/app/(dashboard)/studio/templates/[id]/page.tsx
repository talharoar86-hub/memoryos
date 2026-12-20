'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { useStudioTemplate, useStudioThemes, useMemories, useStories, useWrapped, useGenerateStudio, useStudioCreation, useStudioJob } from '@/hooks/useData';
import { LoadingState } from '@/components/LoadingState';
import { ErrorState } from '@/components/ErrorState';
import { StudioEmptyIllustration } from '@/components/empty-states/StudioEmptyIllustration';
import { StudioSourcePicker } from '@/components/StudioSourcePicker';
import { StudioItemPicker } from '@/components/StudioItemPicker';
import { EmptyState } from '@/components/EmptyState';
import { StudioTemplate, StudioSourceType, StudioCreation } from '@memoryos/api-client';
import { renderTemplatePreview } from '@/lib/studio-render';
import { asMemoryQuotes } from '@/lib/memoryQuotes';

const canvas = (template: StudioTemplate) =>
  (template.templateDefinition as Record<string, any>)?.canvas ||
  (template as Record<string, any>).canvas;

function svgToDataUri(svg: string): string {
  if (typeof window !== 'undefined' && typeof Buffer !== 'undefined') {
    return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
  }
  return `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svg)))}`;
}

export default function TemplateDetailPage({ params }: { params: { id: string } }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { data: template, loading: templateLoading, error: templateError, refetch: refetchTemplate } = useStudioTemplate(params.id);
  const { data: themes } = useStudioThemes();
  const { data: memories } = useMemories();
  const { data: stories } = useStories();
  const { data: wrapped } = useWrapped();
  const { generate, loading: generating } = useGenerateStudio();

  const preselectedSourceType = searchParams.get('sourceType') as StudioSourceType | null;
  const preselectedSourceId = searchParams.get('sourceId');

  const [selectedSource, setSelectedSource] = useState<StudioSourceType | null>(preselectedSourceType);
  const [selectedSourceId, setSelectedSourceId] = useState<string | null>(preselectedSourceId);
  const [selectedThemeId, setSelectedThemeId] = useState<string | null>(null);
  const [creationId, setCreationId] = useState<string | null>(null);
  const [jobId, setJobId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [previewSvg, setPreviewSvg] = useState<string | null>(null);

  const { data: creation } = useStudioCreation(creationId || '');
  const { data: job } = useStudioJob(jobId || '');

  const c = template ? canvas(template) : null;
  const background = c?.background || 'linear-gradient(135deg, #3B1F38 0%, #5A2D52 100%)';

  const activeThemes = themes?.filter((t) => t.isActive) || [];

  useEffect(() => {
    if (template && activeThemes.length > 0 && !selectedThemeId) {
      setSelectedThemeId(template.themeId || activeThemes[0].id);
    }
  }, [template, activeThemes, selectedThemeId]);

  useEffect(() => {
    if (template && template.sourceTypes.length > 0 && !selectedSource) {
      setSelectedSource(preselectedSourceType || template.sourceTypes[0]);
    }
  }, [template, selectedSource, preselectedSourceType]);

  useEffect(() => {
    if (selectedSourceId) return;
    if (selectedSource === 'MEMORY' && memories?.length) {
      setSelectedSourceId(memories[0].id);
    } else if (selectedSource === 'STORY' && stories?.length) {
      setSelectedSourceId(stories[0].id);
    } else if (selectedSource === 'WRAPPED' && (wrapped as any)?.data?.id) {
      setSelectedSourceId((wrapped as any).data.id);
    }
  }, [selectedSource, memories, stories, wrapped, selectedSourceId]);

  const sourceId = (() => {
    if (!selectedSource) return '';
    if (preselectedSourceId && preselectedSourceType === selectedSource) {
      return preselectedSourceId;
    }
    if (selectedSource === 'MANUAL') return 'manual';
    if (selectedSourceId) return selectedSourceId;
    switch (selectedSource) {
      case 'MEMORY':
        return memories?.[0]?.id || '';
      case 'STORY':
        return stories?.[0]?.id || '';
      case 'WRAPPED':
        return (wrapped as any)?.data?.id || '';
      default:
        return '';
    }
  })();

  const selectedMemory = useMemo(
    () => memories?.find((m) => m.id === sourceId),
    [memories, sourceId]
  );
  const selectedStory = useMemo(
    () => stories?.find((s) => s.id === sourceId),
    [stories, sourceId]
  );
  const wrappedData = (wrapped as any)?.data;

  const previewData = (() => {
    if (!selectedSource || !template) return null;

    if (selectedSource === 'MEMORY' && selectedMemory) {
      const m = selectedMemory;
      return {
        title: m.title,
        date: m.date ? new Date(m.date).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) : '',
        quote: asMemoryQuotes(m.quotes)[0]?.text || '',
        heroImage: m.media?.[0]?.url || '',
        subtitle: m.description || '',
        location: m.location?.name || '',
      };
    }

    if (selectedSource === 'STORY' && selectedStory) {
      const s = selectedStory;
      return {
        title: s.title,
        date: s.createdAt ? new Date(s.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) : '',
        quote: s.coverImageUrl || '',
        heroImage: s.coverImageUrl || '',
        subtitle: `${s.chapterCount || s.chapters?.length || 0} chapters`,
        location: '',
      };
    }

    if (selectedSource === 'WRAPPED' && wrappedData) {
      const w = wrappedData;
      return {
        title: 'Our Year in Review',
        date: new Date().getFullYear().toString(),
        quote: '',
        heroImage: '',
        subtitle: `${w.messageCount || 0} messages · ${w.activeDays || 0} active days`,
        location: '',
        messageCount: w.messageCount || 0,
        daysTogether: w.activeDays || 0,
        favoriteEmoji: w.topEmojis?.[0] || '',
        highlights: w.highlights?.slice(0, 2).join('\n') || '',
      };
    }

    if (selectedSource === 'MANUAL') {
      return {
        title: '',
        date: '',
        quote: '',
        heroImage: '',
        subtitle: '',
        location: '',
      };
    }

    return null;
  })();

  const selectedTheme = useMemo(() => {
    if (!themes || !selectedThemeId) return null;
    return themes.find(t => t.id === selectedThemeId) || null;
  }, [themes, selectedThemeId]);

  const previewRender = renderTemplatePreview(template, selectedTheme, previewData);

  const rendererAvailable = previewRender.supported;

  useEffect(() => {
    setPreviewSvg(previewRender.svg);
  }, [previewRender]);

  const handleGenerate = async () => {
    if (!selectedSource || !template) return;
    setError(null);

    try {
      const result = await generate({
        templateId: params.id,
        themeId: selectedThemeId,
        sourceType: selectedSource,
        sourceId: sourceId || 'manual',
      });

      if (result) {
        setCreationId(result.creation.id);
        setJobId(result.job.id);
      } else {
        setError('Failed to start generation. Please try again.');
      }
    } catch {
      setError('Something went wrong. Please try again.');
    }
  };

  if (templateLoading && !template) {
    return <LoadingState variant="full" />;
  }

  if (templateError && !template) {
    return <ErrorState message={templateError.message} onRetry={refetchTemplate} />;
  }

  if (!template) {
    return (
      <EmptyState
        icon={<StudioEmptyIllustration />}
        title="Template not found"
        description="This template may have been removed or is no longer available."
      />
    );
  }

  const isGenerating = generating || creation?.status === 'QUEUED' || creation?.status === 'PROCESSING';

  const canGenerate = !!selectedSource && !!selectedThemeId && !!sourceId && !!rendererAvailable && !isGenerating;

  return (
    <div className="studio-template-detail-page">
      <div className="page-header">
        <div className="page-header-text">
          <h1 className="page-title">{template.name}</h1>
          <p className="page-subtitle">{template.description || 'Template details and preview'}</p>
        </div>
        <button className="btn btn-secondary" onClick={() => router.back()}>
          Back
        </button>
      </div>

      <div className="studio-tabs">
        <button
          type="button"
          className={`studio-tab ${pathname === '/studio' || pathname.startsWith('/studio/templates') || pathname.startsWith('/studio/create') ? 'studio-tab-active' : ''}`}
          onClick={() => router.push('/studio')}
        >
          Explore
        </button>
        <button
          type="button"
          className={`studio-tab ${pathname === '/studio/creations' || pathname.startsWith('/studio/creations/') ? 'studio-tab-active' : ''}`}
          onClick={() => router.push('/studio/creations')}
        >
          My Creations
        </button>
      </div>

      <div className="studio-template-preview-large">
        {previewSvg ? (
          <img
            src={svgToDataUri(previewSvg)}
            alt={template.name}
            style={{ width: '100%', height: '100%', objectFit: 'contain' }}
          />
        ) : (
          <div className="studio-template-preview-large" style={{ background }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 'var(--space-3)', padding: 'var(--space-6)', textAlign: 'center', position: 'relative', zIndex: 1 }}>
              <span style={{ fontSize: 'var(--text-xs)', fontWeight: 600, letterSpacing: 'var(--tracking-wider)', textTransform: 'uppercase', color: 'rgba(255,255,255,0.7)' }}>
                {template.category}
              </span>
              <span style={{ fontFamily: 'var(--font-heading)', fontSize: 'var(--text-3xl)', fontWeight: 700, color: '#fff' }}>
                {template.name}
              </span>
              {previewData?.title && (
                <span style={{ fontSize: 'var(--text-base)', color: 'rgba(255,255,255,0.8)' }}>
                  {previewData.title}
                </span>
              )}
            </div>
          </div>
        )}
        <span className={`studio-template-badge ${template.isPremium ? 'studio-template-badge-premium' : 'studio-template-badge-free'}`}>
          {template.isPremium ? 'Premium' : 'Free'}
        </span>
        {template.isNew && <span className="studio-template-badge studio-template-badge-new">New</span>}
        {template.isPopular && <span className="studio-template-badge studio-template-badge-popular">Popular</span>}
      </div>

      <div className="studio-template-meta-grid">
        <div className="studio-template-meta-item">
          <span className="studio-template-meta-label">Category</span>
          <span className="studio-template-meta-value">{template.category}</span>
        </div>
        <div className="studio-template-meta-item">
          <span className="studio-template-meta-label">Type</span>
          <span className="studio-template-meta-value">{template.type}</span>
        </div>
        <div className="studio-template-meta-item">
          <span className="studio-template-meta-label">Source Types</span>
          <span className="studio-template-meta-value">{template.sourceTypes.join(', ')}</span>
        </div>
        <div className="studio-template-meta-item">
          <span className="studio-template-meta-label">Required Fields</span>
          <span className="studio-template-meta-value">{template.requiredFields.join(', ') || 'None'}</span>
        </div>
        <div className="studio-template-meta-item">
          <span className="studio-template-meta-label">Price</span>
          <span className="studio-template-meta-value">
            {template.isPremium && template.price ? (
              <span className="studio-template-price">
                {template.discountPercent > 0 && (
                  <>
                    <span className="studio-template-price-original">${(template.price / 100).toFixed(2)}</span>
                    <span className="studio-template-price-discount">{template.discountPercent}% OFF</span>
                  </>
                )}
                <span className="studio-template-price-final">${((template.finalPrice || template.price) / 100).toFixed(2)}</span>
              </span>
            ) : (
              'Free'
            )}
          </span>
        </div>
        <div className="studio-template-meta-item">
          <span className="studio-template-meta-label">Theme</span>
          <span className="studio-template-meta-value">{template.themeId || 'Any'}</span>
        </div>
      </div>

      {isGenerating && (
        <div className="studio-generating-overlay">
          <div className="studio-generating-card">
            <div className="studio-generating-spinner" />
            <h3 className="studio-generating-title">Creating your masterpiece</h3>
            <p className="studio-generating-text">
              We are turning your moments into something beautiful. This usually takes a few moments.
            </p>
            <div className="studio-progress-bar">
              <div className="studio-progress-fill" style={{ width: creation?.status === 'PROCESSING' ? '66%' : '33%' }} />
            </div>
          </div>
        </div>
      )}

      {creation?.status === 'COMPLETED' && (
        <div className="studio-generating-overlay">
          <div className="studio-generating-card">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#2D8A5E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
              <polyline points="22 4 12 14.01 9 11.01" />
            </svg>
            <h3 className="studio-generating-title">All done!</h3>
            <p className="studio-generating-text">
              Your creation is ready. You can view it in My Creations.
            </p>
            <button className="btn btn-primary" onClick={() => router.push(`/studio/creations/${creation.id}`)}>
              View Creation
            </button>
            <button className="btn btn-secondary" onClick={() => router.push('/studio/creations')}>
              My Creations
            </button>
          </div>
        </div>
      )}

      {creation?.status === 'FAILED' && (
        <div className="studio-generating-overlay">
          <div className="studio-generating-card">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#C0392B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <line x1="15" y1="9" x2="9" y2="15" />
              <line x1="9" y1="9" x2="15" y2="15" />
            </svg>
            <h3 className="studio-generating-title">Generation failed</h3>
            <p className="studio-generating-text">
              {creation.errorMessage || 'Something went wrong while creating your artwork. Please try again.'}
            </p>
            <button className="btn btn-primary" onClick={() => { setCreationId(null); setError(null); }}>
              Try Again
            </button>
          </div>
        </div>
      )}

      {error && !isGenerating && creation?.status !== 'FAILED' && (
        <ErrorState message={error} onRetry={() => setError(null)} />
      )}

      <div className="studio-create-layout">
        <div className="studio-create-preview">
          <div className="studio-create-preview-canvas">
            {previewSvg ? (
              <img
                src={svgToDataUri(previewSvg)}
                alt={template.name}
                style={{ width: '100%', height: '100%', objectFit: 'contain' }}
              />
            ) : (
              <div className="studio-create-preview-canvas" style={{ background }}>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 'var(--space-3)', padding: 'var(--space-6)', textAlign: 'center', position: 'relative', zIndex: 1 }}>
                  <span style={{ fontSize: 'var(--text-xs)', fontWeight: 600, letterSpacing: 'var(--tracking-wider)', textTransform: 'uppercase', color: 'rgba(255,255,255,0.7)' }}>
                    {template.category}
                  </span>
                  <span style={{ fontFamily: 'var(--font-heading)', fontSize: 'var(--text-xl)', fontWeight: 700, color: '#fff' }}>
                    {template.name}
                  </span>
                  {previewData?.title && (
                    <span style={{ fontSize: 'var(--text-sm)', color: 'rgba(255,255,255,0.8)' }}>
                      {previewData.title}
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
          <div className="studio-create-preview-label">Template Preview</div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
          <StudioSourcePicker
            supportedTypes={template.sourceTypes}
            selected={selectedSource}
            onSelect={(type) => {
              setSelectedSource(type as StudioSourceType);
              setSelectedSourceId(null);
            }}
          />

          {selectedSource === 'MEMORY' && (
            <StudioItemPicker
              items={
                memories?.map((m) => ({
                  id: m.id,
                  title: m.title,
                  subtitle: m.date ? new Date(m.date).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }) : undefined,
                  imageUrl: m.media?.[0]?.url,
                })) || []
              }
              selectedId={selectedSourceId}
              onSelect={setSelectedSourceId}
              emptyLabel="Add a memory first to use it as a source."
            />
          )}

          {selectedSource === 'STORY' && (
            <StudioItemPicker
              items={
                stories?.map((s) => ({
                  id: s.id,
                  title: s.title,
                  subtitle: 'Story',
                  imageUrl: s.coverImageUrl || undefined,
                })) || []
              }
              selectedId={selectedSourceId}
              onSelect={setSelectedSourceId}
              emptyLabel="Add a story first to use it as a source."
            />
          )}

          {selectedSource === 'WRAPPED' && wrappedData && (
            <StudioItemPicker
              items={[{ id: wrappedData.id, title: 'Our Year in Review', subtitle: `${wrappedData.messageCount || 0} messages` }]}
              selectedId={selectedSourceId}
              onSelect={setSelectedSourceId}
            />
          )}

          {activeThemes.length > 0 && (
            <div className="studio-theme-picker">
              <h3 className="studio-theme-picker-title">Choose a theme</h3>
              <div className="studio-theme-options">
                {activeThemes.map((theme) => (
                  <div
                    key={theme.id}
                    className={`studio-theme-option ${selectedThemeId === theme.id ? 'studio-theme-option-selected' : ''}`}
                    onClick={() => setSelectedThemeId(theme.id)}
                  >
                    <div className="studio-theme-radio">
                      {selectedThemeId === theme.id && <div className="studio-theme-radio-dot" />}
                    </div>
                    <div className="studio-theme-info">
                      <div className="studio-theme-name">{theme.name}</div>
                      {theme.description && (
                        <div className="studio-theme-desc">{theme.description}</div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {previewData && (
            <div className="studio-data-preview">
              <div className="studio-data-preview-title">Data Preview</div>
              <div className="studio-data-preview-grid">
                {Object.entries(previewData).map(([key, value]) => (
                  <div key={key} className="studio-data-preview-item">
                    <span className="studio-data-preview-key">{key}</span>
                    <span className="studio-data-preview-value">
                      {typeof value === 'string' && value ? value : (value ? String(value) : '—')}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {!selectedSource || !sourceId ? (
            <p className="studio-create-error">
              {!selectedSource
                ? 'Select a source type to continue.'
                : 'No source available. Add a memory, story, or wrapped to generate.'}
            </p>
          ) : null}

          {!rendererAvailable && (
            <p className="studio-create-error">
              Renderer not available yet — this template is coming soon.
            </p>
          )}

          {!canGenerate && selectedSource && rendererAvailable && (
            <p className="studio-create-error">
              {!sourceId
                ? 'No source available. Select a valid memory, story, or wrapped to generate.'
                : 'Select a theme to enable generation.'}
            </p>
          )}

          <button
            className="btn btn-primary btn-lg"
            onClick={handleGenerate}
            disabled={!canGenerate}
            style={{ width: '100%' }}
          >
            {isGenerating ? 'Generating...' : 'Generate'}
          </button>
        </div>
      </div>
    </div>
  );
}