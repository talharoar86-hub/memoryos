import { describe, expect, it } from 'vitest';
import {
  apiShareVisibility,
  isPublicShareHero,
  publicShareHeading,
  publicSharePageState,
} from '../../../../apps/app/src/components/memory/detail/shareFlow';

describe('share flow', () => {
  it('maps the settings choices onto the stored visibilities', () => {
    expect(apiShareVisibility('only_me')).toBe('private');
    expect(apiShareVisibility('collection')).toBe('members');
    expect(apiShareVisibility('link')).toBe('link');
  });

  it('labels each public share outcome', () => {
    expect(publicSharePageState('SHARE_EXPIRED')).toBe('expired');
    expect(publicSharePageState('SHARE_REVOKED')).toBe('revoked');
    expect(publicSharePageState('SHARE_UNAVAILABLE')).toBe('unavailable');
    expect(publicShareHeading('available')).toBe('Share available');
    expect(publicShareHeading('expired')).toBe('Share expired');
    expect(publicShareHeading('revoked')).toBe('Share revoked');
    expect(publicShareHeading('unavailable')).toBe('Share unavailable');
  });

  it('accepts only the token-scoped hero path', () => {
    expect(isPublicShareHero('/api/shares/opaque/hero', 'opaque')).toBe(true);
    expect(isPublicShareHero('/api/media/chat/secret', 'opaque')).toBe(false);
  });
});
