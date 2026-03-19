import type { Locator, Page } from 'playwright';

import type { SelectorStrategy } from '../domain/models';

export async function resolveLocator(page: Page, strategies: SelectorStrategy[]): Promise<Locator | null> {
  for (const strategy of [...strategies].sort((left, right) => left.priority - right.priority)) {
    const locator = buildLocator(page, strategy);
    if (!locator) {
      continue;
    }

    if ((await locator.count()) > 0) {
      return locator.first();
    }
  }

  return null;
}

function buildLocator(page: Page, strategy: SelectorStrategy): Locator | null {
  switch (strategy.kind) {
    case 'test_id':
      return page.getByTestId(strategy.value);
    case 'aria_label':
    case 'label':
      return page.getByLabel(strategy.value, { exact: false });
    case 'name':
      return page.locator(`[name="${escapeQuotes(strategy.value)}"]`);
    case 'id':
      return page.locator(`#${escapeCssId(strategy.value)}`);
    case 'text':
      return page.getByText(strategy.value, { exact: false });
    case 'href':
      return page.locator(`a[href="${escapeQuotes(strategy.value)}"]`);
    case 'dom_path':
      return page.locator(strategy.value);
    default:
      return null;
  }
}

function escapeQuotes(value: string): string {
  return value.replace(/"/g, '\\"');
}

function escapeCssId(value: string): string {
  return value.replace(/([!"#$%&'()*+,./:;<=>?@[\]^`{|}~])/g, '\\$1');
}
