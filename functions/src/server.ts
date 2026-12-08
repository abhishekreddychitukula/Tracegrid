import './loadEnv.js';
import { app, adminInitInfo } from './index.js';

const port = Number(process.env.PORT) || 8080;
app.listen(port, () => {
  const apiKey = process.env.GEMINI_API_KEY?.trim() || '';
  const geminiMode =
    process.env.GEMINI_VERTEXAI === 'true' || apiKey.startsWith('AQ.')
      ? 'vertexai-express'
      : 'gemini-dev-api';
  console.log(`TRACEGRID API server listening on port ${port}`);
  console.log(
    `[TRACEGRID] projectId=${adminInitInfo.projectId || '(unset)'} credentialMode=${adminInitInfo.credentialMode} geminiConfigured=${Boolean(apiKey)} geminiMode=${geminiMode}`,
  );
});
