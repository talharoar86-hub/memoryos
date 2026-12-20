import type { ShareDocument } from '@memoryos/api-client';
import type { ReactNode } from 'react';
import { splitShareFacts } from '@/components/memory/detail/shareCard';

function dateLabel(value: ShareDocument['date']): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
}

function placeLabel(document: ShareDocument): string | null {
  const location = document.location;
  if (!location) return null;
  if (location.placeName) return location.placeName.trim();
  const coords = [location.latitude, location.longitude].filter((value) => value != null);
  return coords.length ? coords.join(', ') : null;
}

function Row({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <p className="mdx-editorial-row">
      <span className="mdx-editorial-icon" aria-hidden="true">{icon}</span>
      <span>{children}</span>
    </p>
  );
}

export function ShareDocumentView({
  document,
  hero,
}: {
  document: ShareDocument;
  hero?: ReactNode;
}) {
  const when = dateLabel(document.date);
  const place = placeLabel(document);
  const { emotion, tags } = splitShareFacts(document.selectedFacts);
  const messageCount = document.evidence?.messageCount;
  const mediaCount = document.evidence?.mediaCount;

  return (
    <article className="mdx-editorial">
      {hero}
      <h2>{document.title}</h2>
      {when && <Row icon={<CalendarIcon />}>{when}</Row>}
      {document.story && <p className="mdx-editorial-story">{document.story}</p>}
      {document.selectedPeople.length > 0 && (
        <Row icon={<PeopleIcon />}>{document.selectedPeople.join(', ')}</Row>
      )}
      {emotion && <Row icon={<EmotionIcon />}>{emotion}</Row>}
      {tags.length > 0 && (
        <ul className="mdx-editorial-tags">
          {tags.map((tag) => <li key={tag}>{tag}</li>)}
        </ul>
      )}
      {place && <Row icon={<PinIcon />}>{place}</Row>}
      {(messageCount != null || mediaCount != null) && (
        <div className="mdx-editorial-counts">
          {messageCount != null && (
            <span><MessageIcon />{messageCount} {messageCount === 1 ? 'message' : 'messages'}</span>
          )}
          {mediaCount != null && (
            <span><MediaIcon />{mediaCount} {mediaCount === 1 ? 'photo' : 'photos'}</span>
          )}
        </div>
      )}
      {document.comments && document.comments.length > 0 && (
        <ul className="mdx-editorial-messages">
          {document.comments.map((comment) => (
            <li key={`${comment.authorName}:${comment.text}`}>
              <strong>{comment.authorName}</strong>
              <span>{comment.text}</span>
            </li>
          ))}
        </ul>
      )}
      {document.privateNotes && document.privateNotes.length > 0 && (
        <ul className="mdx-editorial-messages">
          {document.privateNotes.map((note) => (
            <li key={note.text}>
              <strong>{note.authorName}</strong>
              <span>{note.text}</span>
            </li>
          ))}
        </ul>
      )}
      {document.messages.length > 0 && (
        <ul className="mdx-editorial-messages">
          {document.messages.map((message) => (
            <li key={`${message.senderName}:${message.text}`}>
              <strong>{message.senderName}</strong>
              <span>{message.text}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="mdx-brand"><MarkIcon />{document.branding.name}</p>
    </article>
  );
}

function CalendarIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <path d="M3 10h18M8 2v4M16 2v4" />
    </svg>
  );
}

function PeopleIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}

function EmotionIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21.2l7.8-7.8 1-1a5.5 5.5 0 0 0 0-7.8z" />
    </svg>
  );
}

function PinIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11z" />
      <circle cx="12" cy="10" r="2.5" />
    </svg>
  );
}

function MessageIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
  );
}

function MediaIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <circle cx="8.5" cy="8.5" r="1.5" />
      <path d="M21 15l-5-5L5 21" />
    </svg>
  );
}

function MarkIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <circle cx="24" cy="24" r="20" stroke="currentColor" strokeWidth="3" />
      <circle cx="24" cy="24" r="8" fill="currentColor" />
    </svg>
  );
}
