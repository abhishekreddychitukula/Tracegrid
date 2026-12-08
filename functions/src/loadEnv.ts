import fs from 'node:fs';
import path from 'node:path';

function stripMatchingQuotes(value: string): string {
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    return value.slice(1, -1);
  }
  return value;
}

function tryParseJson(value: string): boolean {
  try {
    JSON.parse(value);
    return true;
  } catch {
    return false;
  }
}

function parseAndInjectEnv(filePath: string): void {
  if (!fs.existsSync(filePath)) return;
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i].trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) continue;

    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();

    // Support multi-line JSON values (e.g. pasted Firebase service account JSON)
    const strippedStart = val.replace(/^['"]/, '');
    if (strippedStart.startsWith('{') && !tryParseJson(stripMatchingQuotes(val))) {
      const buffer = [val];
      while (i + 1 < lines.length) {
        i += 1;
        buffer.push(lines[i]);
        const candidate = stripMatchingQuotes(buffer.join('\n').trim());
        if (tryParseJson(candidate)) {
          val = candidate;
          break;
        }
      }
    } else {
      val = stripMatchingQuotes(val);
    }

    if (key && !process.env[key]) {
      process.env[key] = val;
    }
  }
}

const candidates = [
  path.resolve(process.cwd(), '.env'),
  path.resolve(process.cwd(), 'functions/.env'),
  path.resolve(__dirname, '../../.env'),
  path.resolve(__dirname, '../../../.env'),
  path.resolve(__dirname, '../../../../functions/.env'),
];

for (const candidate of candidates) {
  parseAndInjectEnv(candidate);
}
