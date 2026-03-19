import type {
  CommandManifestEntry,
  CommandParameter,
  JsonSchemaObject,
  JsonSchemaProperty,
  PrimitiveType,
} from '../domain/models';

function parameterTypeToJsonSchemaType(type: PrimitiveType): JsonSchemaProperty['type'] {
  switch (type) {
    case 'boolean':
      return 'boolean';
    case 'number':
      return 'number';
    case 'enum':
    case 'string':
    default:
      return 'string';
  }
}

function buildParameterSchema(parameter: CommandParameter): JsonSchemaProperty {
  const schema: JsonSchemaProperty = {
    type: parameterTypeToJsonSchemaType(parameter.type),
    description: parameter.description,
  };

  if (parameter.type === 'enum' && parameter.enumValues) {
    schema.enum = parameter.enumValues;
  }

  return schema;
}

function buildToolDescription(command: CommandManifestEntry): string {
  const descriptionParts = [command.description];

  if (command.preconditions.length > 0) {
    descriptionParts.push(`Preconditions: ${command.preconditions.join('; ')}`);
  }

  if (command.postconditions.length > 0) {
    descriptionParts.push(`Postconditions: ${command.postconditions.join('; ')}`);
  }

  if (command.confirmationRequired) {
    descriptionParts.push('Requires confirm=true before execution.');
  }

  return descriptionParts.join(' ');
}

export function commandToToolParameters(command: CommandManifestEntry): JsonSchemaObject {
  const properties: JsonSchemaObject['properties'] = {};
  const required: string[] = [];

  for (const parameter of Object.values(command.parameters)) {
    properties[parameter.name] = buildParameterSchema(parameter);
    if (parameter.required) {
      required.push(parameter.name);
    }
  }

  if (command.confirmationRequired) {
    properties.confirm = {
      type: 'boolean',
      description: 'Explicit confirmation required before this tool can run.',
    };
    required.push('confirm');
  }

  return {
    type: 'object',
    properties,
    required: required.length > 0 ? required : undefined,
    additionalProperties: false,
  };
}

export function commandToToolFunction(command: CommandManifestEntry) {
  return {
    name: command.name,
    description: buildToolDescription(command),
    parameters: commandToToolParameters(command),
  };
}
