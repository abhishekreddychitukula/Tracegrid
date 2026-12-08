// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import type { Firestore } from 'firebase-admin/firestore';
import type { Messaging } from 'firebase-admin/messaging';
import type { Report, Sighting } from '../shared/types';
import { dispatchNotification } from '../functions/src/services/notification.service';
import {
  orchestrateNewReport,
  orchestrateSightingSubmission,
} from '../functions/src/services/recoveryOrchestrator.service';

vi.mock('../functions/src/services/imageAnalysis.service', () => ({
  analyzeImageCached: vi.fn(async () => {
    throw new Error('Gemini unavailable in test');
  }),
}));

function createOrchestratorDb(seed: {
  reports?: Report[];
  users?: Array<Record<string, unknown>>;
}) {
  const reportsMap = new Map<string, Report>(
    (seed.reports ?? []).map((r) => [r.id, { ...r }]),
  );
  const usersMap = new Map<string, Record<string, unknown>>(
    (seed.users ?? []).map((u) => [String(u.uid), { ...u }]),
  );
  const matches: Array<Record<string, unknown>> = [];
  const notifications: Array<Record<string, unknown>> = [];
  const communityAlerts: Array<Record<string, unknown>> = [];
  const sightings: Array<Record<string, unknown>> = [];
  const auditLogs: Array<Record<string, unknown>> = [];

  const makeQueryChain = (docsList: Array<{ id: string; data: () => unknown }>) => ({
    where: () => makeQueryChain(docsList),
    orderBy: () => makeQueryChain(docsList),
    limit: () => ({
      get: async () => ({ docs: docsList, empty: docsList.length === 0 }),
    }),
    get: async () => ({ docs: docsList, empty: docsList.length === 0 }),
  });

  const db = {
    collection: (name: string) => {
      if (name === 'reports') {
        return {
          where: (field: string, _op: string, val: unknown) => {
            const filtered = Array.from(reportsMap.values())
              .filter((r) => (r as unknown as Record<string, unknown>)[field] === val)
              .map((r) => ({ id: r.id, data: () => r }));
            return makeQueryChain(filtered);
          },
          doc: (id: string) => ({
            id,
            get: async () => {
              const found = reportsMap.get(id);
              return { exists: Boolean(found), id, data: () => found };
            },
            update: async (patch: Record<string, unknown>) => {
              const found = reportsMap.get(id);
              if (found) {
                reportsMap.set(id, { ...found, ...patch } as Report);
              }
            },
          }),
        };
      }

      if (name === 'users') {
        return {
          where: () =>
            makeQueryChain(
              Array.from(usersMap.entries()).map(([id, data]) => ({
                id,
                data: () => data,
              })),
            ),
          doc: (id: string) => ({
            id,
            get: async () => {
              const u = usersMap.get(id);
              return { exists: Boolean(u), id, data: () => u };
            },
            set: async (patch: Record<string, unknown>) => {
              const prev = usersMap.get(id) ?? {};
              usersMap.set(id, { ...prev, ...patch });
            },
          }),
        };
      }

      if (name === 'notifications') {
        return {
          where: () => makeQueryChain([]),
          doc: () => {
            const id = `notif_${notifications.length + 1}`;
            return {
              id,
              set: async (data: Record<string, unknown>) => {
                notifications.push(data);
              },
            };
          },
        };
      }

      if (name === 'communityAlerts') {
        return {
          doc: () => {
            const id = `alert_${communityAlerts.length + 1}`;
            return {
              id,
              set: async (data: Record<string, unknown>) => {
                communityAlerts.push(data);
              },
            };
          },
        };
      }

      if (name === 'sightings') {
        return {
          doc: (id: string) => ({
            id,
            set: async (data: Record<string, unknown>) => {
              sightings.push(data);
            },
          }),
        };
      }

      if (name === 'matches') {
        return {
          doc: (id: string) => ({ id }),
        };
      }

      if (name === 'alertDeliveries' || name === 'alertRateLimits') {
        return {
          doc: (id: string) => ({
            id,
            get: async () => ({ exists: false, data: () => ({}) }),
            set: async () => undefined,
          }),
        };
      }

      if (name === 'auditLogs') {
        return {
          add: async (entry: Record<string, unknown>) => {
            auditLogs.push(entry);
            return { id: `audit_${auditLogs.length}` };
          },
        };
      }

      return { doc: () => ({ id: 'x' }) };
    },
    batch: () => ({
      set: (_ref: unknown, data: Record<string, unknown>) => {
        matches.push(data);
      },
      commit: async () => undefined,
    }),
  } as unknown as Firestore;

  return {
    db,
    matches,
    notifications,
    communityAlerts,
    sightings,
    auditLogs,
    reportsMap,
    usersMap,
  };
}

