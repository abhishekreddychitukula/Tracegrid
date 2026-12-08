import type { NextFunction, Request, Response } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { auth } from '../firebaseAdmin.js';

export interface AuthenticatedRequest extends Request {
  user?: DecodedIdToken;
}

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

export function isAllowedImageMimeType(mimeType?: string): boolean {
  if (!mimeType) return true;
  return ALLOWED_IMAGE_MIME_TYPES.has(mimeType.trim().toLowerCase());
}

/**
 * Verifies a Firebase ID token from the Authorization Bearer header.
 */
export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required (missing Bearer token).' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  try {
    req.user = await auth.verifyIdToken(token);
    next();
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Token verification failed';
    console.error('[Auth] verifyIdToken failed:', msg);
    res.status(401).json({
      error: `Authentication verification failed: ${msg}`,
    });
  }
}
