import fs from "node:fs";
import path from "node:path";
import cors from "cors";
import express, {
  type NextFunction,
  type Request,
  type Response,
} from "express";
import {
  cert,
  getApps,
  initializeApp,
  type ServiceAccount,
} from "firebase-admin/app";
import { getAuth, type DecodedIdToken } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";
import { z } from "zod";
import { CATEGORY_DEFINITIONS } from "../../shared/categories.config.js";
import { approximateCoordinates } from "../../shared/geo.utils.js";
import { rankReportsForAiSearch } from "../../shared/matching.service.js";
import {
  createClaimSchema,
  createReportSchema,
  createSightingSchema,
  imageReferenceTypeSchema,
  reportCategorySchema,
  reportStatusSchema,
} from "../../shared/reportValidation.schema.js";
import { sanitizeTags } from "../../shared/tagSanitizer.js";
import type { Report, Sighting } from "../../shared/types.js";
import { GeminiUnavailableError } from "./services/gemini.service.js";
import { analyzeImageCached } from "./services/imageAnalysis.service.js";
import {
  getPublicVerificationPrompts,
  reviewOwnershipClaim,
  savePrivateVerificationQuestions,
  submitOwnershipClaim,
} from "./services/ownershipVerification.service.js";
import {
  orchestrateNewReport,
  orchestrateSightingSubmission,
  updateReportStatusSafely,
} from "./services/recoveryOrchestrator.service.js";

function resolveAdminInit(): {
  projectId: string | undefined;
  credentialMode:
    | "service_account_json"
    | "service_account_file"
    | "default_credentials";
  initError?: string;
} {
  let projectId =
    process.env.FIREBASE_PROJECT_ID?.trim() ||
    process.env.FIREBASE_PROJECT_ID?.trim() ||
    process.env.GCLOUD_PROJECT?.trim();

  if (!projectId) {
    for (const rcPath of [
      path.resolve(process.cwd(), ".firebaserc"),
      path.resolve(process.cwd(), "../.firebaserc"),
    ]) {
      if (fs.existsSync(rcPath)) {
        try {
          const rc = JSON.parse(fs.readFileSync(rcPath, "utf8")) as {
            projects?: { default?: string };
          };
          if (rc.projects?.default) {
            projectId = rc.projects.default;
            break;
          }
        } catch {
          // Ignore malformed .firebaserc
        }
      }
    }
  }

  let initError: string | undefined;
  let rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (rawJson) {
    if (rawJson.startsWith("FIREBASE_SERVICE_ACCOUNT_JSON=")) {
      rawJson = rawJson.slice("FIREBASE_SERVICE_ACCOUNT_JSON=".length).trim();
    }
    try {
      const parsed = JSON.parse(rawJson) as ServiceAccount & {
        project_id?: string;
      };
      if (getApps().length === 0) {
        initializeApp({
          credential: cert(parsed),
          projectId: projectId || parsed.project_id,
        });
      }
      return {
        projectId: projectId || parsed.project_id,
        credentialMode: "service_account_json",
      };
    } catch (err) {
      initError = `Invalid FIREBASE_SERVICE_ACCOUNT_JSON: ${err instanceof Error ? err.message : "JSON parse failed"}`;
      console.error("[AdminInit]", initError);
    }
  }

  const keyFileCandidates = [
    process.env.FIREBASE_SERVICE_ACCOUNT_PATH?.trim(),
    path.resolve(process.cwd(), "serviceAccountKey.json"),
    path.resolve(process.cwd(), "../serviceAccountKey.json"),
  ].filter((p): p is string => Boolean(p));

  for (const keyPath of keyFileCandidates) {
    if (fs.existsSync(keyPath)) {
      try {
        const parsed = JSON.parse(
          fs.readFileSync(keyPath, "utf8"),
        ) as ServiceAccount & {
          project_id?: string;
        };
        if (getApps().length === 0) {
          initializeApp({
            credential: cert(parsed),
            projectId: projectId || parsed.project_id,
          });
        }
        return {
          projectId: projectId || parsed.project_id,
          credentialMode: "service_account_file",
        };
      } catch (err) {
        initError = `Invalid serviceAccountKey.json: ${err instanceof Error ? err.message : "JSON parse failed"}`;
      }
    }
  }

  if (getApps().length === 0) {
    initializeApp({ projectId: projectId || undefined });
  }
  return { projectId, credentialMode: "default_credentials", initError };
}

export const adminInitInfo = resolveAdminInit();

const db = getFirestore();
const auth = getAuth();
const messaging = (() => {
  try {
    return getMessaging();
  } catch {
    return null;
  }
})();

interface AuthenticatedRequest extends Request {
  user?: DecodedIdToken;
}

async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    res
      .status(401)
      .json({ error: "Authentication required (missing Bearer token)." });
    return;
  }
  const token = header.slice("Bearer ".length).trim();
  try {
    req.user = await auth.verifyIdToken(token);
    next();
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Token verification failed";
    console.error("[Auth] verifyIdToken failed:", msg);
    res.status(401).json({
      error: `Authentication verification failed: ${msg}`,
    });
  }
}

