import { describe, expect, it } from 'vitest';
import {
  compareReports,
  evaluateSightingAgainstReport,
  findCandidateMatches,
  rankReportsForAiSearch,
} from '../shared/matching.service';
import type { Report } from '../shared/types';

function makeReport(overrides: Partial<Report>): Report {
  return {
    id: 'r-default',
    reporterId: 'u1',
    reporterName: 'User One',
    category: 'belongings',
    reportType: 'lost',
    urgency: 'normal',
    title: 'Lost Backpack',
    description: 'Navy canvas backpack with yellow zipper pull near Metro',
    tags: ['backpack', 'navy', 'yellow-zipper'],
    attributes: {
      objectType: 'Backpack',
      colour: 'Navy Blue',
      brand: 'North Face',
      distinctiveFeatures: 'Yellow zipper pull',
    },
    images: [],
    location: { lat: 12.9716, lng: 77.5946, approximateLabel: 'Indiranagar' },
    incidentAt: '2026-12-08T08:00:00.000Z',
    status: 'active',
    hasVerificationQuestions: false,
    verificationQuestionCount: 0,
    sightingsCount: 0,
    matchesCount: 0,
    createdAt: '2026-12-08T08:05:00.000Z',
    updatedAt: '2026-12-08T08:05:00.000Z',
    ...overrides,
  };
}

describe('4 & 5. Category-Aware Matching & Contradictory Attribute Detection', () => {
  it('matches compatible lost and found belongings with high score and explainable evidence', () => {
    const lostBag = makeReport({ id: 'lost-bag', reportType: 'lost' });
    const foundBag = makeReport({
      id: 'found-bag',
      reporterId: 'u2',
      reportType: 'found',
      title: 'Found Navy North Face Backpack',
      location: { lat: 12.974, lng: 77.596, approximateLabel: 'Indiranagar 100ft Rd' },
      incidentAt: '2026-12-08T10:00:00.000Z',
    });

    const match = compareReports(lostBag, foundBag);
    expect(match).not.toBeNull();
    expect(match!.score).toBeGreaterThanOrEqual(70);
    expect(match!.confidenceBand).toBe('high');
    expect(match!.evidenceSignals.some((s) => s.kind === 'matched')).toBe(true);
    expect(match!.evidenceSignals.some((s) => s.kind === 'proximity')).toBe(true);
    expect(match!.limitationNote).toContain('not verified ownership');
  });

  it('returns null for incompatible categories or same report types (lost vs lost)', () => {
    const lostBag = makeReport({ id: 'r1', category: 'belongings', reportType: 'lost' });
    const otherLostBag = makeReport({ id: 'r2', category: 'belongings', reportType: 'lost' });
    const lostDog = makeReport({ id: 'r3', category: 'pets', reportType: 'missing' });

    expect(compareReports(lostBag, otherLostBag)).toBeNull();
    expect(compareReports(lostBag, lostDog)).toBeNull();
  });

  it('penalises contradictory attributes (e.g. Cat vs Dog or Scooter vs Motorcycle)', () => {
    const missingDog = makeReport({
      id: 'pet-1',
      category: 'pets',
      reportType: 'missing',
      title: 'Missing Golden Retriever',
      description: 'Friendly golden dog wearing blue collar',
      tags: ['dog', 'golden', 'blue-collar'],
      attributes: { species: 'Dog', colour: 'Golden', size: 'Large' },
    });

    const sightedCat = makeReport({
      id: 'pet-2',
      category: 'pets',
      reportType: 'sighted',
      title: 'Sighted Orange Tabby Cat',
      description: 'Small cat near park',
      tags: ['cat', 'orange'],
      attributes: { species: 'Cat', colour: 'Orange', size: 'Small' },
      incidentAt: '2026-12-08T11:00:00.000Z',
    });

    const match = compareReports(missingDog, sightedCat);
    expect(match).not.toBeNull();
    expect(match!.score).toBeLessThan(25);
    expect(match!.evidenceSignals.some((s) => s.kind === 'contradiction')).toBe(true);
  });

  it('penalises sightings timestamped before the reported loss/theft', () => {
    const stolenMoto = makeReport({
      id: 'veh-1',
      category: 'vehicles',
      reportType: 'stolen',
      title: 'Stolen Yamaha MT-07',
      description: 'Matte grey motorcycle with cracked left mirror',
      attributes: { vehicleType: 'Motorcycle', make: 'Yamaha', model: 'MT-07', colour: 'Grey' },
      incidentAt: '2026-12-08T12:00:00.000Z',
    });

    const evalBefore = evaluateSightingAgainstReport(stolenMoto, {
      description: 'Saw grey Yamaha MT-07',
      attributes: { vehicleType: 'Motorcycle', make: 'Yamaha', model: 'MT-07', colour: 'Grey' },
      location: { lat: 12.972, lng: 77.595, approximateLabel: 'MG Road' },
      observedAt: '2026-12-08T06:00:00.000Z',
    });

    const evalAfter = evaluateSightingAgainstReport(stolenMoto, {
      description: 'Saw grey Yamaha MT-07',
      attributes: { vehicleType: 'Motorcycle', make: 'Yamaha', model: 'MT-07', colour: 'Grey' },
      location: { lat: 12.972, lng: 77.595, approximateLabel: 'MG Road' },
      observedAt: '2026-12-08T13:30:00.000Z',
    });

    expect(evalBefore.evidenceSignals.some((s) => s.field === 'timestamp' && s.kind === 'contradiction')).toBe(true);
    expect(evalAfter.score).toBeGreaterThan(evalBefore.score);
  });

  it('ranks candidate reports accurately in AI Search probes', () => {
    const candidates: Report[] = [
      makeReport({
        id: 'wallet',
        reportType: 'found',
        title: 'Found Brown Leather Wallet',
        attributes: { objectType: 'Wallet', colour: 'Brown', brand: 'Bellroy' },
        tags: ['wallet', 'leather'],
      }),
      makeReport({
        id: 'bag-match',
        reportType: 'found',
        title: 'Found Navy Backpack',
        attributes: { objectType: 'Backpack', colour: 'Navy Blue', brand: 'North Face' },
        tags: ['backpack', 'navy'],
      }),
    ];

    const ranked = rankReportsForAiSearch(
      {
        category: 'belongings',
        description: 'Lost navy backpack',
        attributes: { objectType: 'Backpack', colour: 'Navy Blue' },
        tags: ['backpack'],
      },
      candidates,
    );

    expect(ranked[0].targetReportId).toBe('bag-match');
    expect(ranked[0].score).toBeGreaterThan(ranked[1]?.score ?? 0);
    expect(findCandidateMatches(makeReport({ id: 'src', reportType: 'lost' }), candidates).length).toBe(1);
  });
});
