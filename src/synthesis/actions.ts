import type {
  ActionIntent,
  ActionStep,
  CommandManifestEntry,
  CommandParameter,
  NormalizedUiElement,
  SemanticAnnotation,
  WarningNotice,
} from '../domain/models';
import { makeConfidence } from '../utils/confidence';
import { buildCommandName, deriveParameterName } from '../utils/naming';
import { compactTextParts, lowerText } from '../utils/text';

interface SynthContext {
  semanticsById: Map<string, SemanticAnnotation>;
}

interface FormGroup {
  key: string;
  fields: NormalizedUiElement[];
  triggers: NormalizedUiElement[];
  tables: NormalizedUiElement[];
}

function isField(element: NormalizedUiElement): boolean {
  return [
    'text_input',
    'email_input',
    'password_input',
    'search_input',
    'textarea',
    'select',
    'checkbox',
    'radio',
  ].includes(element.category);
}

function isTrigger(element: NormalizedUiElement): boolean {
  return ['button', 'link', 'tab'].includes(element.category);
}

function buildFormGroups(elements: NormalizedUiElement[]): FormGroup[] {
  const grouped = new Map<string, FormGroup>();

  for (const element of elements) {
    const key = element.formId || element.description || 'page';
    if (!grouped.has(key)) {
      grouped.set(key, { key, fields: [], triggers: [], tables: [] });
    }

    const group = grouped.get(key)!;
    if (isField(element)) {
      group.fields.push(element);
    } else if (isTrigger(element)) {
      group.triggers.push(element);
    } else if (element.category === 'table' || element.category === 'list') {
      group.tables.push(element);
    }
  }

  return [...grouped.values()];
}

function selectPrimaryTrigger(group: FormGroup, semanticsById: Map<string, SemanticAnnotation>) {
  return [...group.triggers].sort((left, right) => {
    const leftScore = semanticsById.get(left.id)?.confidence.score ?? 0;
    const rightScore = semanticsById.get(right.id)?.confidence.score ?? 0;
    return rightScore - leftScore;
  })[0];
}

function inferGroupIntent(group: FormGroup, trigger: NormalizedUiElement | undefined, ctx: SynthContext): ActionIntent {
  const triggerSemantic = trigger ? ctx.semanticsById.get(trigger.id) : undefined;
  if (triggerSemantic?.intent && triggerSemantic.intent !== 'unknown') {
    return triggerSemantic.intent;
  }

  const fieldRoles = group.fields
    .map((field) => ctx.semanticsById.get(field.id)?.role)
    .filter(Boolean)
    .join(' ');

  if (fieldRoles.includes('email') && fieldRoles.includes('password')) {
    return 'sign_in';
  }
  if (fieldRoles.includes('search_query')) {
    return group.tables.length > 0 ? 'search' : 'filter';
  }
  return group.fields.length > 0 ? 'submit' : 'open';
}

function inferGroupEntity(group: FormGroup, trigger: NormalizedUiElement | undefined, ctx: SynthContext) {
  const triggerSemantic = trigger ? ctx.semanticsById.get(trigger.id) : undefined;
  if (triggerSemantic?.entity) {
    return triggerSemantic.entity;
  }

  const groupText = compactTextParts([
    group.key,
    trigger?.label,
    group.fields[0]?.raw.headingText,
    group.fields[0]?.raw.sectionText,
  ]);
  const lowered = lowerText(groupText);

  if (/\border|orders\b/.test(lowered)) {
    return 'orders';
  }
  if (/\buser|profile\b/.test(lowered)) {
    return lowered.includes('profile') ? 'profile' : 'user';
  }
  if (/\bsettings\b/.test(lowered)) {
    return 'settings';
  }

  return triggerSemantic?.entity ?? undefined;
}

