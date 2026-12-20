import { describe, expect, it } from 'vitest';
import { associateChatMediaToMessages, filenameFromMediaReference } from '../src/services/media';

describe('chat media association', () => {
  it('links by exact WhatsApp filename and leaves omitted media unmatched', () => {
    const links = associateChatMediaToMessages(
      [
        { id: 'media-1', originalFilename: 'IMG-20240101-WA0001.jpg', messageId: null },
        { id: 'media-2', originalFilename: 'VID-20240101-WA0002.mp4', messageId: null },
      ],
      [
        { id: 'msg-1', mediaReference: 'IMG-20240101-WA0001.jpg' },
        { id: 'msg-2', mediaReference: '<media omitted>' },
        { id: 'msg-3', mediaReference: 'image omitted' },
      ],
    );
    expect(links).toEqual([{ mediaId: 'media-1', messageId: 'msg-1' }]);
    expect(filenameFromMediaReference('<media omitted>')).toBeNull();
  });

  it('does not reuse the same message for two files', () => {
    const links = associateChatMediaToMessages(
      [
        { id: 'media-1', originalFilename: 'IMG-1.jpg', messageId: null },
        { id: 'media-2', originalFilename: 'IMG-1.jpg', messageId: null },
      ],
      [{ id: 'msg-1', mediaReference: 'IMG-1.jpg' }],
    );
    expect(links).toHaveLength(1);
    expect(links[0].mediaId).toBe('media-1');
  });
});
