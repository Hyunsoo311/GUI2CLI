# GUI2CLI Architecture

GUI2CLI treats a web page as a source interface and compiles visible affordances into a stable command surface for developers and agents.

## Product framing

- **Target users:** AI infrastructure teams, internal tools engineers, automation engineers, QA teams, and open-source developers building agent-facing interfaces on top of existing web apps.
- **Problem statement:** Most web software exposes workflows through visual interaction only. GUI2CLI creates a machine-usable interaction layer even when no first-party API exists.
- **Non-goals:** Desktop automation, mobile-native automation, canvas-first applications, vision-first inference, and full RPA-style workflow recording.
- **Differentiation:** Browser automation executes clicks; GUI2CLI first models the UI, names actions, types parameters, and returns structured results.

## Layered design

1. **Inspection layer**
   - Runs inside Playwright.
   - Extracts visible, actionable, and structurally relevant DOM nodes.
   - Captures attributes, labels, nearby text, and selector candidates.
2. **Normalization layer**
   - Converts raw extracted nodes into normalized element categories.
   - Assigns stable ids and selector strategies.
3. **Semantic interpretation layer**
   - Applies rule-based heuristics to infer field meaning, action intent, entities, and confidence.
4. **Task and action synthesis layer**
   - Groups elements by forms and local context.
   - Produces commands such as `sign_in`, `search_orders`, and `open_settings`.
5. **Manifest generation layer**
   - Serializes the page into a deterministic JSON manifest with parameters, steps, preconditions, postconditions, warnings, and return schemas.
6. **Execution layer**
   - Resolves selector fallbacks and replays synthesized commands against the page.
7. **CLI layer**
   - Exposes inspection, export, debugging, snapshotting, and execution for human developers and agents.

## Repository modules

- `src/browser`: Playwright session lifecycle and target resolution.
- `src/inspection`: Raw DOM extraction.
- `src/normalization`: Canonical UI element mapping.
- `src/semantics`: Rule-based semantic inference.
- `src/synthesis`: Command and step synthesis.
- `src/manifest`: Manifest assembly and schema validation.
- `src/execution`: Command replay and structured results.
- `src/state`: Page state inference and command availability.
- `src/selectors`: Fallback selector strategy management.
- `src/cli.ts`: Public command-line interface.

## Command contract

- Verb-first, snake_case names: `sign_in`, `search_orders`, `create_user`, `open_settings`.
- Deterministic parameters keyed by semantic field or normalized element id.
- Structured return envelope with `success`, `page`, `artifacts`, `warnings`, and `errors`.
- Explicit `preconditions`, `postconditions`, and `confirmation_required`.
- Machine-readable errors with stable codes and retryability.

## MVP limitations

- Heuristic inference only; no ML or OCR.
- No canvas-heavy or drag-and-drop-first flows.
- Selector resolution is resilient but still bounded by DOM stability.
- Command synthesis prefers common form, filter, navigation, and CRUD patterns.