function buildParameters(group: FormGroup, ctx: SynthContext): Record<string, CommandParameter> {
  const parameters: Record<string, CommandParameter> = {};

  for (const field of group.fields) {
    const semantic = ctx.semanticsById.get(field.id);
    const name = deriveParameterName(field, semantic);
    const type =
      field.category === 'checkbox' || field.category === 'radio'
        ? 'boolean'
        : field.category === 'select'
          ? 'enum'
          : 'string';

    parameters[name] = {
      name,
      type,
      required: field.required || semantic?.role === 'password',
      description: field.label || `Value for ${field.id}`,
      enumValues: field.options,
      sourceElementId: field.id,
    };
  }

  return parameters;
}

function buildSteps(
  group: FormGroup,
  trigger: NormalizedUiElement | undefined,
  parameters: Record<string, CommandParameter>,
): ActionStep[] {
  const steps: ActionStep[] = [];

  for (const parameter of Object.values(parameters)) {
    const field = group.fields.find((candidate) => candidate.id === parameter.sourceElementId);
    if (!field) {
      continue;
    }

    const type =
      field.category === 'select'
        ? 'select'
        : field.category === 'checkbox' || field.category === 'radio'
          ? 'toggle'
          : 'fill';

    steps.push({
      type,
      targetElementId: field.id,
      selectorStrategies: field.selectorStrategies,
      parameterName: parameter.name,
      description: `${type} ${parameter.name}`,
    });
  }

  if (trigger) {
    steps.push({
      type: 'click',
      targetElementId: trigger.id,
      selectorStrategies: trigger.selectorStrategies,
      description: `click ${trigger.label || trigger.id}`,
    });
  }

  if (group.tables.length > 0) {
    steps.push({
      type: 'extract',
      targetElementId: group.tables[0].id,
      selectorStrategies: group.tables[0].selectorStrategies,
      description: 'extract visible rows',
    });
  }

  return steps;
}

function buildReturnSchema(intent: ActionIntent) {
  if (intent === 'sign_in') {
    return {
      type: 'object' as const,
      properties: {
        success: { type: 'boolean' },
        current_url: { type: 'string' },
        authenticated_guess: { type: 'string' },
        visible_errors: { type: 'array', items: { type: 'string' } },
      },
      required: ['success', 'current_url', 'authenticated_guess', 'visible_errors'],
    };
  }

  if (intent === 'search' || intent === 'filter') {
    return {
      type: 'object' as const,
      properties: {
        success: { type: 'boolean' },
        current_url: { type: 'string' },
        row_count: { type: 'number' },
        visible_errors: { type: 'array', items: { type: 'string' } },
      },
      required: ['success', 'current_url', 'visible_errors'],
    };
  }

  return {
    type: 'object' as const,
    properties: {
      success: { type: 'boolean' },
      current_url: { type: 'string' },
      visible_errors: { type: 'array', items: { type: 'string' } },
    },
    required: ['success', 'current_url', 'visible_errors'],
  };
}

function buildWarnings(group: FormGroup, trigger: NormalizedUiElement | undefined): WarningNotice[] {
  const warnings: WarningNotice[] = [];

  if (!trigger) {
    warnings.push({
      code: 'MISSING_TRIGGER',
      message: `No obvious trigger found for group "${group.key}"`,
      level: 'warning',
    });
  }

  if (group.fields.some((field) => field.selectorStrategies.length === 0)) {
    warnings.push({
      code: 'FRAGILE_FIELD_SELECTOR',
      message: 'At least one parameter field relies on weak selector fallbacks',
      level: 'warning',
    });
  }

  return warnings;
}