const analyzeBodySchema = z.object({
  category: reportCategorySchema,
  referenceType: imageReferenceTypeSchema,
  imageBase64: z.string().max(10_000_000).optional(),
  mimeType: z.string().max(80).optional(),
  userDescription: z.string().max(2000).optional(),
});

const aiSearchBodySchema = z.object({
  category: reportCategorySchema,
  referenceType: imageReferenceTypeSchema.default("actual_photo"),
  imageBase64: z.string().max(10_000_000).optional(),
  mimeType: z.string().max(80).optional(),
  description: z.string().max(2000).optional(),
  city: z
    .string()
    .trim()
    .min(2, "Approximate location is required for AI Search")
    .max(120),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  incidentAt: z
    .string()
    .refine((val) => !Number.isNaN(Date.parse(val)), {
      message: "Valid approximate date and time required",
    })
    .optional(),
});

const router = express.Router();

router.get("/health", (_req: Request, res: Response) => {
  res.json({
    ok: !adminInitInfo.initError,
    service: "tracegrid-api",
    projectId: adminInitInfo.projectId || null,
    credentialMode: adminInitInfo.credentialMode,
    initError: adminInitInfo.initError || null,
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    timestamp: new Date().toISOString(),
  });
});

router.post(
  "/analyze-image",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const parsed = analyzeBodySchema.safeParse(req.body);
      if (!parsed.success) {
        res
          .status(400)
          .json({
            error: "Invalid analysis request",
            details: parsed.error.flatten(),
          });
        return;
      }

      const result = await analyzeImageCached(db, parsed.data);
      res.json(result);
    } catch (err) {
      if (err instanceof GeminiUnavailableError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      res.status(500).json({ error: "Failed to analyze image" });
    }
  },
);

router.post("/ai-search", async (req: Request, res: Response) => {
  try {
    const parsed = aiSearchBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res
        .status(400)
        .json({
          error: "Invalid AI search payload",
          details: parsed.error.flatten(),
        });
      return;
    }

    const data = parsed.data;
    if (
      !data.imageBase64 &&
      (!data.description || data.description.trim().length < 3)
    ) {
      res.status(400).json({
        error:
          "Supply a reference image/sketch or at least 3 characters of description.",
      });
      return;
    }

    let analysis = null;
    if (
      data.imageBase64 ||
      (data.description && data.description.trim().length >= 8)
    ) {
      analysis = await analyzeImageCached(db, {
        category: data.category,
        referenceType: data.referenceType,
        imageBase64: data.imageBase64,
        mimeType: data.mimeType,
        userDescription: data.description,
      });
    }

    const candidatesSnap = await db
      .collection("reports")
      .where("category", "==", data.category)
      .where("status", "in", ["active", "matched", "claim_pending"])
      .orderBy("createdAt", "desc")
      .limit(80)
      .get();

    const candidates = candidatesSnap.docs.map(
      (d) => ({ id: d.id, ...d.data() }) as Report,
    );

    const results = rankReportsForAiSearch(
      {
        category: data.category,
        description:
          `${data.description ?? ""} ${analysis?.summary ?? ""}`.trim(),
        tags: analysis?.suggestedTags ?? [],
        attributes: analysis?.attributes ?? {},
        location: {
          lat: data.lat,
          lng: data.lng,
          approximateLabel: data.city,
        },
        incidentAt: data.incidentAt,
      },
      candidates,
      10,
      15,
    );

    res.json({
      analysis,
      results,
      evaluatedCount: candidates.length,
    });
  } catch (err) {
    if (err instanceof GeminiUnavailableError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    res.status(500).json({ error: "AI Search failed" });
  }
});

router.post(
  "/reports",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const parsed = createReportSchema.safeParse(req.body);
      if (!parsed.success) {
        res
          .status(400)
          .json({
            error: "Validation failed",
            details: parsed.error.flatten(),
          });
        return;
      }

      const input = parsed.data;
      const uid = req.user!.uid;
      const reporterName =
        (req.user!.name as string | undefined) ||
        req.user!.email?.split("@")[0] ||
        "Community Member";

      const { tags } = sanitizeTags(input.tags);
      const approxCoords = approximateCoordinates(
        input.location.lat,
        input.location.lng,
      );
      const now = new Date().toISOString();
      const reportRef = db.collection("reports").doc();

      const defaultUrgency =
        CATEGORY_DEFINITIONS[input.category].defaultUrgencyByType[
          input.reportType
        ] ?? "normal";

      const report: Report = {
        id: reportRef.id,
        reporterId: uid,
        reporterName,
        category: input.category,
        reportType: input.reportType,
        urgency:
          input.reportType === "stolen"
            ? "critical"
            : input.urgency || defaultUrgency,
        title: input.title,
        description: input.description,
        tags,
        attributes: input.attributes,
        images: input.images,
        location: {
          ...input.location,
          lat: approxCoords.lat,
          lng: approxCoords.lng,
        },
        incidentAt: input.incidentAt,
        status: "active",
        hasVerificationQuestions: input.verificationQuestions.length > 0,
        verificationQuestionCount: input.verificationQuestions.length,
        sightingsCount: 0,
        matchesCount: 0,
        createdAt: now,
        updatedAt: now,
      };

      await reportRef.set(report);

      if (input.verificationQuestions.length > 0) {
        await savePrivateVerificationQuestions(
          db,
          report.id,
          uid,
          input.verificationQuestions,
        );
      }

      const orchestration = await orchestrateNewReport(db, messaging, report);

      res.status(201).json({
        report,
        matchesFound: orchestration.matches.length,
        matches: orchestration.matches,
        notifiedAlertUsers: orchestration.notifiedAlertUsers,
      });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to create report";
      res.status(500).json({ error: msg });
    }
  },
);

