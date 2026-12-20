import { describe, expect, it } from 'vitest';
import { displayImageUrl } from '../../../../apps/app/src/components/memory/detail/format';
import { thumbnailMediaPath } from './imageThumbnail';

describe('memory detail image urls', () => {
  it('asks the media route for the width it actually thumbnails', () => {
    expect(displayImageUrl('/api/media/chat/abc')).toBe('/api/media/chat/abc?w=400');
    expect(displayImageUrl('/api/user-media/abc')).toBe('/api/user-media/abc?w=400');
    expect(displayImageUrl('/api/media/chat/abc?w=480')).toBe('/api/media/chat/abc?w=400');
    expect(displayImageUrl('/api/media/chat/abc?w=400')).toBe('/api/media/chat/abc?w=400');
    expect(displayImageUrl('https://example.com/photo.jpg')).toBe('https://example.com/photo.jpg');
  });

  it('keeps video and voice on the original url', () => {
    expect(thumbnailMediaPath('/api/media/chat/abc', 'video/mp4', 'video')).toBe('/api/media/chat/abc');
    expect(thumbnailMediaPath('/api/media/chat/abc', 'audio/mp4', 'audio')).toBe('/api/media/chat/abc');
    expect(thumbnailMediaPath('/api/media/chat/abc', 'image/jpeg', 'image')).toBe('/api/media/chat/abc?w=400');
    expect(thumbnailMediaPath('/api/media/chat/abc?w=480', 'image/jpeg', 'image')).toBe('/api/media/chat/abc?w=400');
  });
});