export function synthesizeCommands(
  elements: NormalizedUiElement[],
  semantics: SemanticAnnotation[],
): CommandManifestEntry[] {
  const ctx: SynthContext = {
    semanticsById: new Map(semantics.map((semantic) => [semantic.elementId, semantic])),
  };

  const groups = buildFormGroups(elements);
  const commands: CommandManifestEntry[] = [];
  const usedTriggers = new Set<string>();

  for (const group of groups) {
    const trigger = selectPrimaryTrigger(group, ctx.semanticsById);
    if (trigger) {
      usedTriggers.add(trigger.id);
    }

    if (group.fields.length === 0 && !trigger) {
      continue;
    }

    const intent = inferGroupIntent(group, trigger, ctx);
    const entity = inferGroupEntity(group, trigger, ctx);
    const parameters = buildParameters(group, ctx);
    const steps = buildSteps(group, trigger, parameters);
    const name = buildCommandName(intent, entity);
    const warnings = buildWarnings(group, trigger);
    const triggerConfidence = trigger ? (ctx.semanticsById.get(trigger.id)?.confidence.score ?? 0.5) : 0.4;

    commands.push({
      name,
      description: buildDescription(intent, entity, parameters),
      intent,
      entity,
      parameters,
      steps,
      preconditions: buildPreconditions(intent, parameters),
      postconditions: buildPostconditions(intent),
      returns: buildReturnSchema(intent),
      confirmationRequired: intent === 'delete',
      confidence: makeConfidence(triggerConfidence, [
        `Grouped ${group.fields.length} field(s) with ${group.triggers.length} trigger(s)`,
      ]),
      warnings,
    });
  }

  for (const element of elements.filter((candidate) => isTrigger(candidate) && !usedTriggers.has(candidate.id))) {
    const semantic = ctx.semanticsById.get(element.id);
    const intent = semantic?.intent && semantic.intent !== 'unknown' ? semantic.intent : 'open';
    const entity = semantic?.entity || deriveStandaloneEntity(element);
    commands.push({
      name: buildCommandName(intent, entity),
      description: `Open or activate ${entity ?? 'page control'}`,
      intent,
      entity,
      parameters: {},
      steps: [
        {
          type: 'click',
          targetElementId: element.id,
          selectorStrategies: element.selectorStrategies,
          description: `click ${element.label || element.id}`,
        },
      ],
      preconditions: ['Target control must be visible'],
      postconditions: ['Page state may change after activation'],
      returns: buildReturnSchema(intent),
      confirmationRequired: false,
      confidence: semantic?.confidence ?? makeConfidence(0.5, ['Standalone trigger synthesized']),
      warnings: [],
    });
  }

  return dedupeCommands(commands);
}

function buildDescription(
  intent: ActionIntent,
  entity: string | undefined,
  parameters: Record<string, CommandParameter>,
): string {
  const parameterList = Object.keys(parameters);
  const subject = entity ? entity.replace(/_/g, ' ') : 'page';
  const base =
    intent === 'sign_in'
      ? 'Authenticate with the current application'
      : `${intent.replace(/_/g, ' ')} ${subject}`;

  return parameterList.length > 0 ? `${base} using ${parameterList.join(', ')}` : base;
}

function buildPreconditions(
  intent: ActionIntent,
  parameters: Record<string, CommandParameter>,
): string[] {
  const preconditions = ['Target page must be loaded'];
  if (Object.values(parameters).some((parameter) => parameter.required)) {
    preconditions.push('All required parameters must be provided');
  }
  if (intent === 'sign_in') {
    preconditions.push('Page should be in an unauthenticated state');
  }
  return preconditions;
}

function buildPostconditions(intent: ActionIntent): string[] {
  if (intent === 'sign_in') {
    return ['Authentication outcome should be observable through URL or visible messages'];
  }
  if (intent === 'search' || intent === 'filter') {
    return ['Visible result set may be updated'];
  }
  return ['Page state may change'];
}

function deriveStandaloneEntity(element: NormalizedUiElement): string | undefined {
  const label = lowerText(element.label || element.text);
  if (label.includes('settings')) {
    return 'settings';
  }
  if (label.includes('dashboard')) {
    return 'dashboard';
  }
  return undefined;
}

function dedupeCommands(commands: CommandManifestEntry[]): CommandManifestEntry[] {
  const byName = new Map<string, CommandManifestEntry>();

  for (const command of commands) {
    const existing = byName.get(command.name);
    if (!existing || command.confidence.score > existing.confidence.score) {
      byName.set(command.name, command);
    }
  }

  return [...byName.values()];
}
