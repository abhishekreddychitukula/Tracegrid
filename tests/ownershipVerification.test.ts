import { describe, expect, it } from 'vitest';
import {
  getPublicVerificationPrompts,
  reviewOwnershipClaim,
  submitOwnershipClaim,
} from '../functions/src/services/ownershipVerification.service';

function createMockFirestore(seed: {
  report?: Record<string, unknown>;
  privateQuestions?: Array<{ id: string; prompt: string; hint?: string; expectedAnswer: string }>;
  claim?: Record<string, unknown>;
}) {
  const auditLogs: Array<Record<string, unknown>> = [];
  const notifications: Array<Record<string, unknown>> = [];
  const writtenClaims: Record<string, Record<string, unknown>> = {};
  const updatedReports: Array<Record<string, unknown>> = [];
  const updatedAlerts: Array<Record<string, unknown>> = [];

  const db = {
    collection: (name: string) => {
      if (name === 'reports') {
        return {
          doc: (id: string) => ({
            id,
            get: async () => ({
              exists: Boolean(seed.report),
              id,
              data: () => seed.report,
            }),
            update: async (patch: Record<string, unknown>) => {
              updatedReports.push({ id, ...patch });
            },
            collection: (sub: string) => {
              if (sub === 'privateVerification') {
                return {
                  doc: () => ({
                    get: async () => ({
                      exists: Boolean(seed.privateQuestions),
                      data: () => ({ questions: seed.privateQuestions ?? [] }),
                    }),
                  }),
                };
              }
              return { doc: () => ({ get: async () => ({ exists: false }) }) };
            },
          }),
        };
      }
      if (name === 'claims') {
        return {
          doc: (id?: string) => {
            const docId = id || 'claim-123';
            return {
              id: docId,
              get: async () => ({
                exists: Boolean(seed.claim),
                id: docId,
                data: () => seed.claim,
              }),
              set: async (data: Record<string, unknown>) => {
                writtenClaims[docId] = data;
              },
              update: async (patch: Record<string, unknown>) => {
                writtenClaims[docId] = { ...(seed.claim ?? {}), ...patch };
              },
            };
          },
        };
      }
      if (name === 'notifications') {
        return {
          doc: () => ({
            id: `notif-${notifications.length + 1}`,
            set: async (data: Record<string, unknown>) => {
              notifications.push(data);
            },
          }),
        };
      }
      if (name === 'users') {
        return {
          doc: () => ({
            get: async () => ({ exists: false, data: () => undefined }),
          }),
        };
      }
      if (name === 'communityAlerts') {
        return {
          doc: (id: string) => ({
            get: async () => ({ exists: true, data: () => ({ status: 'active' }) }),
            update: async (patch: Record<string, unknown>) => {
              updatedAlerts.push({ id, ...patch });
            },
          }),
        };
      }
      if (name === 'auditLogs') {
        return {
          add: async (entry: Record<string, unknown>) => {
            auditLogs.push(entry);
            return { id: `audit-${auditLogs.length}` };
          },
        };
      }
      return { doc: () => ({ get: async () => ({ exists: false }) }) };
    },
  };

  return { db: db as never, auditLogs, notifications, writtenClaims, updatedReports, updatedAlerts };
}

describe('7 & 9. Ownership Verification Security, Access Control & Audit Trail', () => {
  it('strips expectedAnswer when returning verification prompts to claimants', async () => {
    const { db } = createMockFirestore({
      privateQuestions: [
        {
          id: 'q1',
          prompt: 'What is engraved inside the watch clasp?',
          hint: 'Two initials and a year',
          expectedAnswer: 'A.R. 2021',
        },
      ],
    });

    const prompts = await getPublicVerificationPrompts(db, 'rep-1');
    expect(prompts).toHaveLength(1);
    expect(prompts[0].prompt).toBe('What is engraved inside the watch clasp?');
    expect((prompts[0] as unknown as Record<string, unknown>).expectedAnswer).toBeUndefined();
  });

  it('prevents the original reporter from claiming their own report', async () => {
    const { db } = createMockFirestore({
      report: {
        reporterId: 'owner-1',
        title: 'Found Backpack',
        status: 'active',
        category: 'belongings',
      },
    });

    await expect(
      submitOwnershipClaim(db, null, {
        reportId: 'rep-1',
        claimantId: 'owner-1',
        claimantName: 'Owner',
        description: 'My own bag',
        evidenceImages: [],
        discoveryLocation: { lat: 12.97, lng: 77.59, approximateLabel: 'Metro' },
        discoveryTime: '2026-12-08T10:00:00.000Z',
        answers: [],
      }),
    ).rejects.toThrow(/cannot submit a claim on your own report/i);
  });

  it('enforces reviewer authorization and logs immutable audit trail on claim approval', async () => {
    const { db, auditLogs, updatedReports, updatedAlerts } = createMockFirestore({
      claim: {
        id: 'claim-123',
        reportId: 'rep-1',
        reportTitle: 'Found Backpack',
        reportOwnerId: 'owner-1',
        claimantId: 'claimant-2',
        claimantName: 'Maya',
        status: 'pending',
      },
    });

    await expect(
      reviewOwnershipClaim(db, null, {
        claimId: 'claim-123',
        reviewerId: 'intruder-99',
        isAdmin: false,
        decision: 'approved',
      }),
    ).rejects.toThrow(/Only the original reporter/i);

    const reviewed = await reviewOwnershipClaim(db, null, {
      claimId: 'claim-123',
      reviewerId: 'owner-1',
      isAdmin: false,
      decision: 'approved',
      reviewNotes: 'Confirmed hidden zipper item.',
    });

    expect(reviewed.status).toBe('approved');
    expect(updatedReports[0].status).toBe('recovered');
    expect(updatedAlerts[0].status).toBe('closed');
    expect(auditLogs[0].action).toBe('claim_approved');
  });
});
