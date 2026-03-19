# GUI2CLI

GUI2CLI is an open-source alpha prototype that inspects a live web GUI and compiles it into an agent-usable command surface. It turns visible interface affordances into a CLI, a structured manifest, selector fallback strategies, executable command steps, and OpenAI-compatible tool definitions.

## Product summary

- **Target users:** AI platform teams, internal tools developers, QA engineers, automation engineers, and open-source developers who need a machine-usable layer on top of existing web applications.
- **Problem:** Most software exposes workflows visually for humans but not structurally for agents unless a dedicated API already exists.
- **Approach:** GUI2CLI treats the GUI as the source interface and compiles it into commands with typed parameters, execution steps, return schemas, and page-state awareness.
- **v0.2 milestone:** In addition to the native manifest and CLI, GUI2CLI now exports synthesized commands as OpenAI-style tool/function definitions and can execute tool calls back through the existing engine.
- **Non-goals:** Desktop apps, native mobile apps, canvas-first interfaces, OCR-first interaction, and full RPA workflow recording.
- **Different from browser automation:** Browser automation executes interactions. GUI2CLI first discovers, names, types, validates, and exposes actions as a stable interaction contract.

## MVP scope

Supported in this repository:

- Static and dynamic websites
- Forms, inputs, buttons, links, dropdowns, checkboxes, radios, textareas
- Tables and search/filter pages
- Basic login flows
- Manifest export
- Command execution through Playwright

Explicitly out of scope for the MVP:

- Desktop apps
- Native mobile apps
- Canvas-heavy UIs
- Drag-and-drop-heavy flows
- ML or computer-vision-first inference

## Architecture

The system is intentionally layered:

1. **Inspection layer:** Extract raw DOM and visible UI signals in Playwright.
2. **Normalization layer:** Convert raw nodes into normalized UI elements and selector strategies.
3. **Semantic interpretation layer:** Apply rule-based heuristics using text, labels, attributes, roles, and context.
4. **Task and action synthesis layer:** Group elements into higher-level commands such as `sign_in` and `search_orders`.
5. **Manifest generation layer:** Emit a deterministic JSON manifest with parameters, steps, preconditions, postconditions, and return schemas.
6. **Tool export layer:** Convert synthesized commands into OpenAI-compatible tool definitions with JSON Schema parameters.
7. **Execution layer:** Resolve selectors with fallbacks and replay synthesized commands.
8. **CLI layer:** Expose inspection, export, list, run, debug, snapshot, tool export, and tool execution workflows.

More detail lives in [docs/architecture.md](docs/architecture.md).

## Repository structure

```text
gui2cli/
├─ docs/
│  └─ architecture.md
├─ examples/
│  ├─ demo-pages/
│  │  ├─ login.html
│  │  └─ orders.html
│  └─ README.md
├─ schemas/
│  └─ gui2cli-manifest.schema.json
├─ src/
│  ├─ browser/
│  │  ├─ session.ts
│  │  └─ targets.ts
│  ├─ domain/
│  │  └─ models.ts
│  ├─ execution/
│  │  ├─ engine.ts
│  │  └─ resolve-locator.ts
│  ├─ openai-tools/
│  │  ├─ export.ts
│  │  ├─ run.ts
│  │  └─ schema.ts
│  ├─ inspection/
│  │  └─ extractor.ts
│  ├─ manifest/
│  │  ├─ generate.ts
│  │  └─ schema.ts
│  ├─ normalization/
│  │  └─ normalize.ts
│  ├─ pipeline/
│  │  └─ compile.ts
│  ├─ selectors/
│  │  └─ strategy.ts
│  ├─ semantics/
│  │  └─ classifier.ts
│  ├─ state/
│  │  └─ page-state.ts
│  ├─ synthesis/
│  │  └─ actions.ts
│  ├─ utils/
│  │  ├─ confidence.ts
│  │  ├─ naming.ts
│  │  └─ text.ts
│  ├─ cli.ts
│  └─ index.ts
├─ tests/
│  ├─ classifier.test.ts
│  ├─ helpers.ts
│  ├─ manifest-generation.test.ts
│  └─ naming.test.ts
├─ .gitignore
├─ .prettierrc.json
├─ eslint.config.js
├─ LICENSE
├─ package.json
├─ README.md
├─ tsconfig.json
└─ vitest.config.ts
```

## Core domain model

The public model centers on these types:

