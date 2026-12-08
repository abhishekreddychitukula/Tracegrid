import { z } from 'zod';
import {
  CATEGORY_DEFINITIONS,
  isValidReportTypeForCategory,
} from './categories.config.js';
import type { ReportCategory, ReportType } from './types.js';

export const reportCategorySchema = z.enum(['belongings', 'vehicles', 'pets']);
export const reportTypeSchema = z.enum(['lost', 'found', 'missing', 'stolen', 'sighted']);
export const urgencySchema = z.enum(['normal', 'high', 'critical']);
export const reportStatusSchema = z.enum([
  'active',
  'matched',
  'claim_pending',
  'recovered',
  'closed',
]);
export const imageReferenceTypeSchema = z.enum([
  'actual_photo',
  'ai_generated',
  'rough_sketch',
]);

export const reportImageSchema = z.object({
  url: z.string().min(1, 'Image URL is required'),
  storagePath: z.string().optional(),
  referenceType: imageReferenceTypeSchema,
  sha256: z.string().optional(),
  caption: z.string().max(160).optional(),
});

export const geoLocationSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  approximateLabel: z
    .string()
    .trim()
    .min(2, 'Please provide an approximate neighborhood or landmark')
    .max(120),
  radiusKm: z.number().min(0.2).max(100).optional(),
  city: z.string().max(80).optional(),
});

export const verificationQuestionInputSchema = z.object({
  id: z.string().min(1),
  prompt: z.string().trim().min(5, 'Question must be at least 5 characters').max(200),
  hint: z.string().trim().max(120).optional(),
  expectedAnswer: z
    .string()
    .trim()
    .min(1, 'Expected answer is required for private verification')
    .max(200),
});

export const createReportSchema = z
  .object({
    category: reportCategorySchema,
    reportType: reportTypeSchema,
    urgency: urgencySchema,
    title: z.string().trim().min(4, 'Title must be at least 4 characters').max(120),
    description: z
      .string()
      .trim()
      .min(10, 'Description must be at least 10 characters')
      .max(4000),
    tags: z.array(z.string().trim().min(1).max(32)).max(12).default([]),
    attributes: z.record(z.string().max(200).optional()).default({}),
    images: z.array(reportImageSchema).max(6).default([]),
    location: geoLocationSchema,
    incidentAt: z.string().refine((val) => !Number.isNaN(Date.parse(val)), {
      message: 'Valid date and time required',
    }),
    verificationQuestions: z.array(verificationQuestionInputSchema).max(5).default([]),
  })
  .superRefine((data, ctx) => {
    if (
      !isValidReportTypeForCategory(
        data.category as ReportCategory,
        data.reportType as ReportType,
      )
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['reportType'],
        message: `Report type "${data.reportType}" is not valid for category "${data.category}"`,
      });
    }

    if (
      (data.reportType === 'found' || data.reportType === 'sighted') &&
      data.verificationQuestions.length > 0
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['verificationQuestions'],
        message: 'Verification questions apply only to lost, missing, or stolen reports',
      });
    }

    const catDef = CATEGORY_DEFINITIONS[data.category as ReportCategory];
    for (const field of catDef.attributeFields) {
      if (field.required) {
        const val = data.attributes?.[field.key]?.trim();
        if (!val) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['attributes', field.key],
            message: `${field.label} is required`,
          });
        }
      }
    }
  });

export const createSightingSchema = z.object({
  reportId: z.string().min(1),
  description: z
    .string()
    .trim()
    .min(5, 'Please describe what you observed')
    .max(2000),
  images: z.array(reportImageSchema).max(4).default([]),
  location: geoLocationSchema,
  observedAt: z.string().refine((val) => !Number.isNaN(Date.parse(val)), {
    message: 'Valid observation time required',
  }),
});

export const createClaimSchema = z.object({
  reportId: z.string().min(1),
  description: z
    .string()
    .trim()
    .min(10, 'Please explain why this belongs to you or how you found it')
    .max(2000),
  evidenceImages: z.array(reportImageSchema).max(4).default([]),
  discoveryLocation: geoLocationSchema,
  discoveryTime: z.string().refine((val) => !Number.isNaN(Date.parse(val)), {
    message: 'Valid discovery or loss time required',
  }),
  answers: z
    .array(
      z.object({
        questionId: z.string().min(1),
        prompt: z.string().min(1),
        answer: z.string().trim().min(1, 'Answer is required').max(300),
      }),
    )
    .default([]),
});

export const alertPreferencesSchema = z.object({
  enabled: z.boolean(),
  categories: z.array(reportCategorySchema),
  centerLat: z.number().min(-90).max(90),
  centerLng: z.number().min(-180).max(180),
  locationLabel: z.string().trim().min(2).max(120),
  radiusKm: z.number().min(1).max(100),
  pushEnabled: z.boolean(),
  fcmToken: z.string().optional(),
  maxAlertsPerDay: z.number().int().min(1).max(50),
});

export const imageAnalysisResponseSchema = z.object({
  summary: z.string().min(5).max(500),
  attributes: z.record(z.string().optional()),
  suggestedTags: z.array(z.string()).max(12),
  suggestedVerificationQuestions: z.array(z.string()).max(5).default([]),
  confidenceNote: z.string().min(3).max(300),
});
