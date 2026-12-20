'use client';

import { useState, useMemo } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { useStudioTemplates, useStudioThemes, useStudioCreations, useMemories, useStories, useWrappedLibrary, useCollections } from '@/hooks/useData';
import { EmptyState } from '@/components/EmptyState';
import { LoadingState } from '@/components/LoadingState';
import { ErrorState } from '@/components/ErrorState';
import { StudioEmptyIllustration } from '@/components/empty-states/StudioEmptyIllustration';
import { StudioTemplateCard } from '@/components/StudioTemplateCard';

const CATEGORIES = ['All', 'Poster', 'Wallpaper', 'Card', 'Social', 'Wrapped', 'Print'] as const;
const FILTERS = ['All', 'Free', 'Premium', 'New', 'Popular'] as const;

type Category = typeof CATEGORIES[number];
type Filter = typeof FILTERS[number];

export default function StudioPage() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const sourceType = searchParams.get('sourceType');
  const sourceId = searchParams.get('sourceId');
  const queryParams = sourceType && sourceId ? { sourceType, sourceId } : undefined;
  const { data: templates, loading: templatesLoading, error: templatesError, refetch: refetchTemplates } = useStudioTemplates();
  const { data: themes } = useStudioThemes();

  const [category, setCategory] = useState<Category>('All');
  const [filter, setFilter] = useState<Filter>('All');

  const hasTemplates = templates && templates.length > 0;

  const featuredTemplates = useMemo(() => {
    if (!templates) return [];
    return templates.filter((t) => t.isActive && (t.isPopular || t.isNew)).slice(0, 6);
  }, [templates]);

  const filteredTemplates = useMemo(() => {
    if (!templates) return [];
    let result = templates;

    if (category !== 'All') {
      result = result.filter((t) => t.category.toLowerCase() === category.toLowerCase());
    }

    if (filter === 'Free') {
      result = result.filter((t) => t.isFree);
    } else if (filter === 'Premium') {
      result = result.filter((t) => t.isPremium);
    } else if (filter === 'New') {
      result = result.filter((t) => t.isNew);
    } else if (filter === 'Popular') {
      result = result.filter((t) => t.isPopular);
    }

    return result;
  }, [templates, category, filter]);

  return (
    <div className="studio-home-page">
      <div className="page-header">
        <div className="page-header-text">
          <h1 className="page-title">Memory Studio</h1>
          <p className="page-subtitle">Turn moments from your story into something you can keep.</p>
        </div>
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

      {sourceType && sourceId && (
        <p className="studio-source-chip">Using selected {sourceType.toLowerCase()} as the source.</p>
      )}
      {!sourceType && <StudioSourcePicker />}

      {templatesLoading && !templates ? (
        <LoadingState variant="cards" count={3} />
      ) : templatesError && !templates ? (
        <ErrorState message={templatesError.message} onRetry={refetchTemplates} />
      ) : !hasTemplates ? (
        <EmptyState
          icon={<StudioEmptyIllustration />}
          title="Studio is getting ready"
          description="New designs will appear here soon."
        />
      ) : (
        <>
          {featuredTemplates.length > 0 && (
            <div className="studio-featured">
              <div className="studio-section-header">
                <h2 className="studio-section-title">Featured</h2>
              </div>
              <div className="studio-featured-scroll">
                {featuredTemplates.map((template) => (
                  <StudioTemplateCard key={template.templateId} template={template} queryParams={queryParams} />
                ))}
              </div>
            </div>
          )}

          <div className="studio-toolbar">
            <div className="filter-chips" style={{ marginBottom: 'var(--space-3)' }}>
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`filter-chip ${category === cat ? 'filter-chip-active' : ''}`}
                  onClick={() => setCategory(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
            <div className="filter-chips">
              {FILTERS.map((f) => (
                <button
                  key={f}
                  type="button"
                  className={`filter-chip ${filter === f ? 'filter-chip-active' : ''}`}
                  onClick={() => setFilter(f)}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          {filteredTemplates.length === 0 ? (
            <EmptyState
              compact
              icon={<StudioEmptyIllustration />}
              title="No templates in this category"
              description="Try a different category or filter."
            />
          ) : (
            <div className="studio-template-grid">
              {filteredTemplates.map((template) => (
                <StudioTemplateCard key={template.templateId} template={template} queryParams={queryParams} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function StudioSourcePicker() {
  const router = useRouter();
  const { data: collections } = useCollections();
  const { data: memories } = useMemories();
  const { data: stories } = useStories();
  const { data: wrappeds } = useWrappedLibrary();
  const names = new Map((collections || []).map((c) => [c.id, c.title]));

  const memoryOptions = (memories || []).slice(0, 5);
  const storyOptions = (stories || []).slice(0, 3);
  const wrappedOptions = (wrappeds || []).slice(0, 2);
  if (memoryOptions.length + storyOptions.length + wrappedOptions.length === 0) return null;

  return (
    <section className="studio-source-picker" aria-label="Choose source content">
      <h2 className="studio-section-title">Create from a collection</h2>
      <p className="page-subtitle">Studio keeps the exact source identity of the memory, story, or Wrapped you pick.</p>
      <div className="home-stack">
        {memoryOptions.map((m) => (
          <button
            key={m.id}
            type="button"
            className="collab-card"
            onClick={() => router.push(`/studio?sourceType=MEMORY&sourceId=${m.id}`)}
          >
            <strong>{m.title}</strong>
            <p>Memory · {m.relationshipId ? names.get(m.relationshipId) || 'Collection' : 'Personal'}</p>
          </button>
        ))}
        {storyOptions.map((s) => (
          <button
            key={s.id}
            type="button"
            className="collab-card"
            onClick={() => router.push(`/studio?sourceType=STORY&sourceId=${s.id}`)}
          >
            <strong>{s.title}</strong>
            <p>Story · {names.get(s.relationshipId) || 'Collection'}</p>
          </button>
        ))}
        {wrappedOptions.map((w) => (
          <button
            key={w.id}
            type="button"
            className="collab-card"
            onClick={() => router.push(`/studio?sourceType=WRAPPED&sourceId=${w.id}`)}
          >
            <strong>{w.title}</strong>
            <p>Wrapped · {names.get(w.relationshipId) || 'Collection'}</p>
          </button>
        ))}
      </div>
    </section>
  );
}
