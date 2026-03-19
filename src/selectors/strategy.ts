import type { RawDomNode, SelectorStrategy } from '../domain/models';
import { normalizeText, uniqueStrings } from '../utils/text';

export function buildSelectorStrategies(node: RawDomNode): SelectorStrategy[] {
  const candidates: SelectorStrategy[] = [];

  const add = (
    kind: SelectorStrategy['kind'],
    value: string | undefined,
    priority: number,
    source: string,
  ) => {
    const normalized = normalizeText(value);
    if (!normalized) {
      return;
    }

    candidates.push({
      kind,
      value: normalized,
      priority,
      source,
    });
  };

  add(
    'test_id',
    node.attributes['data-testid'] ?? node.attributes['data-test'] ?? node.attributes['data-qa'],
    1,
    'stable custom attribute',
  );
  add('aria_label', node.ariaLabel ?? node.ariaLabelledByText, 2, 'accessible label');
  for (const label of uniqueStrings(node.labels)) {
    add('label', label, 3, 'associated label');
  }
  add('name', node.name, 4, 'name attribute');
  add('id', node.id, 5, 'id attribute');
  add('text', node.visibleText || node.text, 6, 'visible text');
  add('href', node.href, 7, 'link href');
  add('dom_path', node.domPath, 8, 'DOM fallback');

  return candidates.sort((left, right) => left.priority - right.priority);
}
