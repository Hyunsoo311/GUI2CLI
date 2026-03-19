import type { ElementCategory, NormalizedUiElement, RawDomNode } from '../domain/models';
import { buildSelectorStrategies } from '../selectors/strategy';
import { compactTextParts, normalizeText, toSnakeCase } from '../utils/text';

function inferCategory(node: RawDomNode): ElementCategory {
  if (node.tagName === 'input') {
    if (node.inputType === 'email') {
      return 'email_input';
    }
    if (node.inputType === 'password') {
      return 'password_input';
    }
    if (node.inputType === 'search') {
      return 'search_input';
    }
    if (node.inputType === 'checkbox') {
      return 'checkbox';
    }
    if (node.inputType === 'radio') {
      return 'radio';
    }
    return 'text_input';
  }

  if (node.tagName === 'textarea') {
    return 'textarea';
  }
  if (node.tagName === 'select') {
    return 'select';
  }
  if (node.tagName === 'button' || node.role === 'button') {
    return 'button';
  }
  if (node.tagName === 'a' || node.role === 'link') {
    return 'link';
  }
  if (node.role === 'tab') {
    return 'tab';
  }
  if (node.role === 'dialog') {
    return 'dialog';
  }
  if (node.tagName === 'table') {
    return 'table';
  }

  return 'unknown';
}

function buildElementId(node: RawDomNode, index: number, category: ElementCategory): string {
  const base = toSnakeCase(node.name || node.id || node.ariaLabel || node.labels[0] || node.visibleText);
  return `${category}_${base || index + 1}`;
}

export function normalizeNodes(nodes: RawDomNode[]): NormalizedUiElement[] {
  return nodes.map((node, index) => {
    const category = inferCategory(node);
    const label = compactTextParts([
      node.ariaLabel,
      node.ariaLabelledByText,
      node.labels[0],
      node.placeholder,
      node.name,
      node.id,
      node.visibleText,
    ]);

    return {
      id: buildElementId(node, index, category),
      category,
      tagName: node.tagName,
      role: node.role,
      label: normalizeText(label),
      text: normalizeText(node.visibleText || node.text),
      description: compactTextParts([node.headingText, node.sectionText]),
      placeholder: node.placeholder,
      formId: node.formId,
      groupHint: compactTextParts([node.formText, node.sectionText, node.headingText]),
      visible: node.visible,
      disabled: node.disabled,
      required: node.required,
      checked: node.checked,
      options: node.options,
      selectorStrategies: buildSelectorStrategies(node),
      raw: node,
    };
  });
}