describe('Recovery Orchestrator & Notification Service', () => {
  const baseLocation = {
    lat: 12.9716,
    lng: 77.5946,
    approximateLabel: 'Indiranagar',
    radiusKm: 10,
  };

  it('matches lost & found belongings privately without broadcasting a community alert', async () => {
    const existingFound: Report = {
      id: 'rep-found',
      reporterId: 'finder-1',
      reporterName: 'Riya',
      category: 'belongings',
      reportType: 'found',
      urgency: 'normal',
      title: 'Found Navy Backpack near Metro',
      description: 'Found a navy canvas backpack with yellow zipper.',
      tags: ['navy', 'backpack'],
      attributes: { objectType: 'Backpack', primaryColor: 'Navy' },
      images: [],
      location: baseLocation,
      incidentAt: '2026-12-08T10:00:00.000Z',
      status: 'active',
      hasVerificationQuestions: true,
      verificationQuestionCount: 1,
      sightingsCount: 0,
      matchesCount: 0,
      createdAt: '2026-12-08T10:05:00.000Z',
      updatedAt: '2026-12-08T10:05:00.000Z',
    };

    const incomingLost: Report = {
      ...existingFound,
      id: 'rep-lost',
      reporterId: 'owner-1',
      reporterName: 'Sam',
      reportType: 'lost',
      title: 'Lost Navy Canvas Backpack',
    };

    const store = createOrchestratorDb({
      reports: [existingFound, incomingLost],
      users: [{ uid: 'finder-1', alertPreferences: { enabled: true } }],
    });

    const result = await orchestrateNewReport(store.db, null, incomingLost);

    expect(result.matches.length).toBeGreaterThan(0);
    expect(result.notifiedAlertUsers).toBe(0);
    expect(store.communityAlerts).toHaveLength(0);
    expect(store.notifications.some((n) => n.type === 'match_found')).toBe(true);
    expect(store.reportsMap.get('rep-lost')?.status).toBe('matched');
  });

  it('dispatches targeted community alerts for stolen vehicles to opted-in nearby users', async () => {
    const stolenVehicle: Report = {
      id: 'rep-veh',
      reporterId: 'owner-1',
      reporterName: 'Sam',
      category: 'vehicles',
      reportType: 'stolen',
      urgency: 'critical',
      title: 'Matte Grey Yamaha MT-07',
      description: 'Stolen motorcycle near Indiranagar metro station.',
      tags: ['yamaha', 'motorcycle'],
      attributes: { vehicleType: 'Motorcycle', make: 'Yamaha', colour: 'Matte Grey' },
      images: [],
      location: baseLocation,
      incidentAt: '2026-12-08T11:00:00.000Z',
      status: 'active',
      hasVerificationQuestions: false,
      verificationQuestionCount: 0,
      sightingsCount: 0,
      matchesCount: 0,
      createdAt: '2026-12-08T11:05:00.000Z',
      updatedAt: '2026-12-08T11:05:00.000Z',
    };

    const store = createOrchestratorDb({
      reports: [stolenVehicle],
      users: [
        {
          uid: 'neighbor-1',
          alertPreferences: {
            enabled: true,
            categories: ['vehicles', 'pets'],
            centerLat: 12.972,
            centerLng: 77.595,
            locationLabel: 'Indiranagar',
            radiusKm: 10,
            pushEnabled: false,
            maxAlertsPerDay: 10,
          },
        },
      ],
    });

    const result = await orchestrateNewReport(store.db, null, stolenVehicle);

    expect(result.notifiedAlertUsers).toBe(1);
    expect(store.communityAlerts).toHaveLength(1);
    expect(store.notifications[0].type).toBe('urgent_alert');
  });

  it('scores sightings even if Gemini fails and updates parent report state', async () => {
    const parentReport: Report = {
      id: 'rep-pet',
      reporterId: 'owner-2',
      reporterName: 'Meera',
      category: 'pets',
      reportType: 'missing',
      urgency: 'high',
      title: 'Missing Golden Retriever',
      description: 'Golden retriever with blue nylon collar near Indiranagar park.',
      tags: ['golden', 'retriever', 'blue-collar'],
      attributes: { species: 'Dog', primaryColor: 'Golden' },
      images: [],
      location: baseLocation,
      incidentAt: '2026-12-08T09:00:00.000Z',
      status: 'active',
      hasVerificationQuestions: false,
      verificationQuestionCount: 0,
      sightingsCount: 0,
      matchesCount: 0,
      createdAt: '2026-12-08T09:10:00.000Z',
      updatedAt: '2026-12-08T09:10:00.000Z',
    };

    const sighting: Sighting = {
      id: 'sight-1',
      reportId: 'rep-pet',
      category: 'pets',
      reporterId: 'observer-1',
      reporterName: 'Kiran',
      description: 'Spotted a golden retriever wearing a blue nylon collar heading east.',
      aiAttributes: { species: 'Dog', primaryColor: 'Golden' },
      images: [],
      location: { lat: 12.972, lng: 77.596, approximateLabel: 'Indiranagar Park' },
      observedAt: '2026-12-08T10:30:00.000Z',
      createdAt: '2026-12-08T10:35:00.000Z',
    };

    const store = createOrchestratorDb({
      reports: [parentReport],
      users: [{ uid: 'owner-2', alertPreferences: { enabled: true } }],
    });

    const saved = await orchestrateSightingSubmission(store.db, null, sighting);

    expect(saved.matchScore).toBeGreaterThanOrEqual(45);
    expect(store.sightings).toHaveLength(1);
    expect(store.reportsMap.get('rep-pet')?.sightingsCount).toBe(1);
    expect(store.reportsMap.get('rep-pet')?.status).toBe('matched');
    expect(store.notifications.some((n) => n.type === 'sighting_received')).toBe(true);
  });

  it('clears stale FCM tokens when Firebase Messaging reports unregistered device', async () => {
    const store = createOrchestratorDb({
      users: [
        {
          uid: 'user-stale',
          alertPreferences: { pushEnabled: true, fcmToken: 'old-token' },
        },
      ],
    });

    const messaging = {
      send: vi.fn(async () => {
        const err = new Error('Token unregistered') as Error & { code?: string };
        err.code = 'messaging/registration-token-not-registered';
        throw err;
      }),
    } as unknown as Messaging;

    await dispatchNotification(store.db, messaging, {
      userId: 'user-stale',
      type: 'system',
      title: 'Test Alert',
      body: 'Body',
      pushEnabled: true,
      fcmToken: 'old-token',
    });

    const updatedUser = store.usersMap.get('user-stale') as {
      alertPreferences?: { pushEnabled: boolean; fcmToken: string };
    };
    expect(updatedUser.alertPreferences?.pushEnabled).toBe(false);
    expect(updatedUser.alertPreferences?.fcmToken).toBe('');
  });
});
