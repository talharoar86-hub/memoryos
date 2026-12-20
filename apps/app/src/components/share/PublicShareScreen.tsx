'use client';

import { useEffect, useState } from 'react';
import { apiClient, type ApiError, type ShareDocument } from '@memoryos/api-client';
import {
  isPublicShareHero,
  publicShareHeading,
  publicSharePageState,
  type PublicSharePageState,
} from '@/components/memory/detail/shareFlow';
import { ShareDocumentView } from './ShareDocumentView';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

export function PublicShareScreen({ token }: { token: string }) {
  const [state, setState] = useState<PublicSharePageState | 'loading'>('loading');
  const [preview, setPreview] = useState<ShareDocument | null>(null);

  useEffect(() => {
    let cancelled = false;
    apiClient.getPublicShare(token).then((result) => {
      if (cancelled) return;
      setPreview(result.preview);
      setState('available');
    }).catch((err: Partial<ApiError>) => {
      if (cancelled) return;
      setPreview(null);
      setState(publicSharePageState(err.code));
    });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const heading = state === 'loading' ? 'Share' : publicShareHeading(state);
  const hero = preview && isPublicShareHero(preview.hero, token)
    ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={`${API_URL}${preview.hero}`} alt="" className="mdx-editorial-hero" />
    )
    : null;

  return (
    <main className="memory-detail-page mdx mdx-flow">
      <header className="mdx-flow-head">
        <p className="mdx-kicker">MemoryOS</p>
        <h1>{heading}</h1>
      </header>
      {state === 'loading' && <p className="mdx-sheet-note">Opening this share.</p>}
      {state === 'available' && preview && <ShareDocumentView document={preview} hero={hero} />}
      {state === 'expired' && <p className="mdx-sheet-note">This link has expired.</p>}
      {state === 'revoked' && <p className="mdx-sheet-note">The person who shared this stopped the link.</p>}
      {state === 'unavailable' && <p className="mdx-sheet-note">This share cannot be opened.</p>}
    </main>
  );
}
