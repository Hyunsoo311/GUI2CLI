#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';

import { Command } from 'commander';

import { closeBrowserSession, openBrowserSession } from './browser/session';
import { resolveTarget } from './browser/targets';
import { executeCommand } from './execution/engine';
import { exportCommandsAsTools } from './openai-tools/export';
import { executeToolCall } from './openai-tools/run';
import { analyzePage } from './pipeline/compile';

type BrowserName = 'chromium' | 'firefox' | 'webkit';

interface CommonOptions {
  browser: BrowserName;
  headed?: boolean;
  timeout: string;
}

function createProgram(): Command {
  const program = new Command();

  program
    .name('gui2cli')
    .description('Compile web GUI affordances into a machine-usable command surface.')
    .version('0.2.0');

  program
    .command('inspect')
    .argument('<target>', 'URL or local HTML file')
    .option('--browser <browser>', 'browser engine', 'chromium')
    .option('--headed', 'run in headed mode', false)
    .option('--timeout <ms>', 'navigation timeout in milliseconds', '15000')
    .option('--json', 'emit JSON output', false)
    .action(async (target: string, options: CommonOptions & { json: boolean }) => {
      await withPage(target, options, async (page) => {
        const analysis = await analyzePage(page);
        const payload = {
          page: analysis.manifest.page,
          pageState: analysis.pageState,
          elementCount: analysis.elements.length,
          elements: analysis.elements.map((element) => ({
            id: element.id,
            category: element.category,
            label: element.label,
            formId: element.formId,
          })),
          warnings: analysis.warnings,
        };

        if (options.json) {
          printJson(payload);
          return;
        }

        console.log(`Page: ${analysis.manifest.page.title}`);
        console.log(`URL: ${analysis.manifest.page.url}`);
        console.log(`Elements: ${analysis.elements.length}`);
        console.log(`Commands: ${analysis.commands.map((command) => command.name).join(', ') || 'none'}`);
      });
    });

  program
    .command('export')
    .argument('<target>', 'URL or local HTML file')
    .option('--browser <browser>', 'browser engine', 'chromium')
    .option('--headed', 'run in headed mode', false)
    .option('--timeout <ms>', 'navigation timeout in milliseconds', '15000')
    .option('-o, --output <file>', 'write manifest to file')
    .action(async (target: string, options: CommonOptions & { output?: string }) => {
      await withPage(target, options, async (page) => {
        const analysis = await analyzePage(page);
        const content = JSON.stringify(analysis.manifest, null, 2);

        if (options.output) {
          await fs.mkdir(path.dirname(options.output), { recursive: true });
          await fs.writeFile(options.output, content, 'utf8');
          console.log(`Wrote manifest to ${options.output}`);
          return;
        }

        console.log(content);
      });
    });

  program
    .command('export-tools')
    .argument('<target>', 'URL or local HTML file')
    .option('--browser <browser>', 'browser engine', 'chromium')
    .option('--headed', 'run in headed mode', false)
    .option('--timeout <ms>', 'navigation timeout in milliseconds', '15000')
    .option('-o, --output <file>', 'write tool definitions to file')
    .action(async (target: string, options: CommonOptions & { output?: string }) => {
      await withPage(target, options, async (page) => {
        const analysis = await analyzePage(page);
        const tools = exportCommandsAsTools(analysis.commands);
        const content = JSON.stringify(tools, null, 2);

        if (options.output) {
          await fs.mkdir(path.dirname(options.output), { recursive: true });
          await fs.writeFile(options.output, content, 'utf8');
          console.log(`Wrote tool definitions to ${options.output}`);
          return;
        }

        console.log(content);
      });
    });

  program
    .command('list-commands')
    .argument('<target>', 'URL or local HTML file')
    .option('--browser <browser>', 'browser engine', 'chromium')
    .option('--headed', 'run in headed mode', false)
    .option('--timeout <ms>', 'navigation timeout in milliseconds', '15000')
    .option('--json', 'emit JSON output', false)
    .action(async (target: string, options: CommonOptions & { json: boolean }) => {
      await withPage(target, options, async (page) => {
        const analysis = await analyzePage(page);

        if (options.json) {
          printJson(analysis.commands);
          return;
        }

        for (const command of analysis.commands) {
          const parameters = Object.keys(command.parameters).join(', ') || 'none';
          console.log(`${command.name}  (${command.intent})`);
          console.log(`  description: ${command.description}`);
          console.log(`  parameters: ${parameters}`);
          console.log(`  confidence: ${command.confidence.score}`);
        }
      });
    });

  program
    .command('run')
    .argument('<target>', 'URL or local HTML file')
    .argument('<commandName>', 'generated command name to execute')
    .option('--browser <browser>', 'browser engine', 'chromium')
    .option('--headed', 'run in headed mode', false)
    .option('--timeout <ms>', 'navigation timeout in milliseconds', '15000')
    .option('--arg <pair...>', 'parameter values as key=value')
    .option('--args-json <json>', 'parameter values as JSON object')
    .option('--confirm', 'explicit confirmation for destructive commands', false)
    .option('--json', 'emit JSON output', false)
    .action(
      async (
        target: string,
        commandName: string,
        options: CommonOptions & {
          arg?: string[];
          argsJson?: string;
          confirm: boolean;
          json: boolean;
        },
      ) => {
        await withPage(target, options, async (page) => {
          const analysis = await analyzePage(page);
          const command = analysis.commands.find((candidate) => candidate.name === commandName);

          if (!command) {
            throw new Error(`Command "${commandName}" was not found on the current page`);
          }

          const parameters = parseRunParameters(options.arg, options.argsJson);
          if (options.confirm) {
            parameters.confirm = true;
          }

          const result = await executeCommand({
            page,
            command,
            parameters,
          });

          if (options.json) {
            printJson(result);
            return;
          }

          console.log(`Command: ${result.commandName}`);
          console.log(`Success: ${result.success}`);
          console.log(`Current URL: ${result.currentUrl}`);
          if (result.errors.length > 0) {
            console.log(`Errors: ${result.errors.map((error) => error.code).join(', ')}`);
          }
        });
      },
    );

  program
    .command('run-tool')
    .argument('<target>', 'URL or local HTML file')
    .argument('<toolName>', 'generated OpenAI-compatible tool name to execute')
    .option('--browser <browser>', 'browser engine', 'chromium')
    .option('--headed', 'run in headed mode', false)
    .option('--timeout <ms>', 'navigation timeout in milliseconds', '15000')
    .option('--arg <pair...>', 'tool arguments as key=value')
    .option('--args-json <json>', 'tool arguments as JSON object')
    .option('--json', 'emit JSON output', false)
    .action(
      async (
        target: string,
        toolName: string,
        options: CommonOptions & {
          arg?: string[];
          argsJson?: string;
          json: boolean;
        },
      ) => {
        await withPage(target, options, async (page) => {
          const analysis = await analyzePage(page);
          const result = await executeToolCall({
            page,
            commands: analysis.commands,
            request: {
              toolName,
              arguments: parseToolArguments(options.arg, options.argsJson),
            },
          });

          if (options.json) {
            printJson(result);
            return;
          }

          console.log(`Tool: ${toolName}`);
          console.log(`Success: ${result.success}`);
          console.log(`Current URL: ${result.currentUrl}`);
          if (result.errors.length > 0) {
            console.log(`Errors: ${result.errors.map((error) => error.code).join(', ')}`);
          }
        });
      },
    );

  program
    .command('debug')
    .argument('<target>', 'URL or local HTML file')
    .option('--browser <browser>', 'browser engine', 'chromium')
    .option('--headed', 'run in headed mode', false)
    .option('--timeout <ms>', 'navigation timeout in milliseconds', '15000')
    .action(async (target: string, options: CommonOptions) => {
      await withPage(target, options, async (page) => {
        const analysis = await analyzePage(page);
        printJson({
          rawNodes: analysis.rawNodes,
          elements: analysis.elements,
          semantics: analysis.semantics,
          commands: analysis.commands,
          pageState: analysis.pageState,
        });
      });
    });

  program
    .command('snapshot')
    .argument('<target>', 'URL or local HTML file')
    .option('--browser <browser>', 'browser engine', 'chromium')
    .option('--headed', 'run in headed mode', false)
    .option('--timeout <ms>', 'navigation timeout in milliseconds', '15000')
    .option('--dir <directory>', 'output directory', '.gui2cli')
    .action(async (target: string, options: CommonOptions & { dir: string }) => {
      await withPage(target, options, async (page) => {
        const analysis = await analyzePage(page);
        const outputDir = path.resolve(process.cwd(), options.dir);
        await fs.mkdir(outputDir, { recursive: true });

        const manifestPath = path.join(outputDir, 'manifest.json');
        const inspectionPath = path.join(outputDir, 'inspection.json');
        const screenshotPath = path.join(outputDir, 'page.png');

        await fs.writeFile(manifestPath, JSON.stringify(analysis.manifest, null, 2), 'utf8');
        await fs.writeFile(
          inspectionPath,
          JSON.stringify(
            {
              rawNodes: analysis.rawNodes,
              elements: analysis.elements,
              semantics: analysis.semantics,
              pageState: analysis.pageState,
            },
            null,
            2,
          ),
          'utf8',
        );
        await page.screenshot({ path: screenshotPath, fullPage: true });

        console.log(`Snapshot saved to ${outputDir}`);
      });
    });

  return program;
}

