'use client';

import { useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';

/**
 * Legacy deep-link compat page.
 *
 * Manual Memory creation now lives inside Collection Memories
 * (/collection/:id/memories?addMemory=1) as a bottom-sheet/centered modal.
 * Old bookmarks that pointed here redirect so there is exactly ONE
 * manual-memory creation flow.
 */
export default function AddMemoryRedirectPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  useEffect(() => {
    router.replace(`/collection/${id}/memories?addMemory=1`);
  }, [id, router]);

  return null;
}
