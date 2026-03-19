import type { Browser, BrowserContext, Page } from 'playwright';
import { chromium, firefox, webkit } from 'playwright';

export interface BrowserSessionOptions {
  browserName: 'chromium' | 'firefox' | 'webkit';
  headless: boolean;
}

export interface BrowserSession {
  browser: Browser;
  context: BrowserContext;
  page: Page;
}

export async function openBrowserSession(options: BrowserSessionOptions): Promise<BrowserSession> {
  const browserType =
    options.browserName === 'firefox' ? firefox : options.browserName === 'webkit' ? webkit : chromium;

  const browser = await browserType.launch({ headless: options.headless });
  const context = await browser.newContext();
  const page = await context.newPage();

  return { browser, context, page };
}

export async function closeBrowserSession(session: BrowserSession): Promise<void> {
  await session.context.close();
  await session.browser.close();
}
