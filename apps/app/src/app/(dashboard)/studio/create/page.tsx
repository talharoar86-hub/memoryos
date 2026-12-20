'use client';

import { useState, useEffect } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { useStudioTemplates, useStudioThemes, useMemories, useStories, useWrapped } from '@/hooks/useData';
import { LoadingState } from '@/components/LoadingState';
import { ErrorState } from '@/components/ErrorState';
import { StudioEmptyIllustration } from '@/components/empty-states/StudioEmptyIllustration';
import { EmptyState } from '@/components/EmptyState';
import { StudioTemplate, StudioSourceType } from '@memoryos/api-client';

const CATEGORIES = [
  { id: 'POSTER', label: 'Poster', desc: 'Print-ready artwork' },
  { id: 'CARD', label: 'Card', desc: 'Greeting & memory cards' },
  { id: 'WALLPAPER', label: 'Wallpaper', desc: 'Mobile backgrounds' },
  { id: 'SOCIAL', label: 'Social', desc: 'Stories & status' },
  { id: 'WRAPPED', label: 'Wrapped', desc: 'Year in review' },
  { id: 'PRINT', label: 'Print', desc: 'Large format' },
] as const;

type CategoryId = typeof CATEGORIES[number]['id'];

export default function StudioCreateLandingPage() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const sourceType = searchParams.get('sourceType') as StudioSourceType | null;
  const sourceId = searchParams.get('sourceId');
  const categoryParam = searchParams.get('category');
  const initialCategory = CATEGORIES.some((item) => item.id === categoryParam)
    ? categoryParam as CategoryId
    : null;

  const { data: templates, loading: templatesLoading, error: templatesError, refetch: refetchTemplates } = useStudioTemplates();
  const { data: themes } = useStudioThemes();
  const { data: memories } = useMemories();
  const { data: stories } = useStories();
  const { data: wrapped } = useWrapped();

  const [selectedCategory, setSelectedCategory] = useState<CategoryId | null>(null);
  const [selectedSource, setSelectedSource] = useState<StudioSourceType | null>(sourceType);
  const [resolvedSourceId, setResolvedSourceId] = useState<string | null>(sourceId);

  useEffect(() => {
    if (!selectedSource && sourceType) {
      setSelectedSource(sourceType);
    }
  }, [sourceType, selectedSource]);

  useEffect(() => {
    if (!resolvedSourceId && sourceId) {
      setResolvedSourceId(sourceId);
    }
  }, [sourceId, resolvedSourceId]);

  useEffect(() => {
    if (!resolvedSourceId && selectedSource === 'MEMORY' && memories?.[0]?.id) {
      setResolvedSourceId(memories[0].id);
    }
    if (!resolvedSourceId && selectedSource === 'STORY' && stories?.[0]?.id) {
      setResolvedSourceId(stories[0].id);
    }
    if (!resolvedSourceId && selectedSource === 'WRAPPED' && (wrapped as any)?.data?.id) {
      setResolvedSourceId((wrapped as any).data.id);
    }
  }, [selectedSource, resolvedSourceId, memories, stories, wrapped]);

  const templatesList = templates || [];
  const activeThemes = themes?.filter((t) => t.isActive) || [];

  const filteredTemplates = selectedCategory
    ? templatesList.filter((t) => t.category === selectedCategory && t.isActive)
    : templatesList.filter((t) => t.isActive);

  const featuredTemplates = templatesList.filter((t) => t.isActive && (t.isPopular || t.isNew)).slice(0, 6);

  const getSourceLabel = () => {
    if (!selectedSource || !resolvedSourceId) return 'No source selected';
    switch (selectedSource) {
      case 'MEMORY':
        return memories?.find((m) => m.id === resolvedSourceId)?.title || 'Selected Memory';
      case 'STORY':
        return stories?.find((s) => s.id === resolvedSourceId)?.title || 'Selected Story';
      case 'WRAPPED':
        return (wrapped as any)?.data ? 'Year in Review' : 'Wrapped';
      default:
        return 'Manual Entry';
    }
  };

  const handleSelectTemplate = (templateId: string) => {
    const qs = new URLSearchParams();
    if (selectedSource) qs.set('sourceType', selectedSource);
    if (resolvedSourceId) qs.set('sourceId', resolvedSourceId);
    router.push(`/studio/templates/${templateId}${qs.toString() ? `?${qs.toString()}` : ''}`);
  };

  if (templatesLoading && !templates) {
    return <LoadingState variant="full" />;
  }

  if (templatesError && !templates) {
    return <ErrorState message={templatesError.message} onRetry={refetchTemplates} />;
  }

  return (
    <div className="studio-create-landing">
      <div className="page-header">
        <div className="page-header-text">
          <h1 className="page-title">Create</h1>
          <p className="page-subtitle">
            {getSourceLabel()}
          </p>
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

      {!selectedSource || !resolvedSourceId ? (
        <div className="studio-create-source-prompt">
          <div className="studio-create-source-card">
            <h2 className="studio-create-source-title">Choose a source</h2>
            <p className="studio-create-source-desc">Select a memory, story, or wrapped to get started.</p>
            <div className="studio-source-picker">
              {(['MEMORY', 'STORY', 'WRAPPED'] as StudioSourceType[]).map((type) => {
                const hasSource = type === 'MEMORY' ? memories?.length : type === 'STORY' ? stories?.length : !!(wrapped as any)?.data;
                return (
                  <button
                    key={type}
                    type="button"
                    className={`studio-source-card ${selectedSource === type ? 'studio-source-card-selected' : ''}`}
                    onClick={() => {
                      setSelectedSource(type);
                      if (type === 'MEMORY' && memories?.[0]?.id) setResolvedSourceId(memories[0].id);
                      if (type === 'STORY' && stories?.[0]?.id) setResolvedSourceId(stories[0].id);
                      if (type === 'WRAPPED' && (wrapped as any)?.data?.id) setResolvedSourceId((wrapped as any).data.id);
                    }}
                    disabled={!hasSource}
                  >
                    <span className="studio-source-card-label">{type}</span>
                    <span className="studio-source-card-hint">
                      {hasSource ? 'Available' : 'No data yet'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className="studio-create-source-bar">
            <div className="studio-create-source-info">
              <span className="studio-create-source-type">{selectedSource}</span>
              <span className="studio-create-source-id">{getSourceLabel()}</span>
            </div>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setSelectedSource(null);
                setResolvedSourceId(null);
                setSelectedCategory(null);
              }}
            >
              Change
            </button>
          </div>

          <div className="studio-create-categories">
            <h2 className="studio-create-section-title">What would you like to create?</h2>
            <div className="studio-category-grid">
              {CATEGORIES.map((cat) => {
                const count = templatesList.filter((t) => t.category === cat.id && t.isActive).length;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    className={`studio-category-card ${selectedCategory === cat.id ? 'studio-category-card-selected' : ''}`}
                    onClick={() => setSelectedCategory(cat.id)}
                  >
                    <span className="studio-category-label">{cat.label}</span>
                    <span className="studio-category-desc">{cat.desc}</span>
                    <span className="studio-category-count">{count} template{count !== 1 ? 's' : ''}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {selectedCategory && (
            <div className="studio-create-templates">
              <h2 className="studio-create-section-title">
                {CATEGORIES.find((c) => c.id === selectedCategory)?.label} Templates
              </h2>
              {filteredTemplates.length === 0 ? (
                <EmptyState
                  compact
                  icon={<StudioEmptyIllustration />}
                  title="No templates in this category"
                  description="Try selecting a different category."
                />
              ) : (
                <div className="studio-template-grid">
                  {filteredTemplates.map((template) => (
                    <div
                      key={template.templateId}
                      className="studio-template-card-enhanced"
                      onClick={() => handleSelectTemplate(template.templateId)}
                    >
                      <div
                        className="studio-template-preview"
                        style={{
                          background: (template.templateDefinition as Record<string, any>)?.canvas?.background || 'linear-gradient(135deg, #3B1F38 0%, #5A2D52 100%)',
                          aspectRatio: `${(template.templateDefinition as Record<string, any>)?.canvas?.width || 3} / ${(template.templateDefinition as Record<string, any>)?.canvas?.height || 4}`,
                        }}
                      >
                        <div className="studio-template-badge studio-template-badge-free" style={{ display: template.isPremium ? 'none' : undefined }}>
                          Free
                        </div>
                        <div className="studio-template-badge studio-template-badge-premium" style={{ display: template.isPremium ? undefined : 'none' }}>
                          Premium
                        </div>
                        {template.isNew && <div className="studio-template-badge studio-template-badge-new">New</div>}
                        {template.isPopular && <div className="studio-template-badge studio-template-badge-popular">Popular</div>}
                        <div className="studio-template-preview-content">
                          <span className="studio-template-preview-label">{template.category}</span>
                          <span className="studio-template-preview-title">{template.name}</span>
                        </div>
                      </div>
                      <div className="studio-template-info">
                        <div className="studio-template-name">{template.name}</div>
                        <div className="studio-template-meta">{template.type} · {template.category}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {!selectedCategory && (
            <div className="studio-create-featured">
              <h2 className="studio-create-section-title">Featured</h2>
              <div className="studio-featured-scroll">
                {featuredTemplates.map((template) => (
                  <div
                    key={template.templateId}
                    className="studio-template-card-enhanced"
                    onClick={() => handleSelectTemplate(template.templateId)}
                  >
                    <div
                      className="studio-template-preview"
                      style={{
                        background: (template.templateDefinition as Record<string, any>)?.canvas?.background || 'linear-gradient(135deg, #3B1F38 0%, #5A2D52 100%)',
                        aspectRatio: `${(template.templateDefinition as Record<string, any>)?.canvas?.width || 3} / ${(template.templateDefinition as Record<string, any>)?.canvas?.height || 4}`,
                      }}
                    >
                      <div className="studio-template-badge studio-template-badge-free" style={{ display: template.isPremium ? 'none' : undefined }}>
                        Free
                      </div>
                      <div className="studio-template-badge studio-template-badge-premium" style={{ display: template.isPremium ? undefined : 'none' }}>
                        Premium
                      </div>
                      {template.isNew && <div className="studio-template-badge studio-template-badge-new">New</div>}
                      {template.isPopular && <div className="studio-template-badge studio-template-badge-popular">Popular</div>}
                      <div className="studio-template-preview-content">
                        <span className="studio-template-preview-label">{template.category}</span>
                        <span className="studio-template-preview-title">{template.name}</span>
                      </div>
                    </div>
                    <div className="studio-template-info">
                      <div className="studio-template-name">{template.name}</div>
                      <div className="studio-template-meta">{template.type} · {template.category}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
