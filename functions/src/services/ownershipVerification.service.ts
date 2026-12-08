import type { Firestore } from 'firebase-admin/firestore';
import type { Messaging } from 'firebase-admin/messaging';
import {
  canTransitionStatus,
} from '../../../shared/categories.config.js';
import type {
  Claim,
  ClaimAnswer,
  ClaimStatus,
  GeoLocation,
  Report,
  ReportImage,
  VerificationQuestion,
  VerificationQuestionWithAnswer,
} from '../../../shared/types.js';
import { closeAlertsForReport } from './alert.service.js';
import { evaluateClaimConsistencyWithGemini } from './gemini.service.js';
import { dispatchNotification } from './notification.service.js';

export async function savePrivateVerificationQuestions(
  db: Firestore,
  reportId: string,
  ownerId: string,
  questions: VerificationQuestionWithAnswer[],
): Promise<void> {
  await db
    .collection('reports')
    .doc(reportId)
    .collection('privateVerification')
    .doc('ownerQuestions')
    .set({
      ownerId,
      questions,
      updatedAt: new Date().toISOString(),
    });

  await db.collection('auditLogs').add({
    action: 'verification_questions_saved',
    actorId: ownerId,
    reportId,
    reportOwnerId: ownerId,
    summary: `Saved ${questions.length} private ownership verification question(s).`,
    createdAt: new Date().toISOString(),
  });
}

/**
 * Returns ONLY question prompts (id, prompt, hint) to claimants.
 * Never returns expectedAnswer.
 */
export async function getPublicVerificationPrompts(
  db: Firestore,
  reportId: string,
): Promise<VerificationQuestion[]> {
  const snap = await db
    .collection('reports')
    .doc(reportId)
    .collection('privateVerification')
    .doc('ownerQuestions')
    .get();

  if (!snap.exists) return [];
  const data = snap.data() as { questions?: VerificationQuestionWithAnswer[] };
  return (data.questions ?? []).map(({ id, prompt, hint }) => ({
    id,
    prompt,
    hint,
  }));
}

export async function submitOwnershipClaim(
  db: Firestore,
  messaging: Messaging | null,
  input: {
    reportId: string;
    claimantId: string;
    claimantName: string;
    description: string;
    evidenceImages: ReportImage[];
    discoveryLocation: GeoLocation;
    discoveryTime: string;
    answers: ClaimAnswer[];
  },
): Promise<Claim> {
  const reportRef = db.collection('reports').doc(input.reportId);
  const reportSnap = await reportRef.get();
  if (!reportSnap.exists) {
    throw new Error('Report not found');
  }
  const report = { id: reportSnap.id, ...reportSnap.data() } as Report;

  if (report.reporterId === input.claimantId) {
    throw new Error('You cannot submit a claim on your own report');
  }

  const privateSnap = await reportRef
    .collection('privateVerification')
    .doc('ownerQuestions')
    .get();
  const privateQuestions = privateSnap.exists
    ? ((privateSnap.data() as { questions?: VerificationQuestionWithAnswer[] })
        .questions ?? [])
    : [];

  let aiConsistencyNote: string | undefined;
  if (privateQuestions.length > 0 && input.answers.length > 0) {
    aiConsistencyNote = await evaluateClaimConsistencyWithGemini(
      privateQuestions,
      input.answers,
    );
  }

  const now = new Date().toISOString();
  const claimRef = db.collection('claims').doc();
  const claim: Claim = {
    id: claimRef.id,
    reportId: report.id,
    reportTitle: report.title,
    reportOwnerId: report.reporterId,
    claimantId: input.claimantId,
    claimantName: input.claimantName,
    description: input.description,
    evidenceImages: input.evidenceImages,
    discoveryLocation: input.discoveryLocation,
    discoveryTime: input.discoveryTime,
    answers: input.answers,
    aiConsistencyNote,
    status: 'pending',
    createdAt: now,
    updatedAt: now,
  };

  await claimRef.set(claim);

  if (canTransitionStatus(report.status, 'claim_pending')) {
    await reportRef.update({
      status: 'claim_pending',
      updatedAt: now,
    });
  }

  const ownerDoc = await db.collection('users').doc(report.reporterId).get();
  const ownerPrefs = ownerDoc.data()?.alertPreferences;

  await dispatchNotification(db, messaging, {
    userId: report.reporterId,
    type: 'claim_submitted',
    title: `New Claim / Recovery Request on "${report.title}"`,
    body: `${input.claimantName} submitted a claim with verification details. Review answers before confirming recovery.`,
    reportId: report.id,
    claimId: claim.id,
    category: report.category,
    urgency: 'high',
    fcmToken: ownerPrefs?.fcmToken,
    pushEnabled: ownerPrefs?.pushEnabled,
    linkPath: `/my-reports`,
  });

  await db.collection('auditLogs').add({
    action: 'claim_submitted',
    actorId: input.claimantId,
    reportId: report.id,
    reportOwnerId: report.reporterId,
    targetId: claim.id,
    summary: `Claim submitted by ${input.claimantName} with ${input.answers.length} verification answer(s).`,
    createdAt: now,
  });

  return claim;
}

