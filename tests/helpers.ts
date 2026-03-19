import type { NormalizedUiElement, RawDomNode } from '../src/domain/models';

export function makeRawNode(overrides: Partial<RawDomNode> = {}): RawDomNode {
  return {
    tagName: 'input',
    inputType: 'text',
    role: undefined,
    text: '',
    visibleText: '',
    placeholder: undefined,
    ariaLabel: undefined,
    ariaLabelledByText: undefined,
    title: undefined,
    id: undefined,
    name: undefined,
    href: undefined,
    classes: [],
    attributes: {},
    labels: [],
    formId: 'default-form',
    formText: '',
    sectionText: '',
    headingText: '',
    parentText: '',
    visible: true,
    disabled: false,
    checked: false,
    required: false,
    options: undefined,
    domPath: 'body > input:nth-of-type(1)',
    rect: {
      x: 0,
      y: 0,
      width: 100,
      height: 20,
    },
    ...overrides,
  };
}

export function makeElement(overrides: Partial<NormalizedUiElement> = {}): NormalizedUiElement {
  const raw = makeRawNode(overrides.raw);

  return {
    id: 'element_1',
    category: 'text_input',
    tagName: raw.tagName,
    role: raw.role,
    label: 'Field',
    text: '',
    description: '',
    placeholder: raw.placeholder,
    formId: raw.formId,
    groupHint: raw.formText,
    visible: raw.visible,
    disabled: raw.disabled,
    required: raw.required,
    checked: raw.checked,
    options: raw.options,
    selectorStrategies: [
      {
        kind: 'name',
        value: raw.name ?? raw.id ?? 'field',
        priority: 1,
        source: 'test',
      },
    ],
    raw,
    ...overrides,
  };
}
