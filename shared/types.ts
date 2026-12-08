export type ReportCategory = 'belongings' | 'vehicles' | 'pets';

export type BelongingsReportType = 'lost' | 'found';
export type VehiclesReportType = 'missing' | 'stolen' | 'sighted';
export type PetsReportType = 'missing' | 'sighted';
export type ReportType = BelongingsReportType | VehiclesReportType | PetsReportType;

export type UrgencyLevel = 'normal' | 'high' | 'critical';

export type ReportStatus =
  | 'active'
  | 'matched'
  | 'claim_pending'
  | 'recovered'
  | 'closed';

export type ImageReferenceType =
  | 'actual_photo'
  | 'ai_generated'
  | 'rough_sketch';

export interface ReportImage {
  url: string;
  storagePath?: string;
  referenceType: ImageReferenceType;
  sha256?: string;
  caption?: string;
}

export interface GeoLocation {
  lat: number;
  lng: number;
  approximateLabel: string;
  radiusKm?: number;
  city?: string;
}

export interface BelongingsAttributes {
  objectType?: string;
  colour?: string;
  brand?: string;
  shape?: string;
  distinctiveFeatures?: string;
  material?: string;
}

export interface VehiclesAttributes {
  vehicleType?: string;
  make?: string;
  model?: string;
  colour?: string;
  year?: string;
  visibleIdentifyingCharacteristics?: string;
}

export interface PetsAttributes {
  species?: string;
  breedIfIdentifiable?: string;
  colour?: string;
  size?: string;
  distinctiveMarkings?: string;
  collarDescription?: string;
}

export type ReportAttributes = Record<string, string | undefined>;

export interface VerificationQuestion {
  id: string;
  prompt: string;
  hint?: string;
}

export interface VerificationQuestionWithAnswer extends VerificationQuestion {
  expectedAnswer: string;
}

export interface ImageAnalysisResult {
  category: ReportCategory;
  referenceType: ImageReferenceType;
  summary: string;
  attributes: ReportAttributes;
  suggestedTags: string[];
  suggestedVerificationQuestions: string[];
  confidenceNote: string;
  cached?: boolean;
  analyzedAt: string;
}

export interface Report {
  id: string;
  reporterId: string;
  reporterName: string;
  category: ReportCategory;
  reportType: ReportType;
  urgency: UrgencyLevel;
  title: string;
  description: string;
  tags: string[];
  attributes: ReportAttributes;
  images: ReportImage[];
  location: GeoLocation;
  incidentAt: string;
  status: ReportStatus;
  hasVerificationQuestions: boolean;
  verificationQuestionCount: number;
  sightingsCount: number;
  matchesCount: number;
  aiSummary?: string;
  createdAt: string;
  updatedAt: string;
}

export interface EvidenceSignal {
  field: string;
  kind: 'matched' | 'contradiction' | 'proximity' | 'temporal' | 'limitation';
  weight: number;
  detail: string;
}

export type ConfidenceBand = 'high' | 'medium' | 'low';

export interface MatchResult {
  id?: string;
  sourceReportId?: string;
  targetReportId: string;
  targetReport?: Report;
  score: number;
  confidenceBand: ConfidenceBand;
  explanation: string;
  evidenceSignals: EvidenceSignal[];
  limitationNote: string;
  createdAt: string;
}

export interface Sighting {
  id: string;
  reportId: string;
  category: ReportCategory;
  reporterId: string;
  reporterName: string;
  description: string;
  images: ReportImage[];
  location: GeoLocation;
  observedAt: string;
  aiAttributes?: ReportAttributes;
  aiSummary?: string;
  matchScore?: number;
  matchExplanation?: string;
  evidenceSignals?: EvidenceSignal[];
  createdAt: string;
}

export type ClaimStatus = 'pending' | 'approved' | 'rejected' | 'escalated';

export interface ClaimAnswer {
  questionId: string;
  prompt: string;
  answer: string;
}

export interface Claim {
  id: string;
  reportId: string;
  reportTitle: string;
  reportOwnerId: string;
  claimantId: string;
  claimantName: string;
  description: string;
  evidenceImages: ReportImage[];
  discoveryLocation: GeoLocation;
  discoveryTime: string;
  answers: ClaimAnswer[];
  aiConsistencyNote?: string;
  status: ClaimStatus;
  reviewNotes?: string;
  createdAt: string;
  updatedAt: string;
}

export type NotificationType =
  | 'urgent_alert'
  | 'match_found'
  | 'sighting_received'
  | 'claim_submitted'
  | 'claim_updated'
  | 'system';

export interface NotificationItem {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  reportId?: string;
  sightingId?: string;
  claimId?: string;
  category?: ReportCategory;
  urgency: UrgencyLevel;
  read: boolean;
  readAt?: string;
  createdAt: string;
  expiresAt?: string;
}

export interface AlertPreferences {
  enabled: boolean;
  categories: ReportCategory[];
  centerLat: number;
  centerLng: number;
  locationLabel: string;
  radiusKm: number;
  pushEnabled: boolean;
  fcmToken?: string;
  maxAlertsPerDay: number;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: 'member' | 'moderator' | 'admin';
  alertPreferences: AlertPreferences;
  createdAt: string;
  updatedAt: string;
}

export interface CommunityAlert {
  id: string;
  reportId: string;
  category: ReportCategory;
  reportType: ReportType;
  urgency: UrgencyLevel;
  title: string;
  safeSummary: string;
  referenceImageUrl?: string;
  location: GeoLocation;
  radiusKm: number;
  status: 'active' | 'expired' | 'closed';
  expiresAt: string;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  action:
    | 'verification_questions_saved'
    | 'claim_submitted'
    | 'claim_approved'
    | 'claim_rejected'
    | 'claim_escalated'
    | 'report_status_changed'
    | 'alert_dispatched'
    | 'report_moderated';
  actorId: string;
  reportId: string;
  reportOwnerId: string;
  targetId?: string;
  summary: string;
  createdAt: string;
}
