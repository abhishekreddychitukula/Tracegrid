/**
 * Sanitizes public tags and text snippets so private identifiers
 * (phone numbers, emails, vehicle plates, national IDs, exact street numbers)
 * are never leaked into public tag indexes.
 */

const PRIVATE_PATTERNS: Array<{ pattern: RegExp; reason: string }> = [
  { pattern: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i, reason: 'email' },
  { pattern: /(?:\+?\d[\d\s\-()]{7,}\d)/, reason: 'phone_or_id_number' },
  {
    // Common license plate patterns e.g. KA01AB1234, ABC-1234, 7XYZ123
    pattern: /\b[A-Z]{1,3}[\s-]?\d{1,4}[\s-]?[A-Z]{0,3}[\s-]?\d{2,4}\b/i,
    reason: 'registration_or_serial',
  },
  { pattern: /\b(?:ssn|vin|imei|serial|passport|aadhaar)\b/i, reason: 'private_identifier_keyword' },
];

export function containsPrivateIdentifier(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  return PRIVATE_PATTERNS.some(({ pattern }) => pattern.test(trimmed));
}

export function sanitizeTag(rawTag: string): string | null {
  const cleaned = rawTag
    .trim()
    .toLowerCase()
    .replace(/^#+/, '')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 32);

  if (!cleaned || cleaned.length < 2) {
    return null;
  }

  if (containsPrivateIdentifier(rawTag) || containsPrivateIdentifier(cleaned)) {
    return null;
  }

  return cleaned;
}

export function sanitizeTags(rawTags: string[], maxTags = 12): {
  tags: string[];
  removedCount: number;
} {
  const seen = new Set<string>();
  const tags: string[] = [];
  let removedCount = 0;

  for (const raw of rawTags) {
    const clean = sanitizeTag(raw);
    if (!clean) {
      if (raw.trim().length > 0) removedCount += 1;
      continue;
    }
    if (!seen.has(clean)) {
      seen.add(clean);
      tags.push(clean);
      if (tags.length >= maxTags) break;
    }
  }

  return { tags, removedCount };
}

export function redactPrivateDetails(text: string): string {
  return text
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[redacted-email]')
    .replace(/(?:\+?\d[\d\s\-()]{7,}\d)/g, '[redacted-number]');
}
