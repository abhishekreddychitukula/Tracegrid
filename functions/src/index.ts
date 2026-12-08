import { onRequest } from 'firebase-functions/v2/https';
import { adminInitInfo, app } from './app.js';

export { adminInitInfo, app };

export const api = onRequest(
  {
    region: 'us-central1',
    timeoutSeconds: 60,
    memory: '512MiB',
  },
  app,
);
