import type { Page } from 'playwright';

import type { CommandError, CommandManifestEntry, ExecutionResult, WarningNotice } from '../domain/models';
import { inferPageState } from '../state/page-state';
import { analyzePage } from '../pipeline/compile';
import { resolveLocator } from './resolve-locator';

export async function executeCommand(args: {
  page: Page;
  command: CommandManifestEntry;
  parameters: Record<string, string | boolean>;
}): Promise<ExecutionResult> {
  const warnings: WarningNotice[] = [];
  const errors: CommandError[] = [];

  for (const [name, parameter] of Object.entries(args.command.parameters)) {
    if (parameter.required && !(name in args.parameters)) {
      errors.push({
        code: 'MISSING_PARAMETER',
        message: `Required parameter "${name}" was not provided`,
        retryable: false,
      });
    }
  }

  if (args.command.confirmationRequired && args.parameters.confirm !== true) {
    errors.push({
      code: 'CONFIRMATION_REQUIRED',
      message: `Command "${args.command.name}" requires explicit confirmation`,
      retryable: false,
    });
  }

  if (errors.length > 0) {
    return buildResult(args.page, args.command.name, warnings, errors);
  }

  for (const [index, step] of args.command.steps.entries()) {
    const locator = await resolveLocator(args.page, step.selectorStrategies);
    if (!locator) {
      errors.push({
        code: 'ELEMENT_NOT_FOUND',
        message: `Target element "${step.targetElementId}" could not be located`,
        retryable: true,
        stepIndex: index,
        targetElementId: step.targetElementId,
      });
      break;
    }

    try {
      if (step.type === 'fill') {
        await locator.fill(String(args.parameters[step.parameterName ?? ''] ?? ''));
      } else if (step.type === 'select') {
        await locator.selectOption(String(args.parameters[step.parameterName ?? ''] ?? ''));
      } else if (step.type === 'toggle') {
        const value = Boolean(args.parameters[step.parameterName ?? '']);
        if (value) {
          await locator.check();
        } else {
          await locator.uncheck();
        }
      } else if (step.type === 'click') {
        await locator.click();
      } else if (step.type === 'extract') {
        const rowCount = await locator.locator('tbody tr, tr').count();
        warnings.push({
          code: 'ROW_EXTRACTION',
          message: `Observed ${rowCount} visible row(s) after execution`,
          level: 'info',
        });
      }
    } catch (error) {
      errors.push({
        code: 'STEP_EXECUTION_FAILED',
        message: error instanceof Error ? error.message : 'Unknown execution failure',
        retryable: true,
        stepIndex: index,
        targetElementId: step.targetElementId,
      });
      break;
    }
  }

  return buildResult(args.page, args.command.name, warnings, errors);
}

async function buildResult(
  page: Page,
  commandName: string,
  warnings: WarningNotice[],
  errors: CommandError[],
): Promise<ExecutionResult> {
  const title = await page.title();
  const labels = await page.locator('body').innerText().catch(() => '');
  const visibleErrors = labels
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => /\berror|invalid|failed|required\b/i.test(line));
  const visibleSuccessMessages = labels
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => /\bsuccess|welcome|saved|updated|results\b/i.test(line));
  const rowCount = await page.locator('table tbody tr').count().catch(() => 0);
  const analysis = errors.length === 0 ? await analyzePage(page) : null;
  const pageState =
    analysis?.pageState ??
    inferPageState({
      url: page.url(),
      title,
      elements: [],
      semantics: [],
      commands: [],
    });

  if (
    commandName === 'sign_in' &&
    errors.length === 0 &&
    (visibleSuccessMessages.length > 0 || /dashboard|home|account/i.test(page.url()))
  ) {
    pageState.authenticatedGuess = 'authenticated';
  }

  return {
    success: errors.length === 0,
    commandName,
    currentUrl: page.url(),
    pageTitle: title,
    pageState,
    artifacts: {
      visibleErrors,
      visibleSuccessMessages,
      rowCount,
    },
    warnings,
    errors,
  };
}
