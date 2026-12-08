import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { CATEGORY_DEFINITIONS } from '../../../shared/categories.config.js';
import { approximateCoordinates } from '../../../shared/geo.utils.js';
import {
  createClaimSchema,
  createReportSchema,
  createSightingSchema,
  reportStatusSchema,
} from '../../../shared/reportValidation.schema.js';
import { sanitizeTags } from '../../../shared/tagSanitizer.js';
import type { Report, Sighting } from '../../../shared/types.js';
import { db, messaging } from '../firebaseAdmin.js';
import {
  isAllowedImageMimeType,
  requireAuth,
  type AuthenticatedRequest,
} from '../middleware/auth.middleware.js';
import { createRateLimiter } from '../middleware/rateLimit.middleware.js';
import {
  getPublicVerificationPrompts,
  reviewOwnershipClaim,
  savePrivateVerificationQuestions,
  submitOwnershipClaim,
} from '../services/ownershipVerification.service.js';
import {
  orchestrateNewReport,
  orchestrateSightingSubmission,
  updateReportStatusSafely,
} from '../services/recoveryOrchestrator.service.js';

export function createReportsRouter(): Router {
  const router = Router();
  const writeRateLimit = createRateLimiter({
    windowMs: 60_000,
    maxRequests: 15,
    keyPrefix: 'write',
  });

  router.post(
    '/reports',
    requireAuth,
    writeRateLimit,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const parsed = createReportSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten() });
          return;
        }

        const input = parsed.data;
        const uid = req.user!.uid;
        const reporterName =
          (req.user!.name as string | undefined) ||
          req.user!.email?.split('@')[0] ||
          'Community Member';

        const { tags } = sanitizeTags(input.tags);
        const approxCoords = approximateCoordinates(input.location.lat, input.location.lng);
        const now = new Date().toISOString();
        const reportRef = db.collection('reports').doc();

        const defaultUrgency =
          CATEGORY_DEFINITIONS[input.category].defaultUrgencyByType[input.reportType] ??
          'normal';

        const report: Report = {
          id: reportRef.id,
          reporterId: uid,
          reporterName,
          category: input.category,
          reportType: input.reportType,
          urgency: input.reportType === 'stolen' ? 'critical' : input.urgency || defaultUrgency,
          title: input.title,
          description: input.description,
          tags,
          attributes: input.attributes,
          images: input.images,
          location: {
            ...input.location,
            lat: approxCoords.lat,
            lng: approxCoords.lng,
          },
          incidentAt: input.incidentAt,
          status: 'active',
          hasVerificationQuestions: input.verificationQuestions.length > 0,
          verificationQuestionCount: input.verificationQuestions.length,
          sightingsCount: 0,
          matchesCount: 0,
          createdAt: now,
          updatedAt: now,
        };

        await reportRef.set(report);

        if (input.verificationQuestions.length > 0) {
          await savePrivateVerificationQuestions(
            db,
            report.id,
            uid,
            input.verificationQuestions,
          );
        }

        const orchestration = await orchestrateNewReport(db, messaging, report);

        res.status(201).json({
          report,
          matchesFound: orchestration.matches.length,
          matches: orchestration.matches,
          notifiedAlertUsers: orchestration.notifiedAlertUsers,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to create report';
        res.status(500).json({ error: msg });
      }
    },
  );

  router.patch(
    '/reports/:id/status',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const statusParsed = z.object({ status: reportStatusSchema }).safeParse(req.body);
        if (!statusParsed.success) {
          res.status(400).json({ error: 'Invalid status value' });
          return;
        }

        const isAdmin = req.user?.role === 'admin';
        const updated = await updateReportStatusSafely(
          db,
          String(req.params.id),
          req.user!.uid,
          isAdmin,
          statusParsed.data.status,
        );
        res.json({ report: updated });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Status update failed';
        res.status(400).json({ error: msg });
      }
    },
  );

  router.get('/reports/:id/verification-questions', async (req: Request, res: Response) => {
    try {
      const questions = await getPublicVerificationPrompts(db, String(req.params.id));
      res.json({ questions });
    } catch {
      res.status(500).json({ error: 'Failed to retrieve verification questions' });
    }
  });

  router.post(
    '/reports/:id/sightings',
    requireAuth,
    writeRateLimit,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const parsed = createSightingSchema.safeParse({
          ...req.body,
          reportId: req.params.id,
        });
        if (!parsed.success) {
          res.status(400).json({ error: 'Invalid sighting payload', details: parsed.error.flatten() });
          return;
        }

        const mimeType =
          typeof req.body.mimeType === 'string' ? req.body.mimeType : undefined;
        if (!isAllowedImageMimeType(mimeType)) {
          res.status(400).json({ error: 'Unsupported image MIME type.' });
          return;
        }

        const uid = req.user!.uid;
        const reporterName =
          (req.user!.name as string | undefined) ||
          req.user!.email?.split('@')[0] ||
          'Community Observer';

        const reportId = String(req.params.id);
        const reportSnap = await db.collection('reports').doc(reportId).get();
        if (!reportSnap.exists) {
          res.status(404).json({ error: 'Target report not found' });
          return;
        }
        const parentReport = reportSnap.data() as Report;
        const approx = approximateCoordinates(
          parsed.data.location.lat,
          parsed.data.location.lng,
        );
        const sightingRef = db.collection('sightings').doc();

        const sighting: Sighting = {
          id: sightingRef.id,
          reportId,
          category: parentReport.category,
          reporterId: uid,
          reporterName,
          description: parsed.data.description,
          images: parsed.data.images,
          location: {
            ...parsed.data.location,
            lat: approx.lat,
            lng: approx.lng,
          },
          observedAt: parsed.data.observedAt,
          createdAt: new Date().toISOString(),
        };

        const enriched = await orchestrateSightingSubmission(
          db,
          messaging,
          sighting,
          typeof req.body.imageBase64 === 'string' ? req.body.imageBase64 : undefined,
          mimeType,
        );

        res.status(201).json({ sighting: enriched });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to submit sighting';
        res.status(400).json({ error: msg });
      }
    },
  );

  router.post(
    '/reports/:id/claims',
    requireAuth,
    writeRateLimit,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const parsed = createClaimSchema.safeParse({
          ...req.body,
          reportId: req.params.id,
        });
        if (!parsed.success) {
          res.status(400).json({ error: 'Invalid claim payload', details: parsed.error.flatten() });
          return;
        }

        const uid = req.user!.uid;
        const claimantName =
          (req.user!.name as string | undefined) ||
          req.user!.email?.split('@')[0] ||
          'Claimant';

        const claim = await submitOwnershipClaim(db, messaging, {
          ...parsed.data,
          claimantId: uid,
          claimantName,
        });

        res.status(201).json({ claim });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Claim submission failed';
        res.status(400).json({ error: msg });
      }
    },
  );

  router.patch(
    '/claims/:id/review',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const bodySchema = z.object({
          decision: z.enum(['approved', 'rejected', 'escalated']),
          reviewNotes: z.string().max(1000).optional(),
        });
        const parsed = bodySchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({ error: 'Invalid review decision' });
          return;
        }

        const claim = await reviewOwnershipClaim(db, messaging, {
          claimId: String(req.params.id),
          reviewerId: req.user!.uid,
          isAdmin: req.user?.role === 'admin',
          decision: parsed.data.decision,
          reviewNotes: parsed.data.reviewNotes,
        });
        res.json({ claim });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Claim review failed';
        res.status(400).json({ error: msg });
      }
    },
  );

  return router;
}
