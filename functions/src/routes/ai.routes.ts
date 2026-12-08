import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { rankReportsForAiSearch } from '../../../shared/matching.service.js';
import {
  imageReferenceTypeSchema,
  reportCategorySchema,
} from '../../../shared/reportValidation.schema.js';
import type { Report } from '../../../shared/types.js';
import { adminInitInfo, db } from '../firebaseAdmin.js';
import {
  isAllowedImageMimeType,
  requireAuth,
  type AuthenticatedRequest,
} from '../middleware/auth.middleware.js';
import { createRateLimiter } from '../middleware/rateLimit.middleware.js';
import { GeminiUnavailableError } from '../services/gemini.service.js';
import { analyzeImageCached } from '../services/imageAnalysis.service.js';

const analyzeBodySchema = z.object({
  category: reportCategorySchema,
  referenceType: imageReferenceTypeSchema,
  imageBase64: z.string().max(10_000_000).optional(),
  mimeType: z.string().max(80).optional(),
  userDescription: z.string().max(2000).optional(),
});

const aiSearchBodySchema = z.object({
  category: reportCategorySchema,
  referenceType: imageReferenceTypeSchema.default('actual_photo'),
  imageBase64: z.string().max(10_000_000).optional(),
  mimeType: z.string().max(80).optional(),
  description: z.string().max(2000).optional(),
  city: z.string().trim().min(2, 'Approximate location is required for AI Search').max(120),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  incidentAt: z
    .string()
    .refine((val) => !Number.isNaN(Date.parse(val)), {
      message: 'Valid approximate date and time required',
    })
    .optional(),
});

export function createAiRouter(): Router {
  const router = Router();
  const aiRateLimit = createRateLimiter({
    windowMs: 60_000,
    maxRequests: 20,
    keyPrefix: 'ai',
  });

  router.get('/health', (_req: Request, res: Response) => {
    res.json({
      ok: !adminInitInfo.initError,
      service: 'tracegrid-api',
      projectId: adminInitInfo.projectId || null,
      credentialMode: adminInitInfo.credentialMode,
      initError: adminInitInfo.initError || null,
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      timestamp: new Date().toISOString(),
    });
  });

  router.post(
    '/analyze-image',
    requireAuth,
    aiRateLimit,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const parsed = analyzeBodySchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({ error: 'Invalid analysis request', details: parsed.error.flatten() });
          return;
        }
        if (!isAllowedImageMimeType(parsed.data.mimeType)) {
          res.status(400).json({ error: 'Unsupported image MIME type. Use JPEG, PNG, WebP, or GIF.' });
          return;
        }

        const result = await analyzeImageCached(db, parsed.data);
        res.json(result);
      } catch (err) {
        if (err instanceof GeminiUnavailableError) {
          res.status(err.statusCode).json({ error: err.message });
          return;
        }
        res.status(500).json({ error: 'Failed to analyze image' });
      }
    },
  );

  router.post('/ai-search', aiRateLimit, async (req: Request, res: Response) => {
    try {
      const parsed = aiSearchBodySchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid AI search payload', details: parsed.error.flatten() });
        return;
      }

      const data = parsed.data;
      if (!isAllowedImageMimeType(data.mimeType)) {
        res.status(400).json({ error: 'Unsupported image MIME type. Use JPEG, PNG, WebP, or GIF.' });
        return;
      }
      if (!data.imageBase64 && (!data.description || data.description.trim().length < 3)) {
        res.status(400).json({
          error: 'Supply a reference image/sketch or at least 3 characters of description.',
        });
        return;
      }

      let analysis = null;
      if (data.imageBase64 || (data.description && data.description.trim().length >= 8)) {
        analysis = await analyzeImageCached(db, {
          category: data.category,
          referenceType: data.referenceType,
          imageBase64: data.imageBase64,
          mimeType: data.mimeType,
          userDescription: data.description,
        });
      }

      const candidatesSnap = await db
        .collection('reports')
        .where('category', '==', data.category)
        .where('status', 'in', ['active', 'matched', 'claim_pending'])
        .orderBy('createdAt', 'desc')
        .limit(80)
        .get();

      const candidates = candidatesSnap.docs.map(
        (d) => ({ id: d.id, ...d.data() }) as Report,
      );

      const results = rankReportsForAiSearch(
        {
          category: data.category,
          description: `${data.description ?? ''} ${analysis?.summary ?? ''}`.trim(),
          tags: analysis?.suggestedTags ?? [],
          attributes: analysis?.attributes ?? {},
          location: {
            lat: data.lat,
            lng: data.lng,
            approximateLabel: data.city,
          },
          incidentAt: data.incidentAt,
        },
        candidates,
        10,
        15,
      );

      res.json({
        analysis,
        results,
        evaluatedCount: candidates.length,
      });
    } catch (err) {
      if (err instanceof GeminiUnavailableError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      res.status(500).json({ error: 'AI Search failed' });
    }
  });

  return router;
}
