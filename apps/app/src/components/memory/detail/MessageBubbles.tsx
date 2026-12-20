'use client';

import type { RelatedMessage } from '@memoryos/api-client';
import { AuthorizedMedia } from '@/components/AuthorizedMedia';
import { displayImageUrl } from './format';

export function messageBody(message: RelatedMessage): string {
  const text = message.messageText?.trim();
  if (text) return text;
  const kind = (message.messageType || '').toLowerCase();
  if (kind.includes('image') || kind.includes('photo')) return 'Photo';
  if (kind.includes('video')) return 'Video';
  if (kind.includes('audio') || kind.includes('ptt') || kind.includes('voice')) return 'Voice message';
  return 'Message';
}

export function formatBubbleTime(value: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function MessageBubbles({
  messages,
  highlighted = false,
  layout = 'card',
}: {
  messages: RelatedMessage[];
  highlighted?: boolean;
  layout?: 'card' | 'thread';
}) {
  if (layout === 'thread') {
    return (
      <div className="mdx-thread">
        {messages.map((message) => {
          const name = message.senderName || 'Someone';
          const you = message.isYou === true;
          return (
            <article key={message.id} className={you ? 'mdx-thread-item mdx-thread-you' : 'mdx-thread-item'}>
              {!you && <span className="mdx-thread-avatar" aria-hidden="true">{name.trim().charAt(0).toUpperCase() || '?'}</span>}
              <div className="mdx-thread-stack">
                <header className="mdx-thread-meta">
                  <span>{name}</span>
                  <time dateTime={message.sentAt}>{formatBubbleTime(message.sentAt)}</time>
                </header>
                <div className={you ? 'mdx-thread-bubble mdx-thread-bubble-you' : 'mdx-thread-bubble'}>
                  <MessagePhoto message={message} />
                  {messageBody(message) && <p className="mdx-thread-caption">{messageBody(message)}</p>}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    );
  }

  return (
    <div className="mdx-bubbles">
      {messages.map((message, index) => {
        const side = index % 2 === 0 ? 'start' : 'end';
        return (
          <article key={message.id} className={`mdx-bubble mdx-bubble-${side}${highlighted ? ' mdx-bubble-evidence' : ''}`}>
            <header>
              <span>{message.senderName || 'Someone'}</span>
              <time dateTime={message.sentAt}>{formatBubbleTime(message.sentAt)}</time>
            </header>
            <p>{messageBody(message)}</p>
            {highlighted && <span className="mdx-bubble-flag">Used as evidence</span>}
          </article>
        );
      })}
    </div>
  );
}

function MessagePhoto({ message }: { message: RelatedMessage }) {
  const media = message.media;
  if (!media || !('url' in media)) return null;
  const kind = `${media.type} ${media.mimeType || ''}`.toLowerCase();
  if (!kind.includes('image') && !kind.includes('photo') && !kind.includes('sticker')) return null;
  return (
    <AuthorizedMedia
      url={displayImageUrl(media.url)}
      mimeType={media.mimeType || 'image/jpeg'}
      alt=""
      className="mdx-thread-photo"
      interactive={false}
      pending="skeleton"
      imageLoading="lazy"
    />
  );
}
