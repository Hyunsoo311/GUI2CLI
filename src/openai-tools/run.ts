import type {
  CommandManifestEntry,
  ExecutionResult,
  ToolCallRequest,
  ToolExecutionMapping,
} from '../domain/models';
import type { Page } from 'playwright';

import { executeCommand } from '../execution/engine';

export function mapToolCallToCommandExecution(
  commands: CommandManifestEntry[],
  request: ToolCallRequest,
): ToolExecutionMapping {
  const command = commands.find((candidate) => candidate.name === request.toolName);
  if (!command) {
    throw new Error(`Tool "${request.toolName}" was not found on the current page`);
  }

  const parameters: Record<string, string | boolean> = {};
  for (const [name, value] of Object.entries(request.arguments)) {
    if (typeof value === 'boolean') {
      parameters[name] = value;
      continue;
    }

    if (typeof value === 'number' || typeof value === 'string') {
      parameters[name] = String(value);
      continue;
    }

    if (value == null) {
      continue;
    }

    throw new Error(`Tool argument "${name}" must be a string, number, boolean, or null`);
  }

  return {
    toolName: request.toolName,
    command,
    parameters,
  };
}

export async function executeToolCall(args: {
  page: Page;
  commands: CommandManifestEntry[];
  request: ToolCallRequest;
}): Promise<ExecutionResult> {
  const mapping = mapToolCallToCommandExecution(args.commands, args.request);
  return executeCommand({
    page: args.page,
    command: mapping.command,
    parameters: mapping.parameters,
  });
}
