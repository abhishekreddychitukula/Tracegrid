import crypto from 'node:crypto';
import type { Firestore } from 'firebase-admin/firestore';
import { sanitizeTags } from '../../../shared/tagSanitizer.js';
import type {
  ImageAnalysisResult,
  ImageReferenceType,
  ReportCategory,
} from '../../../shared/types.js';
import { analyzeWithGemini } from './gemini.service.js';

export interface CachedAnalysisRequest {
  category: ReportCategory;
  referenceType: ImageReferenceType;
  imageBase64?: string;
  mimeType?: string;
  userDescription?: string;
}

export function computeAnalysisCacheKey(input: CachedAnalysisRequest): string {
  const hash = crypto.createHash('sha256');
  hash.update(input.category);
  hash.update('|');
  hash.update(input.referenceType);
  hash.update('|');
  hash.update(input.userDescription?.trim().toLowerCase() || '');
  hash.update('|');
  if (input.imageBase64) {
    hash.update(input.imageBase64.replace(/^data:[^;]+;base64,/, ''));
  }
  return hash.digest('hex');
}

export async function analyzeImageCached(
  db: Firestore | null,
  input: CachedAnalysisRequest,
): Promise<ImageAnalysisResult> {
  const cacheKey = computeAnalysisCacheKey(input);

  if (db) {
    try {
      const cachedSnap = await db.collection('imageAnalysisCache').doc(cacheKey).get();
      if (cachedSnap.exists) {
        const data = cachedSnap.data() as ImageAnalysisResult;
        return { ...data, cached: true };
      }
    } catch {
      // Cache lookup failure should not block analysis
    }
  }

  const raw = await analyzeWithGemini(input);
  const { tags } = sanitizeTags(raw.suggestedTags);

  const result: ImageAnalysisResult = {
    category: input.category,
    referenceType: input.referenceType,
    summary: raw.summary,
    attributes: raw.attributes,
    suggestedTags: tags,
    suggestedVerificationQuestions: raw.suggestedVerificationQuestions,
    confidenceNote: raw.confidenceNote,
    cached: false,
    analyzedAt: new Date().toISOString(),
  };

  if (db) {
    try {
      await db.collection('imageAnalysisCache').doc(cacheKey).set(result);
    } catch {
      // Non-fatal if cache write fails
    }
  }

  return result;
}
