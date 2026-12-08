import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  startAfter,
  updateDoc,
  where,
  type DocumentSnapshot,
  type QueryConstraint,
} from 'firebase/firestore';
import { db } from '@/config/firebase';
import type {
  AlertPreferences,
  AuditLog,
  Claim,
  CommunityAlert,
  MatchResult,
  NotificationItem,
  Report,
  ReportCategory,
  ReportStatus,
  ReportType,
  Sighting,
  UserProfile,
} from '@shared/types';

export const DEFAULT_ALERT_PREFERENCES: AlertPreferences = {
  enabled: true,
  categories: ['vehicles', 'pets'],
  centerLat: 12.9716,
  centerLng: 77.5946,
  locationLabel: 'Bengaluru Central',
  radiusKm: 15,
  pushEnabled: false,
  maxAlertsPerDay: 12,
};

export async function ensureUserProfile(user: {
  uid: string;
  email: string | null;
  displayName: string | null;
}): Promise<UserProfile | null> {
  if (!db) return null;
  const userRef = doc(db, 'users', user.uid);
  const snap = await getDoc(userRef);
  if (snap.exists()) {
    return { uid: snap.id, ...snap.data() } as UserProfile;
  }

  const now = new Date().toISOString();
  const profile: UserProfile = {
    uid: user.uid,
    email: user.email || '',
    displayName: user.displayName || user.email?.split('@')[0] || 'Community Member',
    role: 'member',
    alertPreferences: DEFAULT_ALERT_PREFERENCES,
    createdAt: now,
    updatedAt: now,
  };
  await setDoc(userRef, profile);
  return profile;
}

export async function updateAlertPreferences(
  uid: string,
  prefs: AlertPreferences,
): Promise<void> {
  if (!db) throw new Error('Firestore is not configured.');
  const cleanPrefs: AlertPreferences = {
    enabled: prefs.enabled,
    categories: prefs.categories,
    centerLat: prefs.centerLat,
    centerLng: prefs.centerLng,
    locationLabel: prefs.locationLabel,
    radiusKm: prefs.radiusKm,
    pushEnabled: prefs.pushEnabled,
    maxAlertsPerDay: prefs.maxAlertsPerDay,
    ...(prefs.fcmToken ? { fcmToken: prefs.fcmToken } : {}),
  };
  await setDoc(
    doc(db, 'users', uid),
    {
      uid,
      alertPreferences: cleanPrefs,
      updatedAt: new Date().toISOString(),
    },
    { merge: true },
  );
}

export interface ReportFilterOptions {
  category?: ReportCategory | 'all';
  reportType?: ReportType | 'all';
  status?: ReportStatus | 'all';
  sortBy?: 'newest' | 'oldest' | 'urgency';
  pageSize?: number;
  cursor?: DocumentSnapshot | null;
}

export async function fetchReportsPage(
  filters: ReportFilterOptions = {},
): Promise<{
  reports: Report[];
  lastDoc: DocumentSnapshot | null;
  hasMore: boolean;
}> {
  if (!db) return { reports: [], lastDoc: null, hasMore: false };

  const constraints: QueryConstraint[] = [];
  if (filters.category && filters.category !== 'all') {
    constraints.push(where('category', '==', filters.category));
  }
  if (filters.reportType && filters.reportType !== 'all') {
    constraints.push(where('reportType', '==', filters.reportType));
  }
  if (filters.status && filters.status !== 'all') {
    constraints.push(where('status', '==', filters.status));
  }

  constraints.push(
    orderBy('createdAt', filters.sortBy === 'oldest' ? 'asc' : 'desc'),
  );

  const pageSize = filters.pageSize ?? 12;
  if (filters.cursor) {
    constraints.push(startAfter(filters.cursor));
  }
  constraints.push(limit(pageSize + 1));

  const q = query(collection(db, 'reports'), ...constraints);
  const snap = await getDocs(q);
  const docs = snap.docs;
  const hasMore = docs.length > pageSize;
  const sliced = hasMore ? docs.slice(0, pageSize) : docs;

  let reports = sliced.map((d) => ({ id: d.id, ...d.data() }) as Report);
  if (filters.sortBy === 'urgency') {
    const rank = { critical: 3, high: 2, normal: 1 };
    reports = [...reports].sort((a, b) => rank[b.urgency] - rank[a.urgency]);
  }

  return {
    reports,
    lastDoc: sliced.length > 0 ? sliced[sliced.length - 1] : null,
    hasMore,
  };
}

