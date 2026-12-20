'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

export function MemorySheet({
  title,
  onClose,
  children,
  label,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  label?: string;
}) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panelRef.current?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div className="mdx-sheet-root">
      <button type="button" className="mdx-sheet-backdrop" aria-label="Close" onClick={onClose} />
      <div
        ref={panelRef}
        className="mdx-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
      >
        <div className="mdx-sheet-handle" aria-hidden="true" />
        <h2 id={titleId} className="mdx-sheet-title">{title}</h2>
        {label && <p className="mdx-sheet-kicker">{label}</p>}
        <div className="mdx-sheet-body">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
