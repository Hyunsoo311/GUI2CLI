import type { Page } from 'playwright';

import type { AnalysisBundle } from '../domain/models';
import { extractRawDomNodes } from '../inspection/extractor';
import { buildManifest } from '../manifest/generate';
import { normalizeNodes } from '../normalization/normalize';
import { classifyElements } from '../semantics/classifier';
import { inferPageState } from '../state/page-state';
import { synthesizeCommands } from '../synthesis/actions';

export async function analyzePage(page: Page): Promise<AnalysisBundle> {
  const rawNodes = await extractRawDomNodes(page);
  const elements = normalizeNodes(rawNodes);
  const semantics = classifyElements(elements);
  const commands = synthesizeCommands(elements, semantics);
  const title = await page.title();
  const pageState = inferPageState({
    url: page.url(),
    title,
    elements,
    semantics,
    commands,
  });
  const warnings = [
    ...semantics.flatMap((semantic) => semantic.warnings),
    ...commands.flatMap((command) => command.warnings),
  ];
  const manifest = buildManifest({
    url: page.url(),
    title,
    commands,
    pageState,
    warnings,
  });

  return {
    rawNodes,
    elements,
    semantics,
    commands,
    pageState,
    manifest,
    warnings,
  };
}
