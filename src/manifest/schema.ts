import { z } from 'zod';

export const selectorStrategySchema = z.object({
  kind: z.enum(['test_id', 'aria_label', 'label', 'name', 'id', 'text', 'href', 'dom_path']),
  value: z.string(),
  priority: z.number().int().nonnegative(),
  source: z.string(),
});

export const confidenceSchema = z.object({
  score: z.number().min(0).max(1),
  reasons: z.array(z.string()),
});

export const warningSchema = z.object({
  code: z.string(),
  message: z.string(),
  level: z.enum(['info', 'warning', 'error']),
});

export const parameterSchema = z.object({
  name: z.string(),
  type: z.enum(['string', 'number', 'boolean', 'enum']),
  required: z.boolean(),
  description: z.string(),
  enumValues: z.array(z.string()).optional(),
  sourceElementId: z.string(),
});

export const actionStepSchema = z.object({
  type: z.enum(['fill', 'select', 'toggle', 'click', 'extract']),
  targetElementId: z.string(),
  selectorStrategies: z.array(selectorStrategySchema).min(1),
  parameterName: z.string().optional(),
  value: z.union([z.string(), z.boolean()]).optional(),
  description: z.string(),
});

export const returnSchema = z.object({
  type: z.literal('object'),
  properties: z.record(z.unknown()),
  required: z.array(z.string()).optional(),
});

export const commandManifestEntrySchema = z.object({
  name: z.string(),
  description: z.string(),
  intent: z.enum([
    'sign_in',
    'sign_out',
    'search',
    'filter',
    'create',
    'update',
    'save',
    'delete',
    'open',
    'navigate',
    'submit',
    'unknown',
  ]),
  entity: z.string().optional(),
  parameters: z.record(parameterSchema),
  steps: z.array(actionStepSchema),
  preconditions: z.array(z.string()),
  postconditions: z.array(z.string()),
  returns: returnSchema,
  confirmationRequired: z.boolean(),
  confidence: confidenceSchema,
  warnings: z.array(warningSchema),
});

export const pageStateSchema = z.object({
  url: z.string(),
  title: z.string(),
  formsVisible: z.array(z.string()),
  modalOpen: z.boolean(),
  authenticatedGuess: z.enum(['authenticated', 'unauthenticated', 'unknown']),
  navigationContext: z.string().optional(),
  availableCommands: z.array(z.string()),
  visibleTables: z.number().int().nonnegative(),
  visibleDialogs: z.number().int().nonnegative(),
});

export const manifestDocumentSchema = z.object({
  schemaVersion: z.string(),
  generatedAt: z.string(),
  page: z.object({
    url: z.string(),
    title: z.string(),
  }),
  pageState: pageStateSchema,
  commands: z.array(commandManifestEntrySchema),
  warnings: z.array(warningSchema),
});
