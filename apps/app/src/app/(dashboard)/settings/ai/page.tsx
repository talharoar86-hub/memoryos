'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useCurrentUser, useUpdateProfile } from '@/hooks/useData';

export const dynamic = 'force-dynamic';

export default function AiPreferencesPage() {
  const { data: currentUser, refetch } = useCurrentUser();
  const { update, loading: saving } = useUpdateProfile();

  const [aiTone, setAiTone] = useState<'warm' | 'nostalgic' | 'concise' | 'poetic'>('warm');
  const [autoSuggest, setAutoSuggest] = useState(true);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (currentUser?.preferences) {
      if (currentUser.preferences.aiTone) setAiTone(currentUser.preferences.aiTone);
      if (currentUser.preferences.autoSuggestMemories !== undefined) {
        setAutoSuggest(currentUser.preferences.autoSuggestMemories);
      }
    }
  }, [currentUser]);

  const handleToneSelect = async (tone: 'warm' | 'nostalgic' | 'concise' | 'poetic') => {
    setAiTone(tone);
    const result = await update({
      preferences: {
        ...(currentUser?.preferences || {}),
        aiTone: tone,
      },
    });

    if (result) {
      refetch();
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2000);
    }
  };

  const handleSuggestToggle = async (val: boolean) => {
    setAutoSuggest(val);
    const result = await update({
      preferences: {
        ...(currentUser?.preferences || {}),
        autoSuggestMemories: val,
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
          <h1 className="settings-title">AI Preferences</h1>
          <p className="settings-subtitle">Tune how AI crafts stories, summaries and perspectives</p>
        </div>
      </div>

      {savedNotice && (
        <div className="settings-toast-success">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="20 6 9 17 4 12" />
          </svg>
          AI preferences updated
        </div>
      )}

      <div className="settings-section-title">Narrative Voice & Tone</div>
      <div className="settings-card">
        <div
          className={`settings-row settings-row-interactive ${aiTone === 'warm' ? 'settings-pill-option-selected' : ''}`}
          onClick={() => handleToneSelect('warm')}
        >
          <div className="settings-row-left">
            <div className="settings-row-texts">
              <span className="settings-row-label">Warm & Reflective (Default)</span>
              <span className="settings-row-sublabel">Empathetic, heartfelt and appreciative of relationships</span>
            </div>
          </div>
          <div className="settings-row-right">
            {aiTone === 'warm' && (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#E89AAE" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            )}
          </div>
        </div>

        <div
          className={`settings-row settings-row-interactive ${aiTone === 'nostalgic' ? 'settings-pill-option-selected' : ''}`}
          onClick={() => handleToneSelect('nostalgic')}
        >
          <div className="settings-row-left">
            <div className="settings-row-texts">
              <span className="settings-row-label">Nostalgic & Sentimental</span>
              <span className="settings-row-sublabel">Poignant, cinematic and rich with sensory callbacks</span>
            </div>
          </div>
          <div className="settings-row-right">
            {aiTone === 'nostalgic' && (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#E89AAE" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            )}
          </div>
        </div>

        <div
          className={`settings-row settings-row-interactive ${aiTone === 'concise' ? 'settings-pill-option-selected' : ''}`}
          onClick={() => handleToneSelect('concise')}
        >
          <div className="settings-row-left">
            <div className="settings-row-texts">
              <span className="settings-row-label">Concise & Direct</span>
              <span className="settings-row-sublabel">Clear, factual summaries without elaborate narration</span>
            </div>
          </div>
          <div className="settings-row-right">
            {aiTone === 'concise' && (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#E89AAE" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            )}
          </div>
        </div>

        <div
          className={`settings-row settings-row-interactive ${aiTone === 'poetic' ? 'settings-pill-option-selected' : ''}`}
          onClick={() => handleToneSelect('poetic')}
        >
          <div className="settings-row-left">
            <div className="settings-row-texts">
              <span className="settings-row-label">Poetic & Artistic</span>
              <span className="settings-row-sublabel">Lyrical metaphors and literary elegance</span>
            </div>
          </div>
          <div className="settings-row-right">
            {aiTone === 'poetic' && (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#E89AAE" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            )}
          </div>
        </div>
      </div>

      <div className="settings-section-title">Automations</div>
      <div className="settings-card">
        <div className="settings-row">
          <div className="settings-row-left">
            <div className="settings-row-texts">
              <span className="settings-row-label">Auto-Suggest Memory Candidates</span>
              <span className="settings-row-sublabel">Automatically detect memorable highlights from imported chats</span>
            </div>
          </div>
          <div className="settings-row-right">
            <label className="settings-toggle">
              <input
                type="checkbox"
                checked={autoSuggest}
                onChange={(e) => handleSuggestToggle(e.target.checked)}
                disabled={saving}
              />
              <span className="settings-toggle-slider" />
            </label>
          </div>
        </div>
      </div>
    </div>
  );
}