export async function reviewOwnershipClaim(
  db: Firestore,
  messaging: Messaging | null,
  input: {
    claimId: string;
    reviewerId: string;
    isAdmin: boolean;
    decision: Extract<ClaimStatus, 'approved' | 'rejected' | 'escalated'>;
    reviewNotes?: string;
  },
): Promise<Claim> {
  const claimRef = db.collection('claims').doc(input.claimId);
  const claimSnap = await claimRef.get();
  if (!claimSnap.exists) {
    throw new Error('Claim not found');
  }
  const claim = { id: claimSnap.id, ...claimSnap.data() } as Claim;

  if (claim.reportOwnerId !== input.reviewerId && !input.isAdmin) {
    throw new Error('Only the original reporter or a moderator can review this claim');
  }

  const now = new Date().toISOString();
  await claimRef.update({
    status: input.decision,
    reviewNotes: input.reviewNotes ?? '',
    updatedAt: now,
  });

  const reportRef = db.collection('reports').doc(claim.reportId);
  if (input.decision === 'approved') {
    await reportRef.update({ status: 'recovered', updatedAt: now });
    await closeAlertsForReport(db, claim.reportId, 'recovered');
  } else if (input.decision === 'rejected') {
    await reportRef.update({ status: 'active', updatedAt: now });
  }

  const claimantDoc = await db.collection('users').doc(claim.claimantId).get();
  const claimantPrefs = claimantDoc.data()?.alertPreferences;

  const statusText =
    input.decision === 'approved'
      ? 'approved — coordinate safe handoff'
      : input.decision === 'escalated'
        ? 'escalated for moderator review'
        : 'declined by the reporter';

  await dispatchNotification(db, messaging, {
    userId: claim.claimantId,
    type: 'claim_updated',
    title: `Claim Update: "${claim.reportTitle}"`,
    body: `Your claim was ${statusText}.${input.reviewNotes ? ` Note: ${input.reviewNotes}` : ''}`,
    reportId: claim.reportId,
    claimId: claim.id,
    urgency: input.decision === 'approved' ? 'high' : 'normal',
    fcmToken: claimantPrefs?.fcmToken,
    pushEnabled: claimantPrefs?.pushEnabled,
    linkPath: `/reports/${claim.reportId}`,
  });

  const auditAction =
    input.decision === 'approved'
      ? 'claim_approved'
      : input.decision === 'escalated'
        ? 'claim_escalated'
        : 'claim_rejected';

  await db.collection('auditLogs').add({
    action: auditAction,
    actorId: input.reviewerId,
    reportId: claim.reportId,
    reportOwnerId: claim.reportOwnerId,
    targetId: claim.id,
    summary: `Claim ${input.decision} by ${input.reviewerId}.`,
    createdAt: now,
  });

  return {
    ...claim,
    status: input.decision,
    reviewNotes: input.reviewNotes ?? '',
    updatedAt: now,
  };
}