async function withPage(
  target: string,
  options: CommonOptions,
  callback: (page: Awaited<ReturnType<typeof openBrowserSession>>['page']) => Promise<void>,
) {
  const session = await openBrowserSession({
    browserName: options.browser,
    headless: !options.headed,
  });

  try {
    await session.page.goto(resolveTarget(target), {
      waitUntil: 'load',
      timeout: Number(options.timeout),
    });
    await callback(session.page);
  } finally {
    await closeBrowserSession(session);
  }
}

function parseRunParameters(
  keyValuePairs: string[] | undefined,
  argsJson: string | undefined,
): Record<string, string | boolean> {
  const parameters: Record<string, string | boolean> = {};

  if (argsJson) {
    const parsed = JSON.parse(argsJson) as Record<string, string | boolean>;
    Object.assign(parameters, parsed);
  }

  for (const pair of keyValuePairs ?? []) {
    const [rawKey, ...rest] = pair.split('=');
    const key = rawKey?.trim();
    if (!key || rest.length === 0) {
      continue;
    }

    const rawValue = rest.join('=').trim();
    parameters[key] = rawValue === 'true' ? true : rawValue === 'false' ? false : rawValue;
  }

  return parameters;
}

function parseToolArguments(
  keyValuePairs: string[] | undefined,
  argsJson: string | undefined,
): Record<string, unknown> {
  const argumentsRecord: Record<string, unknown> = {};

  if (argsJson) {
    const parsed = JSON.parse(argsJson) as Record<string, unknown>;
    Object.assign(argumentsRecord, parsed);
  }

  for (const pair of keyValuePairs ?? []) {
    const [rawKey, ...rest] = pair.split('=');
    const key = rawKey?.trim();
    if (!key || rest.length === 0) {
      continue;
    }

    const rawValue = rest.join('=').trim();
    argumentsRecord[key] = coerceCliScalar(rawValue);
  }

  return argumentsRecord;
}

function coerceCliScalar(rawValue: string): string | number | boolean {
  if (rawValue === 'true') {
    return true;
  }
  if (rawValue === 'false') {
    return false;
  }
  if (/^-?\d+(\.\d+)?$/.test(rawValue)) {
    return Number(rawValue);
  }
  return rawValue;
}

function printJson(value: unknown) {
  console.log(JSON.stringify(value, null, 2));
}

async function main() {
  const program = createProgram();
  await program.parseAsync(process.argv);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
