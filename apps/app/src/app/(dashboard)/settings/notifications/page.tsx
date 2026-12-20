'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useCurrentUser, useUpdateProfile } from '@/hooks/useData';

export const dynamic = 'force-dynamic';

export default function NotificationsSettingsPage() {
  const { data: currentUser, refetch } = useCurrentUser();
  const { update, loading: saving } = useUpdateProfile();

  const [weeklyDigest, setWeeklyDigest] = useState(true);
  const [activityAlerts, setActivityAlerts] = useState(true);
  const [inAppNotice, setInAppNotice] = useState(true);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (currentUser?.preferences) {
      if (currentUser.preferences.emailWeeklyDigest !== undefined) {
        setWeeklyDigest(currentUser.preferences.emailWeeklyDigest);
      }
      if (currentUser.preferences.emailActivity !== undefined) {
        setActivityAlerts(currentUser.preferences.emailActivity);
      }
      if (currentUser.preferences.inAppNotifications !== undefined) {
        setInAppNotice(currentUser.preferences.inAppNotifications);
      }
    }
  }, [currentUser]);

  const handleToggle = async (key: 'emailWeeklyDigest' | 'emailActivity' | 'inAppNotifications', val: boolean) => {
    if (key === 'emailWeeklyDigest') setWeeklyDigest(val);
    if (key === 'emailActivity') setActivityAlerts(val);
    if (key === 'inAppNotifications') setInAppNotice(val);

    const result = await update({
      preferences: {
        ...(currentUser?.preferences || {}),
        [key]: val,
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
          <h1 className="settings-title">Notifications</h1>
          <p className="settings-subtitle">Control your email digests and in-app alerts</p>
        </div>
      </div>

      {savedNotice && (
        <div className="settings-toast-success">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="20 6 9 17 4 12" />
          </svg>
          Notification settings updated
        </div>
      )}

      <div className="settings-section-title">Email preferences</div>
      <p className="settings-row-sublabel">These choices are saved on your account. MemoryOS does not send email yet.</p>
      <div className="settings-card">
        <div className="settings-row">
          <div className="settings-row-left">
            <div className="settings-row-texts">
              <span className="settings-row-label">Weekly Memory Digest</span>
              <span className="settings-row-sublabel">Saved for a future weekly digest. No email is sent.</span>
            </div>
          </div>
          <div className="settings-row-right">
            <label className="settings-toggle">
              <input
                type="checkbox"
                checked={weeklyDigest}
                onChange={(e) => handleToggle('emailWeeklyDigest', e.target.checked)}
                disabled={saving}
              />
              <span className="settings-toggle-slider" />
            </label>
          </div>
        </div>

        <div className="settings-row">
          <div className="settings-row-left">
            <div className="settings-row-texts">
              <span className="settings-row-label">Collaboration Activity</span>
              <span className="settings-row-sublabel">Saved for a future activity email. No email is sent.</span>
            </div>
          </div>
          <div className="settings-row-right">
            <label className="settings-toggle">
              <input
                type="checkbox"
                checked={activityAlerts}
                onChange={(e) => handleToggle('emailActivity', e.target.checked)}
                disabled={saving}
              />
              <span className="settings-toggle-slider" />
            </label>
          </div>
        </div>
      </div>

      <div className="settings-section-title">In-App Notifications</div>
      <div className="settings-card">
        <div className="settings-row">
          <div className="settings-row-left">
            <div className="settings-row-texts">
              <span className="settings-row-label">Activity & Generation Bells</span>
              <span className="settings-row-sublabel">Badges and popovers when stories or wrappeds finish processing</span>
            </div>
          </div>
          <div className="settings-row-right">
            <label className="settings-toggle">
              <input
                type="checkbox"
                checked={inAppNotice}
                onChange={(e) => handleToggle('inAppNotifications', e.target.checked)}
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

