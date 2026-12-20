import { STANDARD_EXPORT_REQUEST, type ExportJobStatus, type ExportTier } from '@memoryos/api-client';

export { STANDARD_EXPORT_REQUEST };

/** Labels for the current job. They follow status and progress; they are not extra backend states. */
export const EXPORT_PHASES = [
  'Preparing your memory',
  'Preparing media',
  'Generating',
  'Finalizing',
  'Ready',
] as const;

export type ExportPhase = (typeof EXPORT_PHASES)[number];

export const EXPORT_POLL_MS = 1500;

/**
 * Presentation for the progress values the worker writes:
 * queued 0, processing 25, processing 70, ready 100.
 * "Generating" is current only when progress is actually between those writes.
 */
export function exportPhase(status: ExportJobStatus, progress: number): ExportPhase {
  switch (status) {
    case 'queued':
      return 'Preparing your memory';
    case 'processing':
      if (progress >= 70) return 'Finalizing';
      if (progress > 25) return 'Generating';
      return 'Preparing media';
    case 'ready':
      return 'Ready';
    case 'failed':
      return 'Preparing your memory';
    default: {
      const unreachable: never = status;
      return unreachable;
    }
  }
}

export function exportRequest(tier: ExportTier): { format: 'image'; tier: ExportTier } {
  switch (tier) {
    case 'standard':
      return STANDARD_EXPORT_REQUEST;
    case 'hd':
    case 'hd_premium':
      return { format: 'image', tier };
    default: {
      const unreachable: never = tier;
      return unreachable;
    }
  }
}

export function exportPollDelay(status: ExportJobStatus): number | null {
  switch (status) {
    case 'queued':
    case 'processing':
      return EXPORT_POLL_MS;
    case 'ready':
    case 'failed':
      return null;
    default: {
      const unreachable: never = status;
      return unreachable;
    }
  }
}

export function exportErrorCopy(status: number, code?: string): string {
  if (code === 'PREMIUM_EXPORT_NOT_AVAILABLE') {
    return 'This export is not available yet.';
  }
  if (status === 401 || status === 403) return 'You do not have access to this export.';
  if (status === 404) return 'This export is no longer available.';
  return 'The export could not be loaded.';
}
