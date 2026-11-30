// Fixes for code scanning findings: the routing merge ignores prototype keys, trimming stays linear, credential IDs keep
// their format. Sanitizing of form HTML and the workflow ID check are covered in forms.test.ts and editor-api.test.ts.
import { describe, expect, it } from 'vitest';
import { merge } from '../src/plugins/routingNode.js';
import { trimChar } from '../src/text.js';
import { newCredentialId } from '../src/credentials/managed.js';

describe('Code scanning fixes', () => {
  it('does not merge __proto__ from parsed JSON into Object.prototype', () => {
    const target: Record<string, unknown> = { qs: {} };
    merge(target, JSON.parse('{"__proto__": {"polluted": true}, "qs": {"a": 1, "constructor": {"x": 1}}}') as Record<string, unknown>);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(target).toEqual({ qs: { a: 1 } });
  });

  it('trims characters at the edges without backtracking', () => {
    expect(trimChar('/a/b///', '/')).toBe('/a/b');
    expect(trimChar('--x-y--', '-', 'both')).toBe('x-y');
    expect(trimChar('///', '/', 'both')).toBe('');
    const started = Date.now();
    trimChar(`${'/'.repeat(200_000)}x`, '/');
    expect(Date.now() - started).toBeLessThan(500);
  });

  it('creates credential IDs of 16 letters and digits', () => {
    for (let i = 0; i < 50; i++) expect(newCredentialId()).toMatch(/^[A-Za-z0-9]{16}$/);
  });
});
