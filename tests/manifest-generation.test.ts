import { describe, expect, it } from 'vitest';

import { buildManifest } from '../src/manifest/generate';
import { classifyElements } from '../src/semantics/classifier';
import { inferPageState } from '../src/state/page-state';
import { synthesizeCommands } from '../src/synthesis/actions';
import { makeElement, makeRawNode } from './helpers';

describe('manifest generation', () => {
  it('produces a sign_in command for a login form', () => {
    const elements = [
      makeElement({
        id: 'email',
        category: 'email_input',
        label: 'Email',
        raw: makeRawNode({
          inputType: 'email',
          labels: ['Email'],
          name: 'email',
          formId: 'login-form',
          formText: 'Sign in to Demo Portal',
        }),
      }),
      makeElement({
        id: 'password',
        category: 'password_input',
        label: 'Password',
        raw: makeRawNode({
          inputType: 'password',
          labels: ['Password'],
          name: 'password',
          formId: 'login-form',
          formText: 'Sign in to Demo Portal',
          required: true,
        }),
      }),
      makeElement({
        id: 'submit',
        category: 'button',
        label: 'Sign In',
        text: 'Sign In',
        raw: makeRawNode({
          tagName: 'button',
          text: 'Sign In',
          visibleText: 'Sign In',
          formId: 'login-form',
          formText: 'Sign in to Demo Portal',
          attributes: { 'data-testid': 'sign-in-button' },
        }),
      }),
    ];

    const semantics = classifyElements(elements);
    const commands = synthesizeCommands(elements, semantics);
    const pageState = inferPageState({
      url: 'https://example.test/login',
      title: 'Login',
      elements,
      semantics,
      commands,
    });
    const manifest = buildManifest({
      url: 'https://example.test/login',
      title: 'Login',
      commands,
      pageState,
    });

    expect(manifest.commands[0].name).toBe('sign_in');
    expect(Object.keys(manifest.commands[0].parameters)).toEqual(['email', 'password']);
    expect(manifest.commands[0].steps.map((step) => step.type)).toEqual(['fill', 'fill', 'click']);
  });
});
