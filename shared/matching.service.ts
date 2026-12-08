import {
  CATEGORY_DEFINITIONS,
  areReportTypesCompatible,
} from './categories.config.js';
import { haversineDistanceKm } from './geo.utils.js';
import type {
  ConfidenceBand,
  EvidenceSignal,
  GeoLocation,
  MatchResult,
  Report,
  ReportAttributes,
  ReportCategory,
} from './types.js';

export interface SearchProbe {
  category: ReportCategory;
  reportType?: Report['reportType'];
  description?: string;
  tags?: string[];
  attributes?: ReportAttributes;
  location?: GeoLocation;
  incidentAt?: string;
}

const STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'near',
  'from',
  'that',
  'this',
  'have',
  'been',
  'was',
  'were',
  'into',
  'around',
  'about',
  'lost',
  'found',
  'missing',
  'stolen',
  'sighted',
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length >= 3 && !STOP_WORDS.has(token));
}

function normalizedTextSimilarity(a?: string, b?: string): number {
  if (!a || !b) return 0;
  const cleanA = a.trim().toLowerCase();
  const cleanB = b.trim().toLowerCase();
  if (!cleanA || !cleanB) return 0;
  if (cleanA === cleanB) return 1;
  if (cleanA.includes(cleanB) || cleanB.includes(cleanA)) return 0.85;

  const tokensA = new Set(tokenize(cleanA));
  const tokensB = new Set(tokenize(cleanB));
  if (tokensA.size === 0 || tokensB.size === 0) return 0;

  let intersection = 0;
  for (const t of tokensA) {
    if (tokensB.has(t)) intersection += 1;
  }
  const union = new Set([...tokensA, ...tokensB]).size;
  return union > 0 ? intersection / union : 0;
}

function evaluateLocation(
  locA?: GeoLocation,
  locB?: GeoLocation,
): { points: number; signal?: EvidenceSignal } {
  if (!locA || !locB) return { points: 0 };
  const distanceKm = haversineDistanceKm(locA.lat, locA.lng, locB.lat, locB.lng);

  if (distanceKm <= 2) {
    return {
      points: 16,
      signal: {
        field: 'location',
        kind: 'proximity',
        weight: 16,
        detail: `Very close geographic proximity (${distanceKm} km apart).`,
      },
    };
  }
  if (distanceKm <= 10) {
    return {
      points: 11,
      signal: {
        field: 'location',
        kind: 'proximity',
        weight: 11,
        detail: `Nearby geographic area (${distanceKm} km apart).`,
      },
    };
  }
  if (distanceKm <= 30) {
    return {
      points: 5,
      signal: {
        field: 'location',
        kind: 'proximity',
        weight: 5,
        detail: `Within regional search radius (${distanceKm} km apart).`,
      },
    };
  }
  if (distanceKm > 100) {
    return {
      points: -12,
      signal: {
        field: 'location',
        kind: 'contradiction',
        weight: -12,
        detail: `Far apart geographically (${distanceKm} km apart).`,
      },
    };
  }

  return {
    points: 0,
    signal: {
      field: 'location',
      kind: 'proximity',
      weight: 0,
      detail: `Moderate distance (${distanceKm} km apart).`,
    },
  };
}

function evaluateTemporality(
  timeA?: string,
  timeB?: string,
  enforceOrder = false,
): { points: number; signal?: EvidenceSignal } {
  if (!timeA || !timeB) return { points: 0 };
  const msA = Date.parse(timeA);
  const msB = Date.parse(timeB);
  if (Number.isNaN(msA) || Number.isNaN(msB)) return { points: 0 };

  const diffHours = Math.abs(msB - msA) / (1000 * 60 * 60);

  // When enforceOrder is true, sighting/found time (timeB) should not precede loss time (timeA) by > 1 hour
  if (enforceOrder && msB < msA - 3600 * 1000) {
    return {
      points: -18,
      signal: {
        field: 'timestamp',
        kind: 'contradiction',
        weight: -18,
        detail: 'Observation/recovery timestamp occurs before the reported loss/missing time.',
      },
    };
  }

  if (diffHours <= 24) {
    return {
      points: 10,
      signal: {
        field: 'timestamp',
        kind: 'temporal',
        weight: 10,
        detail: `Close temporal window (${Math.round(diffHours)} hours difference).`,
      },
    };
  }
  if (diffHours <= 24 * 7) {
    return {
      points: 6,
      signal: {
        field: 'timestamp',
        kind: 'temporal',
        weight: 6,
        detail: `Compatible timeframe (${Math.round(diffHours / 24)} days difference).`,
      },
    };
  }
  if (diffHours > 24 * 90) {
    return {
      points: -4,
      signal: {
        field: 'timestamp',
        kind: 'limitation',
        weight: -4,
        detail: `Wide time gap (${Math.round(diffHours / 24)} days apart).`,
      },
    };
  }

  return { points: 2 };
}