- `RawDomNode`: raw extraction payload from the DOM and browser context
- `NormalizedUiElement`: canonical element record with category and selector fallbacks
- `SemanticAnnotation`: rule-based meaning, inferred intent, entity, and confidence
- `ActionStep`: executable step such as `fill`, `select`, `toggle`, `click`, or `extract`
- `CommandManifestEntry`: stable command contract with parameters, steps, conditions, returns, confidence, and warnings
- `OpenAiToolDefinition`: OpenAI-compatible tool/function definition
- `ToolCallRequest` / `ToolExecutionMapping`: adapter types that connect tool calls back into the execution engine
- `ExecutionResult`: structured outcome with page state, artifacts, warnings, and machine-readable errors
- `PageState`: current URL, title, auth guess, modal state, tables, forms, and available commands
- `SelectorStrategy`: ordered fallback plan across test id, accessible name, labels, ids, text, href, and DOM path

See [src/domain/models.ts](src/domain/models.ts) for the full definitions.

## Command contract

Generated commands follow a stable grammar:

- Verb-first snake case naming: `sign_in`, `search_orders`, `create_user`, `open_settings`
- Typed parameters with required flags and source-element traceability
- Deterministic result envelope from the execution engine
- Explicit `preconditions`, `postconditions`, and `confirmationRequired`
- Structured errors such as:

```json
{
  "code": "ELEMENT_NOT_FOUND",
  "message": "Target element could not be located",
  "retryable": true
}
```

## Manifest format

The repository includes:

- Zod validation in `src/manifest/schema.ts`
- Published JSON Schema in `schemas/gui2cli-manifest.schema.json`
- OpenAI-compatible tool export in `src/openai-tools/export.ts`

Example command manifest entry:

```json
{
  "name": "sign_in",
  "description": "Authenticate with the current application using email, password",
  "intent": "sign_in",
  "parameters": {
    "email": {
      "name": "email",
      "type": "string",
      "required": false,
      "description": "Email",
      "sourceElementId": "email_input_email"
    },
    "password": {
      "name": "password",
      "type": "string",
      "required": true,
      "description": "Password",
      "sourceElementId": "password_input_password"
    }
  },
  "steps": [
    { "type": "fill", "targetElementId": "email_input_email", "parameterName": "email" },
    { "type": "fill", "targetElementId": "password_input_password", "parameterName": "password" },
    { "type": "click", "targetElementId": "button_sign_in" }
  ],
  "preconditions": ["Target page must be loaded", "All required parameters must be provided"],
  "postconditions": ["Authentication outcome should be observable through URL or visible messages"],
  "returns": {
    "type": "object",
    "properties": {
      "success": { "type": "boolean" },
      "current_url": { "type": "string" },
      "authenticated_guess": { "type": "string" },
      "visible_errors": { "type": "array" }
    }
  },
  "confirmationRequired": false
}
```

## CLI

Commands exposed by the MVP:

- `inspect <target>`: inspect the page and summarize extracted elements and inferred page state
- `export <target>`: generate the manifest and print it or write it to disk
- `export-tools <target>`: generate OpenAI-compatible tool definitions and print them or write them to disk
- `list-commands <target>`: list synthesized commands and parameters
- `run <target> <commandName>`: execute a generated command back against the original GUI
- `run-tool <target> <toolName>`: execute an exported tool call back through the current execution engine
- `debug <target>`: dump raw extraction, normalized elements, semantics, and commands as JSON
- `snapshot <target>`: save manifest, inspection output, and a screenshot

### CLI examples

```bash
npm install
npm run prepare:browser
npm run build

node dist/cli.js inspect examples/demo-pages/login.html
node dist/cli.js export examples/demo-pages/login.html --output .gui2cli/login.manifest.json
node dist/cli.js export-tools examples/demo-pages/login.html --output .gui2cli/login.tools.json
node dist/cli.js list-commands examples/demo-pages/orders.html
node dist/cli.js run examples/demo-pages/login.html sign_in --arg email=demo@example.com --arg password=secret123
node dist/cli.js run-tool examples/demo-pages/login.html sign_in --args-json "{\"email\":\"demo@example.com\",\"password\":\"secret123\"}"
node dist/cli.js run examples/demo-pages/orders.html search_orders --arg query=alex --arg status=paid
node dist/cli.js run-tool examples/demo-pages/orders.html search_orders --args-json "{\"query\":\"alex\",\"status\":\"paid\"}"
node dist/cli.js snapshot examples/demo-pages/orders.html --dir .gui2cli/orders-snapshot
```

