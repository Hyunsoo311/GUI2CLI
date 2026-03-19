import type { ActionIntent, NormalizedUiElement, SemanticAnnotation } from '../domain/models';
import { toSnakeCase } from './text';

const ENTITY_STOP_WORDS = new Set([
  'form',
  'page',
  'panel',
  'section',
  'dialog',
  'modal',
  'results',
]);

export function inferEntityName(value: string | undefined): string | undefined {
  const normalized = toSnakeCase(value ?? '')
    .replace(/^(form|page|dialog|modal|section)_/, '')
    .replace(/_(form|page|dialog|modal|section)$/, '');
  if (!normalized || ENTITY_STOP_WORDS.has(normalized)) {
    return undefined;
  }
  return normalized;
}

export function buildCommandName(intent: ActionIntent, entity?: string): string {
  if (intent === 'sign_in' || intent === 'sign_out') {
    return intent;
  }

  let normalizedEntity = inferEntityName(entity);
  if (normalizedEntity && (intent === 'search' || intent === 'filter')) {
    normalizedEntity = normalizedEntity.replace(/_(filter|filters|search)$/, '');
  }
  if (!normalizedEntity) {
    if (intent === 'search' || intent === 'filter') {
      return `${intent}_records`;
    }
    if (intent === 'open' || intent === 'navigate') {
      return 'open_page';
    }
    return `${intent}_form`;
  }

  if (intent === 'open' || intent === 'navigate') {
    return `open_${normalizedEntity}`;
  }

  return `${intent}_${normalizedEntity}`;
}

export function deriveParameterName(
  element: NormalizedUiElement,
  semantic: SemanticAnnotation | undefined,
): string {
  if (semantic?.fieldName) {
    return semantic.fieldName;
  }

  const base = toSnakeCase(element.label || element.text || element.raw.name || element.id);
  return base || element.id;
}