export interface ComparisonSubject {
  attributes: ReportAttributes;
  tags: string[];
  text: string;
  location?: GeoLocation;
  timestamp?: string;
}

export interface MatchComparisonInput {
  category: ReportCategory;
  source: ComparisonSubject;
  target: ComparisonSubject;
  enforceChronology?: boolean;
}

function evaluateAttributes(
  category: ReportCategory,
  attrsA: ReportAttributes,
  attrsB: ReportAttributes,
): { points: number; comparedAttributes: number; signals: EvidenceSignal[] } {
  const categoryDef = CATEGORY_DEFINITIONS[category];
  const signals: EvidenceSignal[] = [];
  let points = 0;
  let comparedAttributes = 0;

  for (const fieldCfg of categoryDef.attributeFields) {
    const valA = attrsA[fieldCfg.key]?.trim();
    const valB = attrsB[fieldCfg.key]?.trim();
    if (!valA || !valB) continue;

    comparedAttributes += 1;
    const sim = normalizedTextSimilarity(valA, valB);

    if (sim >= 0.65) {
      const gained = Math.round(fieldCfg.matchWeight * sim);
      points += gained;
      signals.push({
        field: fieldCfg.key,
        kind: 'matched',
        weight: gained,
        detail: `${fieldCfg.label} matches ("${valA}" vs "${valB}").`,
      });
    } else if (sim >= 0.25) {
      const gained = Math.round(fieldCfg.matchWeight * 0.45);
      points += gained;
      signals.push({
        field: fieldCfg.key,
        kind: 'matched',
        weight: gained,
        detail: `${fieldCfg.label} partially overlaps ("${valA}" vs "${valB}").`,
      });
    } else if (fieldCfg.contradictionPenalty > 0) {
      points -= fieldCfg.contradictionPenalty;
      signals.push({
        field: fieldCfg.key,
        kind: 'contradiction',
        weight: -fieldCfg.contradictionPenalty,
        detail: `${fieldCfg.label} conflicts ("${valA}" vs "${valB}").`,
      });
    }
  }

  return { points, comparedAttributes, signals };
}

function evaluateTokenOverlap(
  tagsA: string[],
  tagsB: string[],
  textA: string,
  textB: string,
): { points: number; signals: EvidenceSignal[] } {
  const signals: EvidenceSignal[] = [];
  let points = 0;

  const tagSetA = new Set(tagsA.map((t) => t.toLowerCase()));
  const sharedTags = tagsB
    .map((t) => t.toLowerCase())
    .filter((t) => tagSetA.has(t));
  if (sharedTags.length > 0) {
    const tagPoints = Math.min(14, sharedTags.length * 4);
    points += tagPoints;
    signals.push({
      field: 'tags',
      kind: 'matched',
      weight: tagPoints,
      detail: `Shared tags: ${sharedTags.slice(0, 5).join(', ')}.`,
    });
  }

  const descTokensA = new Set(tokenize(textA));
  const descTokensB = new Set(tokenize(textB));
  const sharedKeywords = [...descTokensA].filter((t) => descTokensB.has(t));
  if (sharedKeywords.length > 0) {
    const descPoints = Math.min(14, sharedKeywords.length * 3);
    points += descPoints;
    signals.push({
      field: 'description',
      kind: 'matched',
      weight: descPoints,
      detail: `Description keywords align (${sharedKeywords.slice(0, 5).join(', ')}).`,
    });
  }

  return { points, signals };
}

function buildExplanationSummary(signals: EvidenceSignal[]): string {
  const positiveDetails = signals
    .filter((s) => s.weight > 0)
    .slice(0, 3)
    .map((s) => s.detail);
  const contradictions = signals.filter((s) => s.kind === 'contradiction');

  const parts: string[] = [
    positiveDetails.length > 0
      ? positiveDetails.join(' ')
      : 'Weak attribute overlap found.',
  ];
  if (contradictions.length > 0) {
    parts.push(
      `Note ${contradictions.length} conflicting signal(s): ${contradictions[0].detail}`,
    );
  }
  return parts.join(' ');
}

function scoreComparison(input: MatchComparisonInput): {
  score: number;
  confidenceBand: ConfidenceBand;
  evidenceSignals: EvidenceSignal[];
  explanation: string;
  limitationNote: string;
} {
  const { category, source, target, enforceChronology = false } = input;
  const attrEval = evaluateAttributes(category, source.attributes, target.attributes);
  const tokenEval = evaluateTokenOverlap(source.tags, target.tags, source.text, target.text);
  const locEval = evaluateLocation(source.location, target.location);
  const timeEval = evaluateTemporality(source.timestamp, target.timestamp, enforceChronology);

  const signals: EvidenceSignal[] = [
    ...attrEval.signals,
    ...tokenEval.signals,
    ...(locEval.signal ? [locEval.signal] : []),
    ...(timeEval.signal ? [timeEval.signal] : []),
  ];

  if (attrEval.comparedAttributes < 2) {
    signals.push({
      field: 'completeness',
      kind: 'limitation',
      weight: 0,
      detail: 'Limited structured attributes provided; verify additional details manually.',
    });
  }

  const rawScore = attrEval.points + tokenEval.points + locEval.points + timeEval.points;
  const clampedScore = Math.max(0, Math.min(100, Math.round(rawScore)));
  const confidenceBand: ConfidenceBand =
    clampedScore >= 70 ? 'high' : clampedScore >= 42 ? 'medium' : 'low';

  return {
    score: clampedScore,
    confidenceBand,
    evidenceSignals: signals,
    explanation: buildExplanationSummary(signals),
    limitationNote:
      'Attribute and visual similarity indicates a candidate lead only, not verified ownership or identity.',
  };
}

