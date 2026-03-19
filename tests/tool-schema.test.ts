import { describe, expect, it } from 'vitest';

import { exportCommandsAsTools } from '../src/openai-tools/export';
import { classifyElements } from '../src/semantics/classifier';
import { synthesizeCommands } from '../src/synthesis/actions';
import { makeElement, makeRawNode } from './helpers';

function buildLoginCommands() {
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
        attributes: { 'data-testid': 'sign-in-button' },
      }),
    }),
  ];

  return synthesizeCommands(elements, classifyElements(elements));
}

describe('tool schema generation', () => {
  it('exports synthesized commands as OpenAI-compatible tools', () => {
    const commands = buildLoginCommands();
    const tools = exportCommandsAsTools(commands);
    const signInTool = tools[0];

    expect(signInTool).toMatchObject({
      type: 'function',
      function: {
        name: 'sign_in',
      },
    });
    expect(signInTool.function.parameters.type).toBe('object');
    expect(signInTool.function.parameters.additionalProperties).toBe(false);
    expect(signInTool.function.parameters.properties.email).toMatchObject({
      type: 'string',
    });
    expect(signInTool.function.parameters.properties.password).toMatchObject({
      type: 'string',
    });
    expect(Object.keys(signInTool.function.parameters.properties)).toEqual(
      Object.keys(commands[0].parameters),
    );
    expect(signInTool.function.parameters.required).toContain('password');
  });

  it('keeps tool parameters consistent with command parameters', () => {
    const [command] = buildLoginCommands();
    const [tool] = exportCommandsAsTools([command]);
    const expectedRequired = Object.values(command.parameters)
      .filter((parameter) => parameter.required)
      .map((parameter) => parameter.name);

    expect(Object.keys(tool.function.parameters.properties)).toEqual(Object.keys(command.parameters));
    expect(tool.function.parameters.required ?? []).toEqual(expectedRequired);
  });
});
