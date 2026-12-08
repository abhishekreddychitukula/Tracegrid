// @vitest-environment node
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const { state, mockAuth, mockDb } = vi.hoisted(() => {
  const hoistedState = {
    reports: new Map<string, Record<string, unknown>>(),
    privateQuestions: new Map<string, Array<Record<string, unknown>>>(),
    auditLogs: [] as Array<Record<string, unknown>>,
  };

  const hoistedAuth = {
    verifyIdToken: vi.fn(async (token: string) => {
      if (token === 'valid-token') {
        return { uid: 'user-1', email: 'alex@example.com', name: 'Alex' };
      }
      throw new Error('Invalid token');
    }),
  };

  const hoistedDb = {
    collection: (name: string) => {
      if (name === 'reports') {
        return {
          where: () => ({
            where: () => ({
              orderBy: () => ({
                limit: () => ({
                  get: async () => ({
                    docs: Array.from(hoistedState.reports.entries()).map(([id, data]) => ({
                      id,
                      data: () => data,
                    })),
                  }),
                }),
              }),
            }),
          }),
          doc: (id?: string) => {
            const docId = id ?? `rep_${hoistedState.reports.size + 1}`;
            return {
              id: docId,
              get: async () => {
                const data = hoistedState.reports.get(docId);
                return {
                  exists: Boolean(data),
                  id: docId,
                  data: () => data,
                };
              },
              set: async (data: Record<string, unknown>) => {
                hoistedState.reports.set(docId, data);
              },
              update: async (patch: Record<string, unknown>) => {
                const existing = hoistedState.reports.get(docId) ?? {};
                hoistedState.reports.set(docId, { ...existing, ...patch });
              },
              collection: (sub: string) => {
                if (sub === 'privateVerification') {
                  return {
                    doc: () => ({
                      get: async () => {
                        const questions = hoistedState.privateQuestions.get(docId);
                        return {
                          exists: Boolean(questions),
                          data: () => ({ questions: questions ?? [] }),
                        };
                      },
                      set: async (payload: { questions?: Array<Record<string, unknown>> }) => {
                        hoistedState.privateQuestions.set(docId, payload.questions ?? []);
                      },
                    }),
                  };
                }
                return { doc: () => ({ get: async () => ({ exists: false }) }) };
              },
            };
          },
        };
      }

      if (name === 'auditLogs') {
        return {
          add: async (entry: Record<string, unknown>) => {
            hoistedState.auditLogs.push(entry);
            return { id: `audit_${hoistedState.auditLogs.length}` };
          },
        };
      }

      if (name === 'communityAlerts') {
        return {
          doc: (id?: string) => ({
            id: id ?? 'alert_1',
            get: async () => ({ exists: false, data: () => ({}) }),
            update: async () => undefined,
          }),
          where: () => ({
            where: () => ({
              get: async () => ({ empty: true, docs: [] }),
            }),
          }),
        };
      }

      return {
        doc: (id?: string) => ({
          id: id ?? 'doc_1',
          get: async () => ({ exists: false, data: () => ({}) }),
          set: async () => undefined,
          update: async () => undefined,
        }),
        where: () => ({
          where: () => ({
            limit: () => ({
              get: async () => ({ docs: [] }),
            }),
          }),
        }),
      };
    },
    batch: () => ({
      set: () => undefined,
      update: () => undefined,
      commit: async () => undefined,
    }),
  };

  return { state: hoistedState, mockAuth: hoistedAuth, mockDb: hoistedDb };
});

vi.mock('../functions/src/firebaseAdmin', () => ({
  adminInitInfo: {
    projectId: 'tracegrid-test',
    credentialMode: 'adc',
    initError: null,
  },
  db: mockDb,
  auth: mockAuth,
  messaging: null,
}));

vi.mock('../functions/src/services/imageAnalysis.service', () => ({
  analyzeImageCached: vi.fn(async () => ({
    category: 'belongings',
    attributes: { objectType: 'Backpack', primaryColor: 'Navy' },
    suggestedTags: ['navy', 'backpack'],
    summary: 'Navy canvas backpack.',
    suggestedVerificationQuestions: ['What badge is on the front?'],
    confidenceNote: 'Estimated from image.',
    cached: false,
  })),
}));

import { createApp } from '../functions/src/app';
import { createRateLimiter } from '../functions/src/middleware/rateLimit.middleware';

