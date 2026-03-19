import { describe, expect, it } from 'vitest';

import { mapToolCallToCommandExecution } from '../src/openai-tools/run';
import { classifyElements } from '../src/semantics/classifier';
import { synthesizeCommands } from '../src/synthesis/actions';
import { makeElement, makeRawNode } from './helpers';

function buildOrdersCommands() {
  const elements = [
    makeElement({
      id: 'search',
      category: 'search_input',
      label: 'Search Orders',
      raw: makeRawNode({
        inputType: 'search',
        labels: ['Search Orders'],
        name: 'search',
        formId: 'orders-filter-form',
      }),
    }),
    makeElement({
      id: 'status',
      category: 'select',
      label: 'Status',
      raw: makeRawNode({
        tagName: 'select',
        labels: ['Status'],
        name: 'status',
        formId: 'orders-filter-form',
        options: ['Any status', 'Pending', 'Paid', 'Shipped'],
      }),
    }),
    makeElement({
      id: 'submit',
      category: 'button',
      label: 'Search',
      text: 'Search',
      raw: makeRawNode({
        tagName: 'button',
        text: 'Search',
        visibleText: 'Search',
        formId: 'orders-filter-form',
        attributes: { 'data-testid': 'search-orders' },
      }),
    }),
  ];

  return synthesizeCommands(elements, classifyElements(elements));
}

describe('tool execution mapping', () => {
  it('maps tool arguments back into execution parameters', () => {
    const [command] = buildOrdersCommands();
    const mapping = mapToolCallToCommandExecution([command], {
      toolName: command.name,
      arguments: {
        query: 'Alex',
        status: 'paid',
      },
    });

    expect(mapping.command.name).toBe(command.name);
    expect(mapping.parameters).toEqual({
      query: 'Alex',
      status: 'paid',
    });
  });

  it('normalizes numeric and boolean tool arguments for the execution engine', () => {
    const mapping = mapToolCallToCommandExecution(
      [
        {
          name: 'update_profile',
          description: 'Update profile',
          intent: 'update',
          parameters: {
            marketing_opt_in: {
              name: 'marketing_opt_in',
              type: 'boolean',
              required: false,
              description: 'Marketing opt in',
              sourceElementId: 'checkbox_marketing',
            },
            age: {
              name: 'age',
              type: 'number',
              required: false,
              description: 'Age',
              sourceElementId: 'text_input_age',
            },
          },
          steps: [],
          preconditions: [],
          postconditions: [],
          returns: {
            type: 'object',
            properties: {},
          },
          confirmationRequired: false,
          confidence: {
            score: 1,
            reasons: ['fixture'],
          },
          warnings: [],
        },
      ],
      {
        toolName: 'update_profile',
        arguments: {
          marketing_opt_in: true,
          age: 42,
        },
      },
    );

    expect(mapping.parameters).toEqual({
      marketing_opt_in: true,
      age: '42',
    });
  });
});
