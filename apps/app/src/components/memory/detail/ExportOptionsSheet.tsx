'use client';

import { useEffect, useState } from 'react';
import { apiClient, type ExportEntitlements, type ExportTier } from '@memoryos/api-client';
import { MemorySheet } from './MemorySheet';
import { exportTierLabel } from './sessionState';

export function ExportOptionsSheet({
  onClose,
  onSelect,
}: {
  onClose: () => void;
  onSelect: (tier: ExportTier) => void;
}) {
  const [locked, setLocked] = useState<Exclude<ExportTier, 'standard'> | null>(null);
  const [entitlements, setEntitlements] = useState<ExportEntitlements | null>(null);

  useEffect(() => {
    let cancelled = false;
    apiClient.getExportEntitlements().then((result) => {
      if (!cancelled) setEntitlements(result);
    }).catch(() => {
      if (!cancelled) setEntitlements(null);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  function choose(tier: ExportTier) {
    const entry = entitlements?.[tier];
    if (!entry?.available) {
      if (tier === 'hd' || tier === 'hd_premium') setLocked(tier);
      else if (entry) setLocked(null);
      if (tier !== 'standard' || (entry && !entry.available)) return;
    }
    onSelect(tier);
  }

  return (
    <MemorySheet title="Export memory" label="Choose an output. Payments are not part of MemoryOS yet." onClose={onClose}>
      {locked ? (
        <div className="mdx-locked" role="status">
          <p className="mdx-locked-kicker">Coming soon</p>
          <h3>{exportTierLabel(locked)} export</h3>
          <p>
            {locked === 'hd'
              ? 'Higher-resolution export will be an upgrade. It is not available yet.'
              : 'Premium rendering will be a future entitlement. It is not available yet.'}
          </p>
          <div className="mdx-sheet-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setLocked(null)}>Back</button>
            <button type="button" className="btn btn-primary" onClick={onClose}>Done</button>
          </div>
        </div>
      ) : (
        <div className="mdx-tier-list">
          <button type="button" className="mdx-tier" onClick={() => choose('standard')}>
            <span className="mdx-tier-top">
              <strong>Standard</strong>
              <em>Free</em>
            </span>
            <span>Lower-resolution image, made for everyday sharing. Ready now.</span>
          </button>
          <button type="button" className={entitlements?.hd.available ? 'mdx-tier' : 'mdx-tier mdx-tier-locked'} onClick={() => choose('hd')} aria-describedby="hd-lock">
            <span className="mdx-tier-top">
              <strong>HD</strong>
              <em>{entitlements?.hd.available ? 'Available' : 'Locked'}</em>
            </span>
            <span id="hd-lock">Higher resolution and a finer layout. Not available yet.</span>
          </button>
          <button type="button" className={entitlements?.hd_premium.available ? 'mdx-tier' : 'mdx-tier mdx-tier-locked'} onClick={() => choose('hd_premium')} aria-describedby="premium-lock">
            <span className="mdx-tier-top">
              <strong>HD Premium</strong>
              <em>{entitlements?.hd_premium.available ? 'Available' : 'Locked'}</em>
            </span>
            <span id="premium-lock">Highest output and premium rendering. Not available yet.</span>
          </button>
        </div>
      )}
    </MemorySheet>
  );
}
