import type { CommandManifestEntry, OpenAiToolDefinition } from '../domain/models';
import { commandToToolFunction } from './schema';

export function exportCommandAsTool(command: CommandManifestEntry): OpenAiToolDefinition {
  return {
    type: 'function',
    function: commandToToolFunction(command),
  };
}

export function exportCommandsAsTools(commands: CommandManifestEntry[]): OpenAiToolDefinition[] {
  return commands.map(exportCommandAsTool);
}