/**
 * Compares two reports using category-aware rules. Returns null if reports
 * are from incompatible categories or incompatible report types.
 */
export function compareReports(source: Report, target: Report): MatchResult | null {
  if (source.id === target.id) return null;
  if (source.category !== target.category) return null;
  if (!areReportTypesCompatible(source.category, source.reportType, target.reportType)) {
    return null;
  }
  if (target.status === 'recovered' || target.status === 'closed') {
    return null;
  }

  const isSourceOrigin =
    source.reportType === 'lost' ||
    source.reportType === 'missing' ||
    source.reportType === 'stolen';

  const result = scoreComparison({
    category: source.category,
    source: {
      attributes: source.attributes,
      tags: source.tags,
      text: `${source.title} ${source.description}`,
      location: source.location,
      timestamp: isSourceOrigin ? source.incidentAt : target.incidentAt,
    },
    target: {
      attributes: target.attributes,
      tags: target.tags,
      text: `${target.title} ${target.description}`,
      location: target.location,
      timestamp: isSourceOrigin ? target.incidentAt : source.incidentAt,
    },
    enforceChronology: true,
  });

  return {
    sourceReportId: source.id,
    targetReportId: target.id,
    targetReport: target,
    ...result,
    createdAt: new Date().toISOString(),
  };
}

/**
 * Evaluates a candidate report against an AI Search probe (image + natural language).
 */
export function scoreReportAgainstProbe(
  probe: SearchProbe,
  candidate: Report,
): MatchResult | null {
  if (candidate.category !== probe.category) return null;
  if (candidate.status === 'closed') return null;

  if (
    probe.reportType &&
    !areReportTypesCompatible(probe.category, probe.reportType, candidate.reportType)
  ) {
    return null;
  }

  const result = scoreComparison({
    category: probe.category,
    source: {
      attributes: probe.attributes ?? {},
      tags: probe.tags ?? [],
      text: probe.description ?? '',
      location: probe.location,
      timestamp: probe.incidentAt,
    },
    target: {
      attributes: candidate.attributes,
      tags: candidate.tags,
      text: `${candidate.title} ${candidate.description}`,
      location: candidate.location,
      timestamp: candidate.incidentAt,
    },
    enforceChronology: false,
  });

  return {
    targetReportId: candidate.id,
    targetReport: candidate,
    ...result,
    createdAt: new Date().toISOString(),
  };
}

/**
 * Evaluates a community sighting against the original missing/stolen report.
 */
export function evaluateSightingAgainstReport(
  originalReport: Report,
  sighting: {
    description: string;
    attributes?: ReportAttributes;
    tags?: string[];
    location: GeoLocation;
    observedAt: string;
  },
): Omit<MatchResult, 'targetReportId' | 'createdAt'> {
  return scoreComparison({
    category: originalReport.category,
    source: {
      attributes: originalReport.attributes,
      tags: originalReport.tags,
      text: `${originalReport.title} ${originalReport.description}`,
      location: originalReport.location,
      timestamp: originalReport.incidentAt,
    },
    target: {
      attributes: sighting.attributes ?? {},
      tags: sighting.tags ?? [],
      text: sighting.description,
      location: sighting.location,
      timestamp: sighting.observedAt,
    },
    enforceChronology: true,
  });
}

/**
 * Finds and ranks top candidate matches for a source report from a list of reports.
 */
export function findCandidateMatches(
  source: Report,
  candidates: Report[],
  minScore = 25,
  limit = 10,
): MatchResult[] {
  const matches: MatchResult[] = [];
  for (const candidate of candidates) {
    const match = compareReports(source, candidate);
    if (match && match.score >= minScore) {
      matches.push(match);
    }
  }
  return matches.sort((a, b) => b.score - a.score).slice(0, limit);
}

/**
 * Ranks candidate reports against an AI search probe.
 */
export function rankReportsForAiSearch(
  probe: SearchProbe,
  candidates: Report[],
  minScore = 15,
  limit = 15,
): MatchResult[] {
  const results: MatchResult[] = [];
  for (const candidate of candidates) {
    const match = scoreReportAgainstProbe(probe, candidate);
    if (match && match.score >= minScore) {
      results.push(match);
    }
  }
  return results.sort((a, b) => b.score - a.score).slice(0, limit);
}
