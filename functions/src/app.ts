import cors from 'cors';
import express, { type Express } from 'express';
import { adminInitInfo } from './firebaseAdmin.js';
import { securityHeadersMiddleware } from './middleware/rateLimit.middleware.js';
import { createAiRouter } from './routes/ai.routes.js';
import { createReportsRouter } from './routes/reports.routes.js';

export { adminInitInfo };

export function createApp(): Express {
  const expressApp = express();
  expressApp.use(securityHeadersMiddleware);
  expressApp.use(
    cors({
      origin: process.env.ALLOWED_ORIGIN ? process.env.ALLOWED_ORIGIN.split(',') : true,
    }),
  );
  expressApp.use(express.json({ limit: '10mb' }));

  const aiRouter = createAiRouter();
  const reportsRouter = createReportsRouter();

  expressApp.use('/api', aiRouter, reportsRouter);
  expressApp.use('/', aiRouter, reportsRouter);

  return expressApp;
}

export const app = createApp();
