import { describe, expect, it } from 'vitest';

import { classifyElements } from '../src/semantics/classifier';
import { makeElement, makeRawNode } from './helpers';

describe('classifier', () => {
  it('classifies email and password fields with high confidence', () => {
    const email = makeElement({
      id: 'email',
      category: 'email_input',
      label: 'Email',
      raw: makeRawNode({
        inputType: 'email',
        labels: ['Email'],
        name: 'email',
      }),
    });

    const password = makeElement({
      id: 'password',
      category: 'password_input',
      label: 'Password',
      raw: makeRawNode({
        inputType: 'password',
        labels: ['Password'],
        name: 'password',
      }),
    });

    const result = classifyElements([email, password]);

    expect(result[0]).toMatchObject({
      role: 'email',
      fieldName: 'email',
    });
    expect(result[1]).toMatchObject({
      role: 'password',
      fieldName: 'password',
    });
    expect(result[0].confidence.score).toBeGreaterThan(0.7);
    expect(result[1].confidence.score).toBeGreaterThan(0.7);
  });

  it('marks search button intent as search', () => {
    const button = makeElement({
      id: 'search_button',
      category: 'button',
      label: 'Search Orders',
      text: 'Search Orders',
      raw: makeRawNode({
        tagName: 'button',
        text: 'Search Orders',
        visibleText: 'Search Orders',
      }),
    });

    const [semantic] = classifyElements([button]);
    expect(semantic.intent).toBe('search');
  });
});
