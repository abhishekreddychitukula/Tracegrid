import { describe, expect, it } from 'vitest';
import { createReportSchema, imageAnalysisResponseSchema } from '../shared/reportValidation.schema';
import { sanitizeTag, sanitizeTags, containsPrivateIdentifier } from '../shared/tagSanitizer';
import { canTransitionStatus, isCommunityAlertReport, isValidReportTypeForCategory } from '../shared/categories.config';

describe('1. Report Creation & Category-Aware Validation', () => {
  const basePayload = {
    urgency: 'normal' as const,
    title: 'Navy Canvas Backpack',
    description: 'Lost near Indiranagar metro station with yellow zipper pull.',
    tags: ['backpack', 'navy'],
    attributes: { objectType: 'Backpack', colour: 'Navy Blue' },
    images: [{ url: 'https://example.com/bag.jpg', referenceType: 'actual_photo' as const }],
    location: { lat: 12.9716, lng: 77.5946, approximateLabel: 'Indiranagar Metro' },
    incidentAt: '2026-12-08T10:00:00.000Z',
    verificationQuestions: [
      {
        id: 'q1',
        prompt: 'What is inside the hidden front pocket?',
        expectedAnswer: 'Silver USB drive',
      },
    ],
  };

  it('accepts valid lost belonging report with private verification questions', () => {
    const res = createReportSchema.safeParse({
      ...basePayload,
      category: 'belongings',
      reportType: 'lost',
    });
    expect(res.success).toBe(true);
  });

  it('rejects invalid category + reportType combinations (e.g. stolen belonging or found pet)', () => {
    const stolenBag = createReportSchema.safeParse({
      ...basePayload,
      category: 'belongings',
      reportType: 'stolen',
    });
    expect(stolenBag.success).toBe(false);

    const foundPet = createReportSchema.safeParse({
      ...basePayload,
      category: 'pets',
      reportType: 'found',
      verificationQuestions: [],
    });
    expect(foundPet.success).toBe(false);
    expect(isValidReportTypeForCategory('vehicles', 'stolen')).toBe(true);
    expect(isValidReportTypeForCategory('pets', 'stolen')).toBe(false);
  });

  it('rejects verification questions on found or sighted reports', () => {
    const res = createReportSchema.safeParse({
      ...basePayload,
      category: 'belongings',
      reportType: 'found',
    });
    expect(res.success).toBe(false);
  });

  it('rejects reports missing mandatory category attributes (e.g. colour, objectType, species)', () => {
    const missingColour = createReportSchema.safeParse({
      ...basePayload,
      category: 'belongings',
      reportType: 'lost',
      attributes: { objectType: 'Backpack' },
    });
    expect(missingColour.success).toBe(false);

    const missingVehicleMake = createReportSchema.safeParse({
      ...basePayload,
      category: 'vehicles',
      reportType: 'stolen',
      attributes: { vehicleType: 'Motorcycle', colour: 'Black' },
    });
    expect(missingVehicleMake.success).toBe(false);

    const validVehicle = createReportSchema.safeParse({
      ...basePayload,
      category: 'vehicles',
      reportType: 'stolen',
      attributes: { vehicleType: 'Motorcycle', make: 'Yamaha', colour: 'Black' },
    });
    expect(validVehicle.success).toBe(true);
  });
});

describe('2. Image Analysis Response Validation', () => {
  it('validates structured Gemini JSON output schema', () => {
    const valid = imageAnalysisResponseSchema.safeParse({
      summary: 'A navy blue canvas backpack with a yellow zipper pull.',
      attributes: {
        objectType: 'Backpack',
        colour: 'Navy Blue',
        distinctiveFeatures: 'Yellow zipper pull',
      },
      suggestedTags: ['backpack', 'navy-blue', 'yellow-zipper'],
      suggestedVerificationQuestions: ['What brand is the laptop sleeve inside?'],
      confidenceNote: 'Interpreted from rough sketch; exact brand logo unclear.',
    });
    expect(valid.success).toBe(true);
  });

  it('rejects incomplete Gemini payload missing required fields', () => {
    const invalid = imageAnalysisResponseSchema.safeParse({
      summary: 'Hi',
      attributes: {},
    });
    expect(invalid.success).toBe(false);
  });
});

describe('3. Tag Generation & Private Identifier Sanitization', () => {
  it('detects and strips license plates, phone numbers, and emails from public tags', () => {
    expect(containsPrivateIdentifier('KA01AB1234')).toBe(true);
    expect(containsPrivateIdentifier('owner@example.com')).toBe(true);
    expect(containsPrivateIdentifier('+91 9876543210')).toBe(true);

    expect(sanitizeTag('KA01AB1234')).toBeNull();
    expect(sanitizeTag('owner@example.com')).toBeNull();
    expect(sanitizeTag('  Yellow Zipper! ')).toBe('yellow-zipper');

    const { tags, removedCount } = sanitizeTags([
      'Yamaha MT07',
      'KA01AB1234',
      '9876543210',
      'Matte Grey',
      'matte grey',
    ]);
    expect(tags).toEqual(['yamaha-mt07', 'matte-grey']);
    expect(removedCount).toBe(2);
  });
});

describe('10. Recovery Status Transitions & Community Alert Eligibility', () => {
  it('allows valid recovery transitions and blocks invalid reverse jumps from closed/recovered', () => {
    expect(canTransitionStatus('active', 'matched')).toBe(true);
    expect(canTransitionStatus('claim_pending', 'recovered')).toBe(true);
    expect(canTransitionStatus('recovered', 'active')).toBe(false);
    expect(canTransitionStatus('recovered', 'closed')).toBe(true);
  });

  it('triggers community alerts ONLY for missing/stolen vehicles and missing pets', () => {
    expect(isCommunityAlertReport('vehicles', 'stolen')).toBe(true);
    expect(isCommunityAlertReport('vehicles', 'missing')).toBe(true);
    expect(isCommunityAlertReport('vehicles', 'sighted')).toBe(false);
    expect(isCommunityAlertReport('pets', 'missing')).toBe(true);
    expect(isCommunityAlertReport('pets', 'sighted')).toBe(false);
    expect(isCommunityAlertReport('belongings', 'lost')).toBe(false);
    expect(isCommunityAlertReport('belongings', 'found')).toBe(false);
  });
});
