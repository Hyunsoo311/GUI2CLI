const SPACE_PATTERN = /\s+/g;

export function normalizeText(value: string | undefined): string {
  return (value ?? '').replace(SPACE_PATTERN, ' ').trim();
}

export function lowerText(value: string | undefined): string {
  return normalizeText(value).toLowerCase();
}

export function compactTextParts(parts: Array<string | undefined>): string {
  return normalizeText(parts.filter(Boolean).join(' '));
}

export function toSnakeCase(value: string): string {
  return normalizeText(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .replace(/_+/g, '_');
}

export function uniqueStrings(values: string[]): string[] {
  return [...new Set(values.map((value) => normalizeText(value)).filter(Boolean))];
}

export function tokenize(value: string): string[] {
  return lowerText(value)
    .split(/[^a-z0-9]+/g)
    .map((token) => token.trim())
    .filter(Boolean);
}
