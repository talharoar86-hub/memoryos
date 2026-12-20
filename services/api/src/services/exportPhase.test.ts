import { describe, expect, it } from 'vitest';
import { STANDARD_EXPORT_REQUEST } from '@memoryos/api-client';
import { exportPhase, exportPollDelay, exportRequest } from '../../../../apps/app/src/components/memory/detail/exportPhase';

describe('standard export presentation', () => {
  it('submits the standard image tier', () => {
    expect(exportRequest('standard')).toBe(STANDARD_EXPORT_REQUEST);
    expect(exportRequest('standard')).toEqual({ format: 'image', tier: 'standard' });
  });

  it('follows the progress values the worker writes', () => {
    expect(exportPhase('queued', 0)).toBe('Preparing your memory');
    expect(exportPhase('processing', 25)).toBe('Preparing media');
    expect(exportPhase('processing', 70)).toBe('Finalizing');
    expect(exportPhase('ready', 100)).toBe('Ready');
    expect(exportPhase('failed', 25)).not.toBe('Ready');
  });

  it('names Generating only when progress is between the worker writes', () => {
    expect(exportPhase('processing', 40)).toBe('Generating');
    expect(exportPhase('processing', 25)).not.toBe('Generating');
    expect(exportPhase('processing', 70)).not.toBe('Generating');
  });

  it('polls while the job is open and stops when it settles', () => {
    expect(exportPollDelay('queued')).toBe(1500);
    expect(exportPollDelay('processing')).toBe(1500);
    expect(exportPollDelay('ready')).toBeNull();
    expect(exportPollDelay('failed')).toBeNull();
  });
});
