'use client';

import Link from 'next/link';

export const dynamic = 'force-dynamic';

export default function HelpSettingsPage() {
  const faqs = [
    {
      q: 'How do I add a new memory?',
      a: 'You can tap the (+) button in the bottom navigation bar or click "+ Add Memory" on your Home or Collection pages.',
    },
    {
      q: 'Can I invite friends and family to my spaces?',
      a: 'Yes! Open any Collection, go to its Members section or Settings, and generate an invite link to share with them.',
    },
    {
      q: 'How are Wrappeds and Stories generated?',
      a: 'MemoryOS analyzes your shared memories, milestones, and imported conversations to weave narrative stories and annual retrospective summaries using AI.',
    },
    {
      q: 'Are my private memories accessible to others?',
      a: 'No. Memories marked as "Private" are strictly accessible to your authenticated account.',
    },
  ];

  return (
    <div className="settings-container">
      <div className="settings-header">
        <Link href="/settings" className="settings-back-btn" aria-label="Back to settings">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </Link>
        <div className="settings-title-group">
          <h1 className="settings-title">Help & Support</h1>
          <p className="settings-subtitle">Frequently asked questions and support</p>
        </div>
      </div>

      <div className="settings-section-title">Frequently Asked Questions</div>
      <div className="settings-card">
        {faqs.map((faq, i) => (
          <div key={i} className="settings-row" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '6px' }}>
            <span className="settings-row-label" style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-primary)' }}>
              {faq.q}
            </span>
            <span className="settings-row-sublabel" style={{ fontSize: 'var(--text-xs)', lineHeight: 1.5, color: 'var(--color-text-secondary)' }}>
              {faq.a}
            </span>
          </div>
        ))}
      </div>

      <div className="settings-section-title">Contact Us</div>
      <div className="settings-card">
        <div className="settings-card-body" style={{ textAlign: 'center' }}>
          <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', marginBottom: 'var(--space-3)' }}>
            Need help with your account or have feedback? Reach out to our team.
          </p>
          <a
            href="mailto:support@memoryos.app"
            className="settings-btn-primary"
            style={{ textDecoration: 'none', display: 'inline-flex', width: 'auto', padding: '10px 24px' }}
          >
            Email Support
          </a>
        </div>
      </div>
    </div>
  );
}

