'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  apiClient,
  type ApiError,
  type ExportTier,
  type MemoryExportJob,
} from '@memoryos/api-client';
import { exportPollDelay, exportRequest } from './exportPhase';
import { clearExportJobId, readExportJobId, writeExportJobId } from './sessionState';

const pendingKey = (memoryId: string) => `memoryos.export.pending.${memoryId}`;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

async function waitForStoredJob(memoryId: string, cancelled: () => boolean): Promise<string | null> {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    if (cancelled()) return null;
    const existing = readExportJobId(memoryId);
    if (existing) return existing;
    if (sessionStorage.getItem(pendingKey(memoryId)) !== '1') return null;
    await sleep(100);
  }
  return readExportJobId(memoryId);
}

export function useExportJob(memoryId: string, active: boolean, tier: ExportTier) {
  const [job, setJob] = useState<MemoryExportJob | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [starting, setStarting] = useState(false);
  const [generation, setGeneration] = useState(0);
  const forceNew = useRef(false);

  const regenerate = useCallback(() => {
    forceNew.current = true;
    setError(null);
    setJob(null);
    setGeneration((current) => current + 1);
  }, []);

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    let timer = 0;
    const createNew = forceNew.current;
    forceNew.current = false;

    const follow = async (jobId: string) => {
      try {
        const next = await apiClient.getMemoryExport(jobId);
        if (cancelled) return;
        setJob(next);
        setError(null);
        setStarting(false);
        const delay = exportPollDelay(next.status);
        if (delay == null) return;
        timer = window.setTimeout(() => { void follow(jobId); }, delay);
      } catch (err) {
        if (cancelled) return;
        const apiError = err as ApiError;
        if (apiError.status === 404) clearExportJobId(memoryId);
        setError(apiError);
        setStarting(false);
      }
    };

    const create = async () => {
      if (sessionStorage.getItem(pendingKey(memoryId)) === '1') {
        const waited = await waitForStoredJob(memoryId, () => cancelled);
        if (cancelled) return;
        if (waited) {
          await follow(waited);
          return;
        }
      }
      sessionStorage.setItem(pendingKey(memoryId), '1');
      setStarting(true);
      try {
        const created = await apiClient.createMemoryExport(memoryId, exportRequest(tier));
        writeExportJobId(memoryId, created.jobId);
        if (cancelled) return;
        setJob(created);
        setError(null);
        setStarting(false);
        const delay = exportPollDelay(created.status);
        if (delay != null) timer = window.setTimeout(() => { void follow(created.jobId); }, delay);
      } catch (err) {
        if (!cancelled) {
          setError(err as ApiError);
          setStarting(false);
        }
      } finally {
        sessionStorage.removeItem(pendingKey(memoryId));
      }
    };

    const existing = createNew ? null : readExportJobId(memoryId);
    if (existing) {
      setStarting(true);
      void follow(existing);
    } else {
      void create();
    }

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [active, generation, memoryId, tier]);

  return { job, error, starting, regenerate };
}