router.patch(
  "/reports/:id/status",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const statusParsed = z
        .object({ status: reportStatusSchema })
        .safeParse(req.body);
      if (!statusParsed.success) {
        res.status(400).json({ error: "Invalid status value" });
        return;
      }

      const isAdmin = req.user?.role === "admin";
      const updated = await updateReportStatusSafely(
        db,
        String(req.params.id),
        req.user!.uid,
        isAdmin,
        statusParsed.data.status,
      );
      res.json({ report: updated });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Status update failed";
      res.status(400).json({ error: msg });
    }
  },
);

router.get(
  "/reports/:id/verification-questions",
  async (req: Request, res: Response) => {
    try {
      const questions = await getPublicVerificationPrompts(
        db,
        String(req.params.id),
      );
      res.json({ questions });
    } catch {
      res
        .status(500)
        .json({ error: "Failed to retrieve verification questions" });
    }
  },
);

router.post(
  "/reports/:id/sightings",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const parsed = createSightingSchema.safeParse({
        ...req.body,
        reportId: req.params.id,
      });
      if (!parsed.success) {
        res
          .status(400)
          .json({
            error: "Invalid sighting payload",
            details: parsed.error.flatten(),
          });
        return;
      }

      const uid = req.user!.uid;
      const reporterName =
        (req.user!.name as string | undefined) ||
        req.user!.email?.split("@")[0] ||
        "Community Observer";

      const reportId = String(req.params.id);
      const reportSnap = await db.collection("reports").doc(reportId).get();
      if (!reportSnap.exists) {
        res.status(404).json({ error: "Target report not found" });
        return;
      }
      const parentReport = reportSnap.data() as Report;
      const approx = approximateCoordinates(
        parsed.data.location.lat,
        parsed.data.location.lng,
      );
      const sightingRef = db.collection("sightings").doc();

      const sighting: Sighting = {
        id: sightingRef.id,
        reportId,
        category: parentReport.category,
        reporterId: uid,
        reporterName,
        description: parsed.data.description,
        images: parsed.data.images,
        location: {
          ...parsed.data.location,
          lat: approx.lat,
          lng: approx.lng,
        },
        observedAt: parsed.data.observedAt,
        createdAt: new Date().toISOString(),
      };

      const enriched = await orchestrateSightingSubmission(
        db,
        messaging,
        sighting,
        typeof req.body.imageBase64 === "string"
          ? req.body.imageBase64
          : undefined,
        typeof req.body.mimeType === "string" ? req.body.mimeType : undefined,
      );

      res.status(201).json({ sighting: enriched });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to submit sighting";
      res.status(400).json({ error: msg });
    }
  },
);

router.post(
  "/reports/:id/claims",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const parsed = createClaimSchema.safeParse({
        ...req.body,
        reportId: req.params.id,
      });
      if (!parsed.success) {
        res
          .status(400)
          .json({
            error: "Invalid claim payload",
            details: parsed.error.flatten(),
          });
        return;
      }

      const uid = req.user!.uid;
      const claimantName =
        (req.user!.name as string | undefined) ||
        req.user!.email?.split("@")[0] ||
        "Claimant";

      const claim = await submitOwnershipClaim(db, messaging, {
        ...parsed.data,
        claimantId: uid,
        claimantName,
      });

      res.status(201).json({ claim });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Claim submission failed";
      res.status(400).json({ error: msg });
    }
  },
);

router.patch(
  "/claims/:id/review",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const bodySchema = z.object({
        decision: z.enum(["approved", "rejected", "escalated"]),
        reviewNotes: z.string().max(1000).optional(),
      });
      const parsed = bodySchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: "Invalid review decision" });
        return;
      }

      const claim = await reviewOwnershipClaim(db, messaging, {
        claimId: String(req.params.id),
        reviewerId: req.user!.uid,
        isAdmin: req.user?.role === "admin",
        decision: parsed.data.decision,
        reviewNotes: parsed.data.reviewNotes,
      });
      res.json({ claim });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Claim review failed";
      res.status(400).json({ error: msg });
    }
  },
);

export const app = express();
app.use(
  cors({
    origin: process.env.ALLOWED_ORIGIN
      ? process.env.ALLOWED_ORIGIN.split(",")
      : true,
  }),
);
app.use(express.json({ limit: "10mb" }));
app.use("/api", router);
app.use("/", router);
