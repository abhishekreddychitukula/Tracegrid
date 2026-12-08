import React, { useEffect, useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, BellRing, Check, ShieldAlert, Smartphone } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import {
  DEFAULT_ALERT_PREFERENCES,
  fetchUserNotifications,
  markNotificationAsRead,
  updateAlertPreferences,
} from '@/services/firestore.service';
import { requestFcmPushToken } from '@/services/messaging.service';
import type {
  AlertPreferences,
  NotificationItem,
  ReportCategory,
} from '@shared/types';
import { MapLocationPicker } from '@/components/GoogleMapsWidgets';
import { EmptyState, LoadingState, ServiceNotice } from '@/components/States';

export function NotificationsPage() {
  const { user, profile, refreshProfile } = useAuth();
  const { pushToast } = useToast();
  const radiusInputId = useId();
  const maxAlertsInputId = useId();

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [prefs, setPrefs] = useState<AlertPreferences>(
    profile?.alertPreferences ?? DEFAULT_ALERT_PREFERENCES,
  );
  const [savingPrefs, setSavingPrefs] = useState(false);

  useEffect(() => {
    if (profile?.alertPreferences) {
      setPrefs(profile.alertPreferences);
    }
  }, [profile]);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError(null);
    fetchUserNotifications(user.uid)
      .then(setNotifications)
      .catch((err) => {
        setLoadError(
          err instanceof Error ? err.message : 'Failed to load notifications.',
        );
      })
      .finally(() => setLoading(false));
  }, [user]);

  const handleMarkRead = async (id: string) => {
    await markNotificationAsRead(id);
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n)),
    );
  };

  const toggleCategory = (cat: ReportCategory) => {
    setPrefs((prev) => {
      const exists = prev.categories.includes(cat);
      return {
        ...prev,
        categories: exists
          ? prev.categories.filter((c) => c !== cat)
          : [...prev.categories, cat],
      };
    });
  };

  const handleEnablePush = async () => {
    const res = await requestFcmPushToken();
    if (res.status === 'granted' && res.token) {
      setPrefs((prev) => ({
        ...prev,
        pushEnabled: true,
        fcmToken: res.token || undefined,
      }));
      pushToast({ kind: 'success', title: 'Push notifications enabled', description: res.message });
    } else {
      pushToast({ kind: 'info', title: 'Browser Push Status', description: res.message });
    }
  };

  const handleSavePrefs = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSavingPrefs(true);
    try {
      await updateAlertPreferences(user.uid, prefs);
      await refreshProfile();
      pushToast({
        kind: 'success',
        title: 'Alert preferences saved',
        description: 'Targeted alerts will follow your selected categories and radius.',
      });
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Failed to save preferences',
        description: err instanceof Error ? err.message : 'Unknown error',
      });
    } finally {
      setSavingPrefs(false);
    }
  };

  if (!user) {
    return (
      <ServiceNotice
        kind="warning"
        title="Sign in to view notifications & alert preferences"
        message="Create or sign in to an account to receive private match notifications, claim updates, and geo-targeted vehicle/pet community alerts."
      />
    );
  }

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
      <section aria-labelledby="notif-center-heading" className="space-y-4 lg:col-span-2">
        <div>
          <h1 id="notif-center-heading" className="text-2xl font-bold text-slate-900">
            Notification Centre
          </h1>
          <p className="text-sm text-slate-600">
            Targeted community alerts, private match notifications, sightings, and claim reviews.
          </p>
        </div>

        {loadError && (
          <ServiceNotice
            kind="warning"
            title="Could not load Firestore notifications"
            message={`${loadError} Ensure Cloud Firestore is enabled and firestore.rules / firestore.indexes.json are deployed.`}
          />
        )}

        {loading ? (
          <LoadingState label="Loading notifications..." />
        ) : notifications.length === 0 ? (
          <EmptyState
            icon={Bell}
            title="You are all caught up"
            description="When a local vehicle/pet alert, potential match, sighting, or claim update arrives, it will appear here."
          />
        ) : (
          <ul aria-live="polite" className="space-y-3">
            {notifications.map((n) => (
              <li
                key={n.id}
                className={`card p-4 transition ${
                  n.read ? 'bg-white opacity-85' : 'border-l-4 border-l-brand-600 bg-brand-50/30'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      {!n.read && (
                        <span className="rounded bg-brand-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-brand-800">
                          Unread
                        </span>
                      )}
                      {n.type === 'urgent_alert' && (
                        <ShieldAlert className="h-4 w-4 text-rose-600" aria-hidden="true" />
                      )}
                      <h2 className="text-sm font-bold text-slate-900">{n.title}</h2>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-700">{n.body}</p>
                    <div className="mt-2.5 flex flex-wrap items-center gap-4 text-xs">
                      <span className="text-slate-400">
                        {new Date(n.createdAt).toLocaleString()}
                      </span>
                      {n.reportId && (
                        <Link
                          to={
                            n.type === 'urgent_alert'
                              ? `/reports/${n.reportId}?action=sighting`
                              : `/reports/${n.reportId}`
                          }
                          className="font-semibold text-brand-600 hover:underline"
                        >
                          {n.type === 'urgent_alert'
                            ? 'Submit a Sighting →'
                            : 'Open Report →'}
                        </Link>
                      )}
                    </div>
                  </div>
                  {!n.read && (
                    <button
                      type="button"
                      onClick={() => handleMarkRead(n.id)}
                      className="btn-secondary shrink-0 px-2.5 py-1 text-xs"
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      Mark read
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <aside className="space-y-4">
        <form onSubmit={handleSavePrefs} className="card space-y-5 p-5">
          <div className="flex items-center gap-2">
            <BellRing className="h-5 w-5 text-brand-600" aria-hidden="true" />
            <h2 className="text-base font-bold text-slate-900">
              Community Alert Subscriptions
            </h2>
          </div>

          <label className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-sm">
            <span className="font-medium text-slate-800">Receive local alerts</span>
            <input
              type="checkbox"
              checked={prefs.enabled}
              onChange={(e) =>
                setPrefs((prev) => ({ ...prev, enabled: e.target.checked }))
              }
              className="h-4 w-4 rounded border-slate-300 text-brand-600"
            />
          </label>

          <div>
            <span className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Subscribed Categories
            </span>
            <div className="mt-2 space-y-2 text-sm">
              {(['vehicles', 'pets', 'belongings'] as ReportCategory[]).map((cat) => (
                <label key={cat} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={prefs.categories.includes(cat)}
                    onChange={() => toggleCategory(cat)}
                    className="h-4 w-4 rounded border-slate-300 text-brand-600"
                  />
                  <span className="capitalize text-slate-700">{cat}</span>
                </label>
              ))}
            </div>
          </div>

          <MapLocationPicker
            value={{
              lat: prefs.centerLat,
              lng: prefs.centerLng,
              approximateLabel: prefs.locationLabel,
            }}
            onChange={(loc) =>
              setPrefs((prev) => ({
                ...prev,
                centerLat: loc.lat,
                centerLng: loc.lng,
                locationLabel: loc.approximateLabel,
              }))
            }
            label="Alert Watch Area"
          />

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor={radiusInputId}
                className="block text-xs font-semibold text-slate-700"
              >
                Radius (km)
              </label>
              <input
                id={radiusInputId}
                type="number"
                min={1}
                max={100}
                value={prefs.radiusKm}
                onChange={(e) =>
                  setPrefs((prev) => ({
                    ...prev,
                    radiusKm: Number(e.target.value) || 10,
                  }))
                }
                className="input-field mt-1"
              />
            </div>
            <div>
              <label
                htmlFor={maxAlertsInputId}
                className="block text-xs font-semibold text-slate-700"
              >
                Max Alerts / Day
              </label>
              <input
                id={maxAlertsInputId}
                type="number"
                min={1}
                max={50}
                value={prefs.maxAlertsPerDay}
                onChange={(e) =>
                  setPrefs((prev) => ({
                    ...prev,
                    maxAlertsPerDay: Number(e.target.value) || 10,
                  }))
                }
                className="input-field mt-1"
              />
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                <Smartphone className="h-4 w-4 text-brand-600" aria-hidden="true" />
                Firebase Cloud Messaging Push
              </span>
              <span className="text-[11px] font-medium text-slate-600">
                {prefs.pushEnabled ? 'Enabled' : 'In-app only'}
              </span>
            </div>
            <button
              type="button"
              onClick={handleEnablePush}
              className="btn-secondary mt-2.5 w-full text-xs"
            >
              Enable Browser Push Notifications
            </button>
          </div>

          <button type="submit" disabled={savingPrefs} className="btn-primary w-full">
            {savingPrefs ? 'Saving...' : 'Save Preferences'}
          </button>
        </form>
      </aside>
    </div>
  );
}
