import type { Firestore } from 'firebase-admin/firestore';
import type { Messaging } from 'firebase-admin/messaging';
import {
  canTransitionStatus,
  isCommunityAlertReport,
} from '../../../shared/categories.config.js';
import {
  evaluateSightingAgainstReport,
  findCandidateMatches,
} from '../../../shared/matching.service.js';
import type {
  MatchResult,
  Report,
  ReportStatus,
  Sighting,
} from '../../../shared/types.js';
import { closeAlertsForReport, dispatchTargetedCommunityAlert } from './alert.service.js';
import { analyzeImageCached } from './imageAnalysis.service.js';
import { dispatchNotification } from './notification.service.js';

export async function orchestrateNewReport(
  db: Firestore,
  messaging: Messaging | null,
  report: Report,
): Promise<{
  matches: MatchResult[];
  notifiedAlertUsers: number;
}> {
  // 1. Query compatible active reports in the same category (bounded index query, no full-DB scan)
  const candidatesSnap = await db
    .collection('reports')
    .where('category', '==', report.category)
    .where('status', 'in', ['active', 'matched'])
    .orderBy('createdAt', 'desc')
    .limit(60)
    .get();

  const candidates = candidatesSnap.docs.map(
    (doc) => ({ id: doc.id, ...doc.data() }) as Report,
  );

  const matches = findCandidateMatches(report, candidates, 30, 8);

  if (matches.length > 0) {
    const batch = db.batch();
    for (const match of matches) {
      const pairKey = [report.id, match.targetReportId].sort().join('_');
      const matchRef = db.collection('matches').doc(pairKey);
      batch.set(matchRef, {
        id: pairKey,
        reportIds: [report.id, match.targetReportId],
        category: report.category,
        sourceReportId: report.id,
        targetReportId: match.targetReportId,
        score: match.score,
        confidenceBand: match.confidenceBand,
        explanation: match.explanation,
        evidenceSignals: match.evidenceSignals,
        limitationNote: match.limitationNote,
        createdAt: match.createdAt,
      });
    }
    await batch.commit();

    await db.collection('reports').doc(report.id).update({
      matchesCount: matches.length,
      status: report.status === 'active' ? 'matched' : report.status,
      updatedAt: new Date().toISOString(),
    });

    // Privately notify owners of top candidate matches (max 3 to prevent spam)
    for (const topMatch of matches.slice(0, 3)) {
      const target = topMatch.targetReport;
      if (!target || target.reporterId === report.reporterId) continue;

      const userSnap = await db.collection('users').doc(target.reporterId).get();
      const prefs = userSnap.data()?.alertPreferences;

      await dispatchNotification(db, messaging, {
        userId: target.reporterId,
        type: 'match_found',
        title: `Potential Match (${topMatch.confidenceBand.toUpperCase()}): "${target.title}"`,
        body: `A newly submitted ${report.category} report scored ${topMatch.score}/100. ${topMatch.explanation}`,
        reportId: target.id,
        category: report.category,
        urgency: topMatch.score >= 70 ? 'high' : 'normal',
        fcmToken: prefs?.fcmToken,
        pushEnabled: prefs?.pushEnabled,
        linkPath: `/reports/${target.id}`,
      });
    }
  }

  // 2. Targeted community alert for missing/stolen vehicles & missing pets ONLY
  let notifiedAlertUsers = 0;
  if (isCommunityAlertReport(report.category, report.reportType)) {
    const alertResult = await dispatchTargetedCommunityAlert(db, messaging, report);
    notifiedAlertUsers = alertResult.notifiedCount;
  }

  return { matches, notifiedAlertUsers };
}

export async function orchestrateSightingSubmission(
  db: Firestore,
  messaging: Messaging | null,
  sighting: Sighting,
  imageBase64?: string,
  mimeType?: string,
): Promise<Sighting> {
  const reportRef = db.collection('reports').doc(sighting.reportId);
  const reportSnap = await reportRef.get();
  if (!reportSnap.exists) {
    throw new Error('Parent report not found');
  }
  const report = { id: reportSnap.id, ...reportSnap.data() } as Report;

  let aiAttributes = sighting.aiAttributes;
  let aiSummary = sighting.aiSummary;

  if ((imageBase64 && mimeType) || sighting.description.length >= 15) {
    try {
      const analysis = await analyzeImageCached(db, {
        category: report.category,
        referenceType: sighting.images[0]?.referenceType ?? 'actual_photo',
        imageBase64,
        mimeType,
        userDescription: sighting.description,
      });
      aiAttributes = analysis.attributes;
      aiSummary = analysis.summary;
    } catch {
      // Sighting must still succeed even if Gemini API is unavailable
    }
  }

  const evaluation = evaluateSightingAgainstReport(report, {
    description: `${sighting.description} ${aiSummary ?? ''}`.trim(),
    attributes: aiAttributes,
    location: sighting.location,
    observedAt: sighting.observedAt,
  });

  const enrichedSighting: Sighting = {
    ...sighting,
    aiAttributes,
    aiSummary,
    matchScore: evaluation.score,
    matchExplanation: evaluation.explanation,
    evidenceSignals: evaluation.evidenceSignals,
  };

  await db.collection('sightings').doc(sighting.id).set(enrichedSighting);

  const nextStatus: ReportStatus =
    evaluation.score >= 45 && report.status === 'active'
      ? 'matched'
      : report.status;

  await reportRef.update({
    sightingsCount: (report.sightingsCount ?? 0) + 1,
    status: nextStatus,
    updatedAt: new Date().toISOString(),
  });

  if (report.reporterId !== sighting.reporterId) {
    const ownerSnap = await db.collection('users').doc(report.reporterId).get();
    const ownerPrefs = ownerSnap.data()?.alertPreferences;

    await dispatchNotification(db, messaging, {
      userId: report.reporterId,
      type: 'sighting_received',
      title: `New Community Sighting on "${report.title}"`,
      body: `Observed near ${sighting.location.approximateLabel} (Match score ${evaluation.score}/100). ${evaluation.explanation}`,
      reportId: report.id,
      sightingId: sighting.id,
      category: report.category,
      urgency: evaluation.score >= 55 ? 'high' : 'normal',
      fcmToken: ownerPrefs?.fcmToken,
      pushEnabled: ownerPrefs?.pushEnabled,
      linkPath: `/reports/${report.id}`,
    });
  }

  return enrichedSighting;
}

export async function updateReportStatusSafely(
  db: Firestore,
  reportId: string,
  actorId: string,
  isAdmin: boolean,
  nextStatus: ReportStatus,
): Promise<Report> {
  const reportRef = db.collection('reports').doc(reportId);
  const snap = await reportRef.get();
  if (!snap.exists) throw new Error('Report not found');

  const report = { id: snap.id, ...snap.data() } as Report;
  if (report.reporterId !== actorId && !isAdmin) {
    throw new Error('Not authorized to update this report status');
  }
  if (!canTransitionStatus(report.status, nextStatus)) {
    throw new Error(`Invalid status transition from ${report.status} to ${nextStatus}`);
  }

  const now = new Date().toISOString();
  await reportRef.update({ status: nextStatus, updatedAt: now });

  if (nextStatus === 'recovered' || nextStatus === 'closed') {
    await closeAlertsForReport(db, reportId, nextStatus);
  }

  await db.collection('auditLogs').add({
    action: 'report_status_changed',
    actorId,
    reportId,
    reportOwnerId: report.reporterId,
    summary: `Report status transitioned from ${report.status} to ${nextStatus}.`,
    createdAt: now,
  });

  return { ...report, status: nextStatus, updatedAt: now };
}
