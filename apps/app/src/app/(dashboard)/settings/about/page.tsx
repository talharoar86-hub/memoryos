'use client';

import Link from 'next/link';

export const dynamic = 'force-dynamic';

export default function AboutSettingsPage() {
  return (
    <div className="settings-container">
      <div className="settings-header">
        <Link href="/settings" className="settings-back-btn" aria-label="Back to settings">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </Link>
        <div className="settings-title-group">
          <h1 className="settings-title">About MemoryOS</h1>
          <p className="settings-subtitle">Preserving your life’s meaningful moments</p>
        </div>
      </div>

      <div className="settings-card">
        <div className="settings-card-body" style={{ textAlign: 'center', padding: 'var(--space-6) var(--space-4)' }}>
          <svg width="48" height="48" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ margin: '0 auto var(--space-3)' }}>
            <circle cx="24" cy="24" r="22" stroke="#3B1F38" strokeWidth="2" fill="none" />
            <circle cx="24" cy="24" r="16" stroke="#E89AAE" strokeWidth="1.5" fill="none" opacity="0.6" />
            <circle cx="24" cy="24" r="8" fill="#3B1F38" />
          </svg>
          <div style={{ fontFamily: 'var(--font-heading)', fontSize: 'var(--text-lg)', fontWeight: 700, color: 'var(--color-text-primary)' }}>
            MemoryOS
          </div>
          <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', marginTop: '2px' }}>
            Version 1.0.0 (Production Release)
          </div>
          <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-secondary)', marginTop: 'var(--space-4)', lineHeight: 1.6, maxWidth: '400px', margin: 'var(--space-4) auto 0' }}>
            MemoryOS is an intelligent memory operating system designed to preserve life’s rich moments, collaborative stories, and retrospectives with empathy and elegance.
          </p>
        </div>
      </div>

      <div className="settings-section-title">Legal & Open Source</div>
      <div className="settings-card">
        <div className="settings-row">
          <div className="settings-row-left">
            <div className="settings-row-texts">
              <span className="settings-row-label">Terms of Service</span>
              <span className="settings-row-sublabel">Your rights and usage agreement</span>
            </div>
          </div>
          <div className="settings-row-right">
            <span style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>Standard</span>
          </div>
        </div>

        <div className="settings-row">
          <div className="settings-row-left">
            <div className="settings-row-texts">
              <span className="settings-row-label">Privacy Policy</span>
              <span className="settings-row-sublabel">How your data is protected</span>
            </div>
          </div>
          <div className="settings-row-right">
            <span style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>Updated</span>
          </div>
        </div>
      </div>
    </div>
  );
}