describe('API Routes, Security Headers & Rate Limiting', () => {
  let server: http.Server;
  let baseUrl = '';

  beforeAll(async () => {
    const app = createApp();
    server = http.createServer(app);
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  beforeEach(() => {
    state.reports.clear();
    state.privateQuestions.clear();
    state.auditLogs.length = 0;
  });

  it('serves /api/health with security headers', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    const body = (await res.json()) as { ok: boolean; service: string };

    expect(res.status).toBe(200);
    expect(body.ok).toBe(true);
    expect(body.service).toBe('tracegrid-api');
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('x-frame-options')).toBe('DENY');
    expect(res.headers.get('referrer-policy')).toBe('strict-origin-when-cross-origin');
  });

  it('rejects unauthenticated requests to protected routes with 401', async () => {
    const res = await fetch(`${baseUrl}/api/analyze-image`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        category: 'belongings',
        referenceType: 'actual_photo',
      }),
    });

    expect(res.status).toBe(401);
  });

  it('rejects unsupported MIME types such as image/svg+xml on /api/analyze-image', async () => {
    const res = await fetch(`${baseUrl}/api/analyze-image`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer valid-token',
      },
      body: JSON.stringify({
        category: 'belongings',
        referenceType: 'actual_photo',
        mimeType: 'image/svg+xml',
      }),
    });

    expect(res.status).toBe(400);
    const body = (await res.json()) as { error: string };
    expect(body.error).toMatch(/Unsupported image MIME type/i);
  });

  it('rejects mismatched category/reportType on POST /api/reports with 400', async () => {
    const res = await fetch(`${baseUrl}/api/reports`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer valid-token',
      },
      body: JSON.stringify({
        category: 'pets',
        reportType: 'stolen',
        urgency: 'high',
        title: 'Lost Golden Retriever',
        description: 'Seen near Indiranagar Metro wearing a blue collar.',
        tags: ['dog'],
        attributes: { species: 'Dog', primaryColor: 'Golden' },
        images: [],
        location: { lat: 12.9716, lng: 77.5946, approximateLabel: 'Indiranagar' },
        incidentAt: '2026-12-08T10:00:00.000Z',
        verificationQuestions: [],
      }),
    });

    expect(res.status).toBe(400);
  });

  it('creates a report, strips expectedAnswer from verification prompts, and transitions status', async () => {
    const createRes = await fetch(`${baseUrl}/api/reports`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer valid-token',
      },
      body: JSON.stringify({
        category: 'belongings',
        reportType: 'lost',
        urgency: 'normal',
        title: 'Navy Canvas Backpack',
        description: 'Left on metro bench near Indiranagar station.',
        tags: ['navy', 'backpack'],
        attributes: { objectType: 'Backpack', colour: 'Navy' },
        images: [],
        location: { lat: 12.9716, lng: 77.5946, approximateLabel: 'Indiranagar' },
        incidentAt: '2026-12-08T10:00:00.000Z',
        verificationQuestions: [
          {
            id: 'q1',
            prompt: 'What keychain is clipped to the zip?',
            expectedAnswer: 'Blue mountain carabiner',
          },
        ],
      }),
    });

    expect(createRes.status).toBe(201);
    const created = (await createRes.json()) as { report: { id: string } };
    expect(created.report.id).toBeTruthy();

    const promptsRes = await fetch(
      `${baseUrl}/api/reports/${created.report.id}/verification-questions`,
    );
    expect(promptsRes.status).toBe(200);
    const promptsJson = (await promptsRes.json()) as {
      questions: Array<Record<string, unknown>>;
    };
    expect(promptsJson.questions).toHaveLength(1);
    expect(promptsJson.questions[0].prompt).toBe('What keychain is clipped to the zip?');
    expect(promptsJson.questions[0].expectedAnswer).toBeUndefined();

    const statusRes = await fetch(
      `${baseUrl}/api/reports/${created.report.id}/status`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer valid-token',
        },
        body: JSON.stringify({ status: 'recovered' }),
      },
    );
    expect(statusRes.status).toBe(200);
    const statusJson = (await statusRes.json()) as { report: { status: string } };
    expect(statusJson.report.status).toBe('recovered');
  });

  it('enforces sliding-window 429 rate limits with Retry-After header', async () => {
    const limitedApp = express();
    limitedApp.use(
      createRateLimiter({ windowMs: 60_000, maxRequests: 2, keyPrefix: 'rl-test' }),
    );
    limitedApp.get('/ping', (_req, res) => res.json({ ok: true }));

    const srv = http.createServer(limitedApp);
    await new Promise<void>((resolve) => srv.listen(0, '127.0.0.1', () => resolve()));
    const { port } = srv.address() as AddressInfo;

    try {
      const r1 = await fetch(`http://127.0.0.1:${port}/ping`);
      const r2 = await fetch(`http://127.0.0.1:${port}/ping`);
      const r3 = await fetch(`http://127.0.0.1:${port}/ping`);

      expect(r1.status).toBe(200);
      expect(r2.status).toBe(200);
      expect(r3.status).toBe(429);
      expect(r3.headers.get('retry-after')).toBeTruthy();
    } finally {
      await new Promise<void>((resolve) => srv.close(() => resolve()));
    }
  });
});