## Tool export

`export-tools` emits OpenAI-style function tools without replacing the existing manifest. The tool name stays aligned with the synthesized command name so the exported schema and execution path remain stable.

Example login tool definition:

```json
[
  {
    "type": "function",
    "function": {
      "name": "sign_in",
      "description": "Authenticate with the current application using email, password Preconditions: Target page must be loaded; All required parameters must be provided; Page should be in an unauthenticated state Postconditions: Authentication outcome should be observable through URL or visible messages",
      "parameters": {
        "type": "object",
        "properties": {
          "email": {
            "type": "string",
            "description": "Email you@example.com email email"
          },
          "password": {
            "type": "string",
            "description": "Password •••••••• password password"
          }
        },
        "required": ["email", "password"],
        "additionalProperties": false
      }
    }
  }
]
```

### Example execution flow

1. Inspect a page and export its native manifest.
2. Export OpenAI-compatible tools from the same synthesized commands.
3. Let an LLM choose a tool and provide JSON arguments.
4. Execute the tool call with `run-tool`, which maps the tool name and arguments back to the existing command engine.

Example:

```bash
node dist/cli.js export examples/demo-pages/login.html
node dist/cli.js export-tools examples/demo-pages/login.html
node dist/cli.js run-tool examples/demo-pages/login.html sign_in --args-json "{\"email\":\"demo@example.com\",\"password\":\"secret123\"}"
```

## Quick start

```bash
npm install
npm run prepare:browser
npm run build
npm test
```

## Demos

### Login page

`examples/demo-pages/login.html` contains:

- Email input
- Password input
- Sign In button
- Client-side validation and success state

Expected synthesized command:

- `sign_in --arg email=<string> --arg password=<string>`

Expected exported tool:

- `sign_in(email: string, password: string)`

### Orders search page

`examples/demo-pages/orders.html` contains:

- Search input
- Status select
- Search button
- Orders table

Expected synthesized command:

- `search_orders --arg query=<string> --arg status=<string>`

Expected exported tool:

- `search_orders(query: string, status: string)`

## Heuristic rules in the MVP

The MVP is explicitly rule-based. It uses:

- Visible text
- Associated labels
- Placeholder text
- `aria-label` and `aria-labelledby`
- `name` and `id`
- Button text
- Nearby form and section text
- Element role and input type
- Form grouping and DOM ancestry

Each semantic annotation and command carries a confidence score and warnings.

## Selector strategy

GUI2CLI does not rely on a single fragile selector. It stores ordered fallback strategies:

1. `data-testid` or similar stable custom attributes
2. Accessible names from `aria-label` or `aria-labelledby`
3. Associated labels
4. `name`
5. `id`
6. Visible text
7. `href` for links
8. DOM path fallback

## Development

Scripts:

- `npm run build`
- `npm run clean`
- `npm run typecheck`
- `npm run lint`
- `npm run format`
- `npm test`
- `npm run prepare:browser`

## Limitations

- Command synthesis is heuristic and intentionally conservative.
- Dynamic SPAs without stable text or accessible metadata will produce weaker manifests.
- Execution currently reuses inferred selectors from the same page state and does not persist long-lived sessions.
- Return schemas are deterministic but intentionally generic in the MVP.
- There is no plugin system yet.
- Tool export targets the OpenAI function/tool shape, but does not yet emit provider-specific variants beyond that schema.

## Roadmap

Near-term milestones:

1. Improve grouping for multi-step flows, modals, and tabs.
2. Add authenticated session support and saved browser storage state.
3. Export OpenAI tool-calling and MCP-friendly schemas.
4. Add page graph generation for workflow traversal.
5. Introduce page adapters and plugin heuristics for domains like admin panels and e-commerce.
6. Add optional LLM-assisted relabeling behind a clearly separated semantic enhancement layer.

## Extension ideas

- LLM-assisted semantic relabeling after rule-based baseline inference
- Reusable page adapters for common products and design systems
- Workflow graphs connecting commands across pages
- Agent memory integration for session context and historical command success
- Authenticated session handling with persisted storage state
- Plugin hooks for domain-specific heuristics and selector policies

## Status

This repository is an alpha bootstrap with a runnable architecture, demo pages, a real CLI surface, typed manifest contracts, and initial tests. It is designed to be readable, hackable, and extendable by other engineers.
