import { describe, expect, it } from 'vitest';

import { buildCommandName } from '../src/utils/naming';

describe('command naming', () => {
  it('uses stable verb_noun names for entity-backed actions', () => {
    expect(buildCommandName('search', 'orders')).toBe('search_orders');
    expect(buildCommandName('create', 'user')).toBe('create_user');
    expect(buildCommandName('open', 'settings')).toBe('open_settings');
  });

  it('falls back to generic names when entity is missing', () => {
    expect(buildCommandName('search')).toBe('search_records');
    expect(buildCommandName('open')).toBe('open_page');
    expect(buildCommandName('submit')).toBe('submit_form');
  });
});
