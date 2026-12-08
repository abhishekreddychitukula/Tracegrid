import type { Firestore } from 'firebase-admin/firestore';
import type { Messaging } from 'firebase-admin/messaging';
import {
  CATEGORY_DEFINITIONS,
  REPORT_TYPE_LABELS,
  isCommunityAlertReport,
} from '../../../shared/categories.config.js';
import { haversineDistanceKm } from '../../../shared/geo.utils.js';
import { redactPrivateDetails } from '../../../shared/tagSanitizer.js';
import type {
  CommunityAlert,
  Report,
  UserProfile,
} from '../../../shared/types.js';
import { dispatchNotification } from './notification.service.js';

const DEFAULT_ALERT_EXPIRY_HOURS = 72;

/**
 * Pure helper to determine whether a subscribed user should receive an alert
 * based on category opt-in, geographic radius, and daily rate limits.
 */
export function isUserEligibleForAlert(
  user: Pick<UserProfile, 'uid' | 'alertPreferences'>,
  report: Pick<Report, 'reporterId' | 'category' | 'location'>,
  alertRadiusKm: number,
  deliveriesTodayCount: number,
  alreadyDelivered: boolean,
): boolean {
  if (user.uid === report.reporterId) return false;
  if (alreadyDelivered) return false;

  const prefs = user.alertPreferences;
  if (!prefs || !prefs.enabled) return false;
  if (!prefs.categories.includes(report.category)) return false;
  if (deliveriesTodayCount >= (prefs.maxAlertsPerDay || 10)) return false;

  const distanceKm = haversineDistanceKm(
    prefs.centerLat,
    prefs.centerLng,
    report.location.lat,
    report.location.lng,
  );
  const effectiveRadius = Math.max(prefs.radiusKm || 5, alertRadiusKm);
  return distanceKm <= effectiveRadius;
}

export async function dispatchTargetedCommunityAlert(
  db: Firestore,
  messaging: Messaging | null,
  report: Report,
): Promise<{ alert: CommunityAlert | null; notifiedCount: number }> {
  if (!isCommunityAlertReport(report.category, report.reportType)) {
    return { alert: null, notifiedCount: 0 };
  }

  const categoryDef = CATEGORY_DEFINITIONS[report.category];
  const radiusKm = report.location.radiusKm ?? categoryDef.defaultAlertRadiusKm;
  const now = new Date();
  const expiresAt = new Date(
    now.getTime() + DEFAULT_ALERT_EXPIRY_HOURS * 3600 * 1000,
  ).toISOString();

  const alertRef = db.collection('communityAlerts').doc(report.id);
  const safeSummary = redactPrivateDetails(report.description).slice(0, 260);

  const alert: CommunityAlert = {
    id: alertRef.id,
    reportId: report.id,
    category: report.category,
    reportType: report.reportType,
    urgency: report.reportType === 'stolen' ? 'critical' : report.urgency,
    title: `${REPORT_TYPE_LABELS[report.reportType]} ${categoryDef.shortLabel}: ${report.title}`,
    safeSummary,
    referenceImageUrl: report.images[0]?.url,
    location: report.location,
    radiusKm,
    status: 'active',
    expiresAt,
    createdAt: now.toISOString(),
  };

  await alertRef.set(alert);

  // Query users who enabled alerts and subscribed to this category
  const usersSnap = await db
    .collection('users')
    .where('alertPreferences.enabled', '==', true)
    .where('alertPreferences.categories', 'array-contains', report.category)
    .limit(250)
    .get();

  const dayKey = now.toISOString().slice(0, 10);
  let notifiedCount = 0;

  for (const userDoc of usersSnap.docs) {
    const user = { uid: userDoc.id, ...userDoc.data() } as UserProfile;
    const deliveryDocId = `${report.id}_${user.uid}`;
    const deliveryRef = db.collection('alertDeliveries').doc(deliveryDocId);
    const rateDocRef = db.collection('alertRateLimits').doc(`${user.uid}_${dayKey}`);

    const [deliverySnap, rateSnap] = await Promise.all([
      deliveryRef.get(),
      rateDocRef.get(),
    ]);

    const deliveriesToday = rateSnap.exists
      ? Number(rateSnap.data()?.count ?? 0)
      : 0;

    if (
      !isUserEligibleForAlert(
        user,
        report,
        radiusKm,
        deliveriesToday,
        deliverySnap.exists,
      )
    ) {
      continue;
    }

    await deliveryRef.set({
      reportId: report.id,
      userId: user.uid,
      createdAt: now.toISOString(),
    });

    await rateDocRef.set(
      {
        userId: user.uid,
        dayKey,
        count: deliveriesToday + 1,
        updatedAt: now.toISOString(),
      },
      { merge: true },
    );

    const urgencyPrefix =
      report.reportType === 'stolen' ? 'URGENT STOLEN ALERT' : 'COMMUNITY SIGHTING ALERT';

    await dispatchNotification(db, messaging, {
      userId: user.uid,
      type: 'urgent_alert',
      title: `${urgencyPrefix}: ${report.title}`,
      body: `Near ${report.location.approximateLabel}. ${safeSummary} Open report to submit a sighting safely — do not intervene directly.`,
      reportId: report.id,
      category: report.category,
      urgency: alert.urgency,
      expiresAt,
      fcmToken: user.alertPreferences.fcmToken,
      pushEnabled: user.alertPreferences.pushEnabled,
      linkPath: `/reports/${report.id}?action=sighting`,
    });

    notifiedCount += 1;
  }

  await db.collection('auditLogs').add({
    action: 'alert_dispatched',
    actorId: report.reporterId,
    reportId: report.id,
    reportOwnerId: report.reporterId,
    summary: `Community alert dispatched to ${notifiedCount} opted-in local user(s) within ${radiusKm} km.`,
    createdAt: now.toISOString(),
  });

  return { alert, notifiedCount };
}

export async function closeAlertsForReport(
  db: Firestore,
  reportId: string,
  reason: 'recovered' | 'closed',
): Promise<void> {
  const alertRef = db.collection('communityAlerts').doc(reportId);
  const snap = await alertRef.get();
  if (snap.exists) {
    await alertRef.update({
      status: reason === 'recovered' ? 'closed' : 'expired',
      expiresAt: new Date().toISOString(),
    });
  }
}
