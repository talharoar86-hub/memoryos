'use client';

import { useCallback, useEffect, useId, useState } from 'react';
import { createPortal } from 'react-dom';

interface TutorialModalProps {
  onClose: () => void;
}

const STEPS = [
  {
    title: 'Open WhatsApp',
    body: 'Go to the chat you want to export.',
  },
  {
    title: 'Export Chat',
    body: 'Tap the chat name → More → Export chat → Without media or With media.',
  },
  {
    title: 'Save File',
    body: 'Save the TXT or ZIP file to your device.',
  },
  {
    title: 'Upload to MemoryOS',
    body: 'Return here and upload the file to turn it into memories.',
  },
] as const;

const CLOSE_MS = 280;

export default function TutorialModal({ onClose }: TutorialModalProps) {
  const titleId = useId();
  const [closing, setClosing] = useState(false);
  const [mounted, setMounted] = useState(false);

  const requestClose = useCallback(() => {
    setClosing(true);
  }, []);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!closing) return;
    const timer = window.setTimeout(onClose, CLOSE_MS);
    return () => window.clearTimeout(timer);
  }, [closing, onClose]);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') requestClose();
    };
    window.addEventListener('keydown', onKey);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [requestClose]);

  if (!mounted) return null;

  return createPortal(
    <div
      className={`tutorial-overlay${closing ? ' tutorial-overlay-closing' : ''}`}
      onClick={(event) => {
        if (event.target === event.currentTarget) requestClose();
      }}
    >
      <div
        className={`tutorial-modal${closing ? ' tutorial-modal-closing' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
      >
        <div className="tutorial-sheet-handle" aria-hidden="true" />

        <div className="tutorial-modal-header">
          <div className="tutorial-modal-heading">
            <p className="tutorial-modal-kicker">WhatsApp export</p>
            <h2 id={titleId} className="tutorial-modal-title">How to Export WhatsApp Chat</h2>
          </div>
          <button
            type="button"
            className="tutorial-modal-close"
            onClick={requestClose}
            aria-label="Close"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="tutorial-modal-body">
          <ol className="tutorial-steps">
            {STEPS.map((step, index) => (
              <li className="tutorial-step" key={step.title}>
                <div className="tutorial-step-number" aria-hidden="true">{index + 1}</div>
                <div className="tutorial-step-content">
                  <h3>{step.title}</h3>
                  <p>{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <div className="tutorial-modal-footer">
          <button type="button" className="btn btn-primary btn-lg tutorial-modal-done" onClick={requestClose}>
            Got it
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
