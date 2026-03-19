import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export function resolveTarget(input: string): string {
  if (/^https?:\/\//i.test(input) || /^file:\/\//i.test(input)) {
    return input;
  }

  const absolutePath = path.resolve(process.cwd(), input);
  if (fs.existsSync(absolutePath)) {
    return pathToFileURL(absolutePath).toString();
  }

  throw new Error(`Target "${input}" is not a valid URL or local file path`);
}
