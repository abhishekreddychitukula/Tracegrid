import { describe, expect, it, vi } from 'vitest';
import { analyzeImageCached, computeAnalysisCacheKey } from '../functions/src/services/imageAnalysis.service';

describe('2b. Image Analysis Caching & Key Determinism', () => {
  it('computes identical SHA-256 cache keys for identical image + category + referenceType', () => {
    const key1 = computeAnalysisCacheKey({
      category: 'belongings',
      referenceType: 'rough_sketch',
      imageBase64: 'data:image/png;base64,AAA111',
      userDescription: 'Backpack',
    });
    const key2 = computeAnalysisCacheKey({
      category: 'belongings',
      referenceType: 'rough_sketch',
      imageBase64: 'AAA111',
      userDescription: 'backpack',
    });
    const key3 = computeAnalysisCacheKey({
      category: 'pets',
      referenceType: 'rough_sketch',
      imageBase64: 'AAA111',
      userDescription: 'backpack',
    });

    expect(key1).toBe(key2);
    expect(key1).not.toBe(key3);
  });

  it('returns cached Gemini analysis without calling external API when cache hits', async () => {
    const cachedDoc = {
      category: 'belongings',
      referenceType: 'actual_photo',
      summary: 'Navy backpack cached summary',
      attributes: { objectType: 'Backpack', colour: 'Navy' },
      suggestedTags: ['backpack'],
      suggestedVerificationQuestions: [],
      confidenceNote: 'Cached.',
      analyzedAt: '2026-12-08T10:00:00.000Z',
    };

    const mockDb = {
      collection: vi.fn().mockReturnValue({
        doc: vi.fn().mockReturnValue({
          get: vi.fn().mockResolvedValue({
            exists: true,
            data: () => cachedDoc,
          }),
        }),
      }),
    };

    const res = await analyzeImageCached(mockDb as never, {
      category: 'belongings',
      referenceType: 'actual_photo',
      imageBase64: 'ABC',
    });

    expect(res.cached).toBe(true);
    expect(res.summary).toBe('Navy backpack cached summary');
  });
});
