import './loadEnv.js';
import { app, adminInitInfo } from './index.js';

const port = Number(process.env.PORT) || 8080;
app.listen(port, () => {
  console.log(`TRACEGRID API server listening on port ${port}`);
  console.log(
    `[TRACEGRID] projectId=${adminInitInfo.projectId || '(unset)'} credentialMode=${adminInitInfo.credentialMode} geminiConfigured=${Boolean(process.env.GEMINI_API_KEY?.trim())}`,
  );
});
