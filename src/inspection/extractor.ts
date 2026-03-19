import type { Page } from 'playwright';

import type { RawDomNode } from '../domain/models';

export async function extractRawDomNodes(page: Page): Promise<RawDomNode[]> {
  const nodes = await page.evaluate(() => {
    const interactiveSelector = [
      'input',
      'button',
      'select',
      'textarea',
      'a[href]',
      '[role="button"]',
      '[role="link"]',
      '[role="tab"]',
      '[role="dialog"]',
      'table',
      '[contenteditable="true"]',
    ].join(', ');

    const normalize = (value: string | null | undefined) => (value ?? '').replace(/\s+/g, ' ').trim();

    const isVisible = (element: Element) => {
      const style = window.getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      return !(
        style.display === 'none' ||
        style.visibility === 'hidden' ||
        Number(style.opacity) === 0 ||
        rect.width === 0 ||
        rect.height === 0
      );
    };

    const textFromIds = (ids: string | null) => {
      if (!ids) {
        return '';
      }

      return ids
        .split(/\s+/g)
        .map((id) => document.getElementById(id))
        .filter((node): node is HTMLElement => Boolean(node))
        .map((node) => normalize(node.innerText || node.textContent))
        .filter(Boolean)
        .join(' ');
    };

    const buildDomPath = (element: Element) => {
      const segments: string[] = [];
      let current: Element | null = element;

      while (current && current.tagName.toLowerCase() !== 'html') {
        const tag = current.tagName.toLowerCase();
        const currentTagName = current.tagName;
        const parent: Element | null = current.parentElement;
        if (!parent) {
          segments.unshift(tag);
          break;
        }

        const siblings = Array.from(parent.children) as Element[];
        const sameTagSiblings = siblings.filter((sibling: Element) => sibling.tagName === currentTagName);
        const index = sameTagSiblings.indexOf(current) + 1;
        segments.unshift(`${tag}:nth-of-type(${index})`);
        current = parent;
      }

      return segments.join(' > ');
    };

    const closestText = (element: Element, selector: string) => {
      const matched = element.closest(selector);
      return normalize((matched as HTMLElement | null)?.innerText || matched?.textContent || '');
    };

    const headingText = (element: Element) => {
      const candidates = element.closest('form, section, article, main, dialog, body')?.querySelectorAll('h1, h2, h3, h4, legend');

      if (!candidates || candidates.length === 0) {
        return '';
      }

      return normalize(Array.from(candidates).map((node) => node.textContent || '').join(' '));
    };

    return Array.from(document.querySelectorAll(interactiveSelector))
      .filter((element) => isVisible(element))
      .map((element) => {
        const htmlElement = element as HTMLElement;
        const inputElement = element as HTMLInputElement;
        const form = element.closest('form');
        const labels =
          'labels' in inputElement && inputElement.labels
            ? Array.from(inputElement.labels).map((label) => normalize(label.innerText || label.textContent))
            : [];

        const options =
          element.tagName.toLowerCase() === 'select'
            ? Array.from((element as HTMLSelectElement).options).map((option) => normalize(option.textContent))
            : undefined;

        return {
          tagName: element.tagName.toLowerCase(),
          inputType: inputElement.type || undefined,
          role: element.getAttribute('role') || undefined,
          text: normalize(htmlElement.innerText || htmlElement.textContent),
          visibleText: normalize(htmlElement.innerText),
          placeholder: htmlElement.getAttribute('placeholder') || undefined,
          ariaLabel: htmlElement.getAttribute('aria-label') || undefined,
          ariaLabelledByText: textFromIds(htmlElement.getAttribute('aria-labelledby')),
          title: htmlElement.getAttribute('title') || undefined,
          id: htmlElement.id || undefined,
          name: htmlElement.getAttribute('name') || undefined,
          href: htmlElement.getAttribute('href') || undefined,
          classes: Array.from(htmlElement.classList),
          attributes: Array.from(htmlElement.attributes).reduce<Record<string, string>>((acc, attr) => {
            acc[attr.name] = attr.value;
            return acc;
          }, {}),
          labels,
          formId: form?.id || form?.getAttribute('name') || undefined,
          formText: normalize((form as HTMLElement | null)?.innerText || form?.textContent || ''),
          sectionText: closestText(element, 'section, article, main, dialog, [role="dialog"]'),
          headingText: headingText(element),
          parentText: normalize(htmlElement.parentElement?.innerText || htmlElement.parentElement?.textContent),
          visible: true,
          disabled: htmlElement.hasAttribute('disabled') || htmlElement.getAttribute('aria-disabled') === 'true',
          checked: 'checked' in inputElement ? inputElement.checked : undefined,
          required: htmlElement.hasAttribute('required') || htmlElement.getAttribute('aria-required') === 'true',
          options,
          domPath: buildDomPath(element),
          rect: {
            x: htmlElement.getBoundingClientRect().x,
            y: htmlElement.getBoundingClientRect().y,
            width: htmlElement.getBoundingClientRect().width,
            height: htmlElement.getBoundingClientRect().height,
          },
        };
      });
  });

  return nodes as RawDomNode[];
}
