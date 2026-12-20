'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useCurrentUser, useUpdateProfile } from '@/hooks/useData';

export const dynamic = 'force-dynamic';

export default function AppearanceSettingsPage() {
  const { data: currentUser, refetch } = useCurrentUser();
  const { update, loading: saving } = useUpdateProfile();

  const [theme, setTheme] = useState<'system' | 'light' | 'dark'>('system');
  const [dateFormat, setDateFormat] = useState<string>('MMM D, YYYY');
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (currentUser?.preferences) {
      if (currentUser.preferences.theme) setTheme(currentUser.preferences.theme);
      if (currentUser.preferences.dateFormat) setDateFormat(currentUser.preferences.dateFormat);
    }
  }, [currentUser]);

  const handleThemeSelect = async (newTheme: 'system' | 'light' | 'dark') => {
    setTheme(newTheme);
    const result = await update({
      preferences: {
        ...(currentUser?.preferences || {}),
        theme: newTheme,
      },
    });
    if (result) {
      refetch();
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2000);
    }
  };

  const handleDateFormatSelect = async (format: string) => {
    setDateFormat(format);
    const result = await update({
      preferences: {
        ...(currentUser?.preferences || {}),
        dateFormat: format,
      },
    });
    if (result) {
      refetch();
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2000);
    }
  };

  return (
    <div className="settings-container">
      <div className="settings-header">
        <Link href="/settings" className="settings-back-btn" aria-label="Back to settings">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </Link>
        <div className="settings-title-group">
          <h1 className="settings-title">Appearance</h1>
          <p className="settings-subtitle">Customize how MemoryOS looks and formats time</p>
        </div>
      </div>

      {savedNotice && (
        <div className="settings-toast-success">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="20 6 9 17 4 12" />
          </svg>
          Preference saved automatically
        </div>
      )}

      <div className="settings-section-title">Interface Theme</div>
      <div className="settings-card">
        <div className="settings-card-body">
          <div className="settings-pill-group">
            <button
              type="button"
              className={`settings-pill-option ${theme === 'system' ? 'settings-pill-option-selected' : ''}`}
              onClick={() => handleThemeSelect('system')}
              disabled={saving}
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginBottom: '6px' }}>
                <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
                <line x1="8" y1="21" x2="16" y2="21" />
                <line x1="12" y1="17" x2="12" y2="21" />
              </svg>
              <span>System</span>
            </button>

            <button
              type="button"
              className={`settings-pill-option ${theme === 'light' ? 'settings-pill-option-selected' : ''}`}
              onClick={() => handleThemeSelect('light')}
              disabled={saving}
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginBottom: '6px' }}>
                <circle cx="12" cy="12" r="5" />
                <line x1="12" y1="1" x2="12" y2="3" />
                <line x1="12" y1="21" x2="12" y2="23" />
                <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
                <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
                <line x1="1" y1="12" x2="3" y2="12" />
                <line x1="21" y1="12" x2="23" y2="12" />
              </svg>
              <span>Light</span>
            </button>

            <button
              type="button"
              className={`settings-pill-option ${theme === 'dark' ? 'settings-pill-option-selected' : ''}`}
              onClick={() => handleThemeSelect('dark')}
              disabled={saving}
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginBottom: '6px' }}>
                <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
              </svg>
              <span>Dark</span>
            </button>
          </div>
        </div>
      </div>

      <div className="settings-section-title">Date Formatting</div>
      <div className="settings-card">
        <div
          className={`settings-row settings-row-interactive ${dateFormat === 'MMM D, YYYY' ? 'settings-pill-option-selected' : ''}`}
          onClick={() => handleDateFormatSelect('MMM D, YYYY')}
        >
          <div className="settings-row-left">
            <div className="settings-row-texts">
              <span className="settings-row-label">Medium Date</span>
              <span className="settings-row-sublabel">Example: Jun 14, 2024</span>
            </div>
          </div>
          <div className="settings-row-right">
            {dateFormat === 'MMM D, YYYY' && (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#E89AAE" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            )}
          </div>
        </div>

        <div
          className={`settings-row settings-row-interactive ${dateFormat === 'DD/MM/YYYY' ? 'settings-pill-option-selected' : ''}`}
          onClick={() => handleDateFormatSelect('DD/MM/YYYY')}
        >
          <div className="settings-row-left">
            <div className="settings-row-texts">
              <span className="settings-row-label">European Format</span>
              <span className="settings-row-sublabel">Example: 14/06/2024</span>
            </div>
          </div>
          <div className="settings-row-right">
            {dateFormat === 'DD/MM/YYYY' && (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#E89AAE" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            )}
          </div>
        </div>

        <div
          className={`settings-row settings-row-interactive ${dateFormat === 'YYYY-MM-DD' ? 'settings-pill-option-selected' : ''}`}
          onClick={() => handleDateFormatSelect('YYYY-MM-DD')}
        >
          <div className="settings-row-left">
            <div className="settings-row-texts">
              <span className="settings-row-label">ISO Standard</span>
              <span className="settings-row-sublabel">Example: 2024-06-14</span>
            </div>
          </div>
          <div className="settings-row-right">
            {dateFormat === 'YYYY-MM-DD' && (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#E89AAE" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

