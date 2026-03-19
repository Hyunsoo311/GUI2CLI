import type { CommandManifestEntry, NormalizedUiElement, PageState, SemanticAnnotation } from '../domain/models';
import { lowerText } from '../utils/text';

export function inferPageState(args: {
  url: string;
  title: string;
  elements: NormalizedUiElement[];
  semantics: SemanticAnnotation[];
  commands: CommandManifestEntry[];
}): PageState {
  const { url, title, elements, semantics, commands } = args;

  const formsVisible = [...new Set(elements.map((element) => element.formId).filter(Boolean))] as string[];
  const visibleDialogs = elements.filter((element) => element.category === 'dialog').length;
  const visibleTables = elements.filter((element) => element.category === 'table').length;
  const authText = lowerText(elements.map((element) => element.label).join(' '));

  let authenticatedGuess: PageState['authenticatedGuess'] = 'unknown';
  if (semantics.some((semantic) => semantic.intent === 'sign_in') || /\bpassword\b/.test(authText)) {
    authenticatedGuess = 'unauthenticated';
  } else if (
    semantics.some((semantic) => semantic.intent === 'sign_out') ||
    /\blogout|sign out\b/.test(authText)
  ) {
    authenticatedGuess = 'authenticated';
  }

  return {
    url,
    title,
    formsVisible,
    modalOpen: visibleDialogs > 0,
    authenticatedGuess,
    navigationContext: inferNavigationContext(title, url),
    availableCommands: commands.map((command) => command.name),
    visibleTables,
    visibleDialogs,
  };
}

function inferNavigationContext(title: string, url: string): string | undefined {
  const titlePart = lowerText(title).split('|')[0]?.trim();
  if (titlePart) {
    return titlePart;
  }

  const path = new URL(url, 'http://localhost').pathname;
  const lastSegment = path.split('/').filter(Boolean).pop();
  return lastSegment || undefined;
}
