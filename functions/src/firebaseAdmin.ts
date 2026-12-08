import fs from 'node:fs';
import path from 'node:path';
import { cert, getApps, initializeApp, type ServiceAccount } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';

export interface AdminInitInfo {
  projectId: string | undefined;
  credentialMode: 'service_account_json' | 'service_account_file' | 'default_credentials';
  initError?: string;
}

function discoverProjectId(): string | undefined {
  const fromEnv =
    process.env.FIREBASE_PROJECT_ID?.trim() ||
    process.env.VITE_FIREBASE_PROJECT_ID?.trim() ||
    process.env.GCLOUD_PROJECT?.trim();
  if (fromEnv) return fromEnv;

  for (const rcPath of [
    path.resolve(process.cwd(), '.firebaserc'),
    path.resolve(process.cwd(), '../.firebaserc'),
  ]) {
    if (!fs.existsSync(rcPath)) continue;
    try {
      const rc = JSON.parse(fs.readFileSync(rcPath, 'utf8')) as {
        projects?: { default?: string };
      };
      if (rc.projects?.default) return rc.projects.default;
    } catch {
      // Ignore malformed .firebaserc
    }
  }
  return undefined;
}

function resolveAdminInit(): AdminInitInfo {
  const projectId = discoverProjectId();
  let initError: string | undefined;
  let rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();

  if (rawJson) {
    if (rawJson.startsWith('FIREBASE_SERVICE_ACCOUNT_JSON=')) {
      rawJson = rawJson.slice('FIREBASE_SERVICE_ACCOUNT_JSON='.length).trim();
    }
    try {
      const parsed = JSON.parse(rawJson) as ServiceAccount & { project_id?: string };
      if (getApps().length === 0) {
        initializeApp({
          credential: cert(parsed),
          projectId: projectId || parsed.project_id,
        });
      }
      return {
        projectId: projectId || parsed.project_id,
        credentialMode: 'service_account_json',
      };
    } catch (err) {
      initError = `Invalid FIREBASE_SERVICE_ACCOUNT_JSON: ${err instanceof Error ? err.message : 'JSON parse failed'}`;
      console.error('[AdminInit]', initError);
    }
  }

  const keyFileCandidates = [
    process.env.FIREBASE_SERVICE_ACCOUNT_PATH?.trim(),
    path.resolve(process.cwd(), 'serviceAccountKey.json'),
    path.resolve(process.cwd(), '../serviceAccountKey.json'),
  ].filter((p): p is string => Boolean(p));

  for (const keyPath of keyFileCandidates) {
    if (!fs.existsSync(keyPath)) continue;
    try {
      const parsed = JSON.parse(fs.readFileSync(keyPath, 'utf8')) as ServiceAccount & {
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
        credentialMode: 'service_account_file',
      };
    } catch (err) {
      initError = `Invalid serviceAccountKey.json: ${err instanceof Error ? err.message : 'JSON parse failed'}`;
    }
  }

  if (getApps().length === 0) {
    initializeApp({ projectId: projectId || undefined });
  }
  return { projectId, credentialMode: 'default_credentials', initError };
}

export const adminInitInfo = resolveAdminInit();
export const db = getFirestore();
export const auth = getAuth();
export const messaging = (() => {
  try {
    return getMessaging();
  } catch {
    return null;
  }
})();
