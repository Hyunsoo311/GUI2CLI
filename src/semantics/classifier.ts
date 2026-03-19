import type {
  ActionIntent,
  NormalizedUiElement,
  SemanticAnnotation,
  SemanticRole,
  WarningNotice,
} from '../domain/models';
import { makeConfidence } from '../utils/confidence';
import { inferEntityName } from '../utils/naming';
import { compactTextParts, lowerText, tokenize } from '../utils/text';

function classifyRole(element: NormalizedUiElement): {
  role: SemanticRole;
  fieldName?: string;
  score: number;
  reason: string;
} {
  const primaryText = lowerText(
    compactTextParts([
      element.label,
      element.text,
      element.placeholder,
      element.raw.name,
      element.raw.id,
    ]),
  );
  const contextText = lowerText(compactTextParts([element.raw.formText, element.raw.sectionText]));

  if (element.category === 'button') {
    return { role: 'submit', score: 0.72, reason: 'Button categorized as submit control' };
  }
  if (element.category === 'link' || element.category === 'tab') {
    return { role: 'navigation', score: 0.74, reason: 'Navigation control detected' };
  }

  if (element.category === 'password_input' || /\bpassword|passcode\b/.test(primaryText)) {
    return {
      role: 'password',
      fieldName: 'password',
      score: 0.97,
      reason: 'Password markers matched',
    };
  }
  if (element.category === 'email_input' || /\bemail\b/.test(primaryText)) {
    return { role: 'email', fieldName: 'email', score: 0.95, reason: 'Email markers matched' };
  }
  if (/\bemail\b/.test(contextText) && element.category === 'text_input') {
    return {
      role: 'email',
      fieldName: 'email',
      score: 0.63,
      reason: 'Contextual email marker matched',
    };
  }
  if (/\busername|user name|login\b/.test(primaryText)) {
    return {
      role: 'username',
      fieldName: 'username',
      score: 0.84,
      reason: 'Username markers matched',
    };
  }
  if (element.category === 'search_input' || /\bsearch|query|find|lookup\b/.test(primaryText)) {
    return {
      role: 'search_query',
      fieldName: 'query',
      score: 0.9,
      reason: 'Search markers matched',
    };
  }
  if (element.category === 'select' && /\bstatus|state\b/.test(primaryText)) {
    return { role: 'status', fieldName: 'status', score: 0.79, reason: 'Status markers matched' };
  }
  if (element.category === 'checkbox' || element.category === 'radio') {
    return {
      role: 'confirmation',
      fieldName: 'confirmed',
      score: 0.62,
      reason: 'Binary control detected',
    };
  }
  if (/\bfilter|from|to|sort\b/.test(primaryText)) {
    return { role: 'filter', fieldName: 'filter', score: 0.73, reason: 'Filter markers matched' };
  }
  if (/\bname\b/.test(primaryText)) {
    return { role: 'name', fieldName: 'name', score: 0.66, reason: 'Name markers matched' };
  }

  return { role: 'unknown', score: 0.35, reason: 'No high-confidence heuristic matched' };
}

function classifyIntent(element: NormalizedUiElement): {
  intent: ActionIntent;
  score: number;
  reason: string;
} {
  const text = lowerText(
    compactTextParts([element.label, element.text, element.raw.title, element.raw.headingText]),
  );

  if (/\bsign in|log in|login\b/.test(text)) {
    return { intent: 'sign_in', score: 0.96, reason: 'Authentication button text matched' };
  }
  if (/\bsign out|log out|logout\b/.test(text)) {
    return { intent: 'sign_out', score: 0.95, reason: 'Logout markers matched' };
  }
  if (/\bsearch|find|lookup\b/.test(text)) {
    return { intent: 'search', score: 0.9, reason: 'Search markers matched' };
  }
  if (/\bfilter|apply filters|refine\b/.test(text)) {
    return { intent: 'filter', score: 0.84, reason: 'Filter markers matched' };
  }
  if (/\bcreate|new|add\b/.test(text)) {
    return { intent: 'create', score: 0.87, reason: 'Create markers matched' };
  }
  if (/\bupdate|edit\b/.test(text)) {
    return { intent: 'update', score: 0.84, reason: 'Update markers matched' };
  }
  if (/\bsave\b/.test(text)) {
    return { intent: 'save', score: 0.82, reason: 'Save markers matched' };
  }
  if (/\bdelete|remove\b/.test(text)) {
    return { intent: 'delete', score: 0.88, reason: 'Delete markers matched' };
  }
  if (/\bopen|view|settings|profile|dashboard\b/.test(text)) {
    return { intent: 'open', score: 0.76, reason: 'Navigation/open markers matched' };
  }
  if (element.category === 'link' || element.category === 'tab') {
    return { intent: 'navigate', score: 0.64, reason: 'Navigational element detected' };
  }
  if (element.category === 'button') {
    return { intent: 'submit', score: 0.51, reason: 'Button defaulted to submit' };
  }

  return { intent: 'unknown', score: 0.3, reason: 'No explicit action intent matched' };
}

function inferEntity(element: NormalizedUiElement): string | undefined {
  const sources = [
    element.raw.headingText,
    element.raw.formId,
    element.raw.name,
    element.raw.id,
    element.raw.labels[0],
    element.raw.sectionText,
  ];

  for (const source of sources) {
    const tokens = tokenize(source ?? '').filter((token) => !['sign', 'in', 'log', 'search'].includes(token));
    const entity = inferEntityName(tokens.join(' '));
    if (entity) {
      return entity;
    }
  }

  return undefined;
}

export function classifyElements(elements: NormalizedUiElement[]): SemanticAnnotation[] {
  return elements.map((element) => {
    const warnings: WarningNotice[] = [];
    const roleResult = classifyRole(element);
    const intentResult = classifyIntent(element);
    const entity = inferEntity(element);
    const confidenceScore =
      element.category === 'button' || element.category === 'link' || element.category === 'tab'
        ? (roleResult.score + intentResult.score) / 2
        : roleResult.score * 0.7 + intentResult.score * 0.3;

    if (element.selectorStrategies.length === 0) {
      warnings.push({
        code: 'WEAK_SELECTOR_STRATEGY',
        message: `Element ${element.id} has no selector fallback candidates`,
        level: 'warning',
      });
    }

    return {
      elementId: element.id,
      role: roleResult.role,
      intent: intentResult.intent,
      entity,
      fieldName: roleResult.fieldName,
      description: compactTextParts([
        `Role: ${roleResult.role}`,
        intentResult.intent !== 'unknown' ? `intent: ${intentResult.intent}` : undefined,
        entity ? `entity: ${entity}` : undefined,
      ]),
      confidence: makeConfidence(confidenceScore, [
        roleResult.reason,
        intentResult.reason,
      ]),
      warnings,
    };
  });
}
