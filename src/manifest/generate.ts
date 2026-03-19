import type { CommandManifestEntry, ManifestDocument, WarningNotice } from '../domain/models';
import { manifestDocumentSchema } from './schema';

export function buildManifest(args: {
  url: string;
  title: string;
  commands: CommandManifestEntry[];
  pageState: ManifestDocument['pageState'];
  warnings?: WarningNotice[];
}): ManifestDocument {
  const document: ManifestDocument = {
    schemaVersion: '0.1.0',
    generatedAt: new Date().toISOString(),
    page: {
      url: args.url,
      title: args.title,
    },
    pageState: args.pageState,
    commands: args.commands,
    warnings: args.warnings ?? [],
  };

  return manifestDocumentSchema.parse(document);
}
