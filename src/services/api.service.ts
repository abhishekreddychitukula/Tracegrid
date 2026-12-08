import { auth } from "@/config/firebase";
import type {
  Claim,
  ClaimAnswer,
  ClaimStatus,
  GeoLocation,
  ImageAnalysisResult,
  ImageReferenceType,
  MatchResult,
  Report,
  ReportAttributes,
  ReportCategory,
  ReportImage,
  ReportStatus,
  ReportType,
  Sighting,
  UrgencyLevel,
  VerificationQuestion,
  VerificationQuestionWithAnswer,
} from "@shared/types";

const API_BASE = (
  import.meta.env.API_BASE_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  '/api'
).replace(/\/$/, '');

async function getAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  const currentUser = auth?.currentUser;
  if (currentUser) {
    const token = await currentUser.getIdToken();
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = await getAuthHeaders();
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      ...headers,
      ...(options.headers || {}),
    },
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      payload.error || `Request failed with status ${response.status}`,
    );
  }
  return payload as T;
}

export async function checkApiHealth(): Promise<{
  ok: boolean;
  geminiConfigured: boolean;
  timestamp: string;
}> {
  return apiRequest("/health", { method: "GET" });
}

export async function analyzeImageApi(input: {
  category: ReportCategory;
  referenceType: ImageReferenceType;
  imageBase64?: string;
  mimeType?: string;
  userDescription?: string;
}): Promise<ImageAnalysisResult> {
  return apiRequest("/analyze-image", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function runAiSearchApi(input: {
  category: ReportCategory;
  referenceType: ImageReferenceType;
  imageBase64?: string;
  mimeType?: string;
  description?: string;
  city: string;
  lat: number;
  lng: number;
  incidentAt?: string;
}): Promise<{
  analysis: ImageAnalysisResult | null;
  results: MatchResult[];
  evaluatedCount: number;
}> {
  return apiRequest("/ai-search", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function createReportApi(input: {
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
  verificationQuestions: VerificationQuestionWithAnswer[];
}): Promise<{
  report: Report;
  matchesFound: number;
  matches: MatchResult[];
  notifiedAlertUsers: number;
}> {
  return apiRequest("/reports", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function updateReportStatusApi(
  reportId: string,
  status: ReportStatus,
): Promise<{ report: Report }> {
  return apiRequest(`/reports/${reportId}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

export async function fetchVerificationQuestionsApi(
  reportId: string,
): Promise<{ questions: VerificationQuestion[] }> {
  return apiRequest(`/reports/${reportId}/verification-questions`, {
    method: "GET",
  });
}

export async function submitSightingApi(
  reportId: string,
  input: {
    description: string;
    images: ReportImage[];
    location: GeoLocation;
    observedAt: string;
    imageBase64?: string;
    mimeType?: string;
  },
): Promise<{ sighting: Sighting }> {
  return apiRequest(`/reports/${reportId}/sightings`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function submitClaimApi(
  reportId: string,
  input: {
    description: string;
    evidenceImages: ReportImage[];
    discoveryLocation: GeoLocation;
    discoveryTime: string;
    answers: ClaimAnswer[];
  },
): Promise<{ claim: Claim }> {
  return apiRequest(`/reports/${reportId}/claims`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function reviewClaimApi(
  claimId: string,
  decision: Extract<ClaimStatus, "approved" | "rejected" | "escalated">,
  reviewNotes?: string,
): Promise<{ claim: Claim }> {
  return apiRequest(`/claims/${claimId}/review`, {
    method: "PATCH",
    body: JSON.stringify({ decision, reviewNotes }),
  });
}