export async function fetchReportById(reportId: string): Promise<Report | null> {
  if (!db) return null;
  const snap = await getDoc(doc(db, 'reports', reportId));
  if (!snap.exists()) return null;
  return { id: snap.id, ...snap.data() } as Report;
}

export async function fetchSightingsForReport(
  reportId: string,
): Promise<Sighting[]> {
  if (!db) return [];
  const q = query(
    collection(db, 'sightings'),
    where('reportId', '==', reportId),
    orderBy('observedAt', 'desc'),
    limit(40),
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Sighting);
}

export async function fetchRecentSightings(maxCount = 10): Promise<Sighting[]> {
  if (!db) return [];
  const q = query(
    collection(db, 'sightings'),
    orderBy('createdAt', 'desc'),
    limit(maxCount),
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Sighting);
}

export async function fetchMatchesForReport(
  reportId: string,
): Promise<MatchResult[]> {
  if (!db) return [];
  const q = query(
    collection(db, 'matches'),
    where('reportIds', 'array-contains', reportId),
    limit(20),
  );
  const snap = await getDocs(q);
  const results = await Promise.all(
    snap.docs.map(async (d) => {
      const raw = d.data() as MatchResult & { reportIds?: string[] };
      const otherId =
        raw.sourceReportId === reportId ? raw.targetReportId : raw.sourceReportId;
      const targetReport = otherId ? await fetchReportById(otherId) : null;
      return {
        ...raw,
        id: d.id,
        targetReportId: otherId || raw.targetReportId,
        targetReport: targetReport ?? undefined,
      };
    }),
  );
  return results.sort((a, b) => b.score - a.score);
}

export async function fetchMyReports(uid: string): Promise<Report[]> {
  if (!db) return [];
  const q = query(
    collection(db, 'reports'),
    where('reporterId', '==', uid),
    orderBy('createdAt', 'desc'),
    limit(50),
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Report);
}

export async function fetchIncomingClaims(ownerUid: string): Promise<Claim[]> {
  if (!db) return [];
  const q = query(
    collection(db, 'claims'),
    where('reportOwnerId', '==', ownerUid),
    orderBy('createdAt', 'desc'),
    limit(40),
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Claim);
}

export async function fetchSubmittedClaims(claimantUid: string): Promise<Claim[]> {
  if (!db) return [];
  const q = query(
    collection(db, 'claims'),
    where('claimantId', '==', claimantUid),
    orderBy('createdAt', 'desc'),
    limit(40),
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Claim);
}

export async function fetchUserNotifications(
  uid: string,
): Promise<NotificationItem[]> {
  if (!db) return [];
  const q = query(
    collection(db, 'notifications'),
    where('userId', '==', uid),
    orderBy('createdAt', 'desc'),
    limit(50),
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as NotificationItem);
}

export async function markNotificationAsRead(
  notificationId: string,
): Promise<void> {
  if (!db) return;
  await updateDoc(doc(db, 'notifications', notificationId), {
    read: true,
    readAt: new Date().toISOString(),
  });
}

export async function fetchActiveCommunityAlerts(): Promise<CommunityAlert[]> {
  if (!db) return [];
  const q = query(
    collection(db, 'communityAlerts'),
    where('status', '==', 'active'),
    orderBy('createdAt', 'desc'),
    limit(20),
  );
  const snap = await getDocs(q);
  const nowIso = new Date().toISOString();
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }) as CommunityAlert)
    .filter((a) => a.expiresAt > nowIso);
}

export async function fetchAuditLogsForReport(
  reportId: string,
): Promise<AuditLog[]> {
  if (!db) return [];
  const q = query(
    collection(db, 'auditLogs'),
    where('reportId', '==', reportId),
    orderBy('createdAt', 'desc'),
    limit(30),
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as AuditLog);
}
