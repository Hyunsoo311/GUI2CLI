export type PrimitiveType = 'string' | 'number' | 'boolean' | 'enum';

export type SelectorKind =
  | 'test_id'
  | 'aria_label'
  | 'label'
  | 'name'
  | 'id'
  | 'text'
  | 'href'
  | 'dom_path';

export type ElementCategory =
  | 'text_input'
  | 'email_input'
  | 'password_input'
  | 'search_input'
  | 'textarea'
  | 'select'
  | 'checkbox'
  | 'radio'
  | 'button'
  | 'link'
  | 'tab'
  | 'dialog'
  | 'table'
  | 'list'
  | 'unknown';

export type SemanticRole =
  | 'email'
  | 'password'
  | 'username'
  | 'search_query'
  | 'filter'
  | 'name'
  | 'status'
  | 'submit'
  | 'navigation'
  | 'confirmation'
  | 'unknown';

export type ActionIntent =
  | 'sign_in'
  | 'sign_out'
  | 'search'
  | 'filter'
  | 'create'
  | 'update'
  | 'save'
  | 'delete'
  | 'open'
  | 'navigate'
  | 'submit'
  | 'unknown';

export type ActionStepType = 'fill' | 'select' | 'toggle' | 'click' | 'extract';

export interface ConfidenceScore {
  score: number;
  reasons: string[];
}

export interface WarningNotice {
  code: string;
  message: string;
  level: 'info' | 'warning' | 'error';
}

export interface SelectorStrategy {
  kind: SelectorKind;
  value: string;
  priority: number;
  source: string;
}

export interface RawDomNode {
  tagName: string;
  inputType?: string;
  role?: string;
  text: string;
  visibleText: string;
  placeholder?: string;
  ariaLabel?: string;
  ariaLabelledByText?: string;
  title?: string;
  id?: string;
  name?: string;
  href?: string;
  classes: string[];
  attributes: Record<string, string>;
  labels: string[];
  formId?: string;
  formText?: string;
  sectionText?: string;
  headingText?: string;
  parentText?: string;
  visible: boolean;
  disabled: boolean;
  checked?: boolean;
  required: boolean;
  options?: string[];
  domPath: string;
  rect: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}

export interface NormalizedUiElement {
  id: string;
  category: ElementCategory;
  tagName: string;
  role?: string;
  label: string;
  text: string;
  description?: string;
  placeholder?: string;
  formId?: string;
  groupHint?: string;
  visible: boolean;
  disabled: boolean;
  required: boolean;
  checked?: boolean;
  options?: string[];
  selectorStrategies: SelectorStrategy[];
  raw: RawDomNode;
}

export interface SemanticAnnotation {
  elementId: string;
  role: SemanticRole;
  intent?: ActionIntent;
  entity?: string;
  fieldName?: string;
  description: string;
  confidence: ConfidenceScore;
  warnings: WarningNotice[];
}

export interface CommandParameter {
  name: string;
  type: PrimitiveType;
  required: boolean;
  description: string;
  enumValues?: string[];
  sourceElementId: string;
}

export interface ActionStep {
  type: ActionStepType;
  targetElementId: string;
  selectorStrategies: SelectorStrategy[];
  parameterName?: string;
  value?: string | boolean;
  description: string;
}

export interface CommandError {
  code: string;
  message: string;
  retryable: boolean;
  stepIndex?: number;
  targetElementId?: string;
}

export interface ReturnSchema {
  type: 'object';
  properties: Record<string, unknown>;
  required?: string[];
}

export interface CommandManifestEntry {
  name: string;
  description: string;
  intent: ActionIntent;
  entity?: string;
  parameters: Record<string, CommandParameter>;
  steps: ActionStep[];
  preconditions: string[];
  postconditions: string[];
  returns: ReturnSchema;
  confirmationRequired: boolean;
  confidence: ConfidenceScore;
  warnings: WarningNotice[];
}

export interface PageState {
  url: string;
  title: string;
  formsVisible: string[];
  modalOpen: boolean;
  authenticatedGuess: 'authenticated' | 'unauthenticated' | 'unknown';
  navigationContext?: string;
  availableCommands: string[];
  visibleTables: number;
  visibleDialogs: number;
}

export interface ManifestDocument {
  schemaVersion: string;
  generatedAt: string;
  page: {
    url: string;
    title: string;
  };
  pageState: PageState;
  commands: CommandManifestEntry[];
  warnings: WarningNotice[];
}

export interface ExecutionArtifacts {
  screenshotPath?: string;
  visibleErrors: string[];
  visibleSuccessMessages: string[];
  rowCount?: number;
}

export interface ExecutionResult {
  success: boolean;
  commandName: string;
  currentUrl: string;
  pageTitle: string;
  pageState: PageState;
  artifacts: ExecutionArtifacts;
  warnings: WarningNotice[];
  errors: CommandError[];
}

export interface AnalysisBundle {
  rawNodes: RawDomNode[];
  elements: NormalizedUiElement[];
  semantics: SemanticAnnotation[];
  commands: CommandManifestEntry[];
  pageState: PageState;
  manifest: ManifestDocument;
  warnings: WarningNotice[];
}

export type JsonSchemaType = 'string' | 'number' | 'integer' | 'boolean' | 'object' | 'array';

export interface JsonSchemaProperty {
  type?: JsonSchemaType;
  description?: string;
  enum?: string[];
  items?: JsonSchemaProperty;
  properties?: Record<string, JsonSchemaProperty>;
  required?: string[];
  additionalProperties?: boolean;
}

export interface JsonSchemaObject extends JsonSchemaProperty {
  type: 'object';
  properties: Record<string, JsonSchemaProperty>;
  required?: string[];
  additionalProperties: boolean;
}

export interface OpenAiToolFunction {
  name: string;
  description: string;
  parameters: JsonSchemaObject;
}

export interface OpenAiToolDefinition {
  type: 'function';
  function: OpenAiToolFunction;
}

export interface ToolCallRequest {
  toolName: string;
  arguments: Record<string, unknown>;
}

export interface ToolExecutionMapping {
  toolName: string;
  command: CommandManifestEntry;
  parameters: Record<string, string | boolean>;
}
