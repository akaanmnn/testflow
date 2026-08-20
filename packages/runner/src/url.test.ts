import { describe, expect, it } from 'vitest';
import { rewriteUrl } from './url';

describe('rewriteUrl — ortam bazlı URL yeniden yazımı', () => {
  it('origin değişir, yol + parametre + hash korunur', () => {
    expect(
      rewriteUrl('https://acme.com/checkout?step=2#top', 'https://staging.acme.com'),
    ).toBe('https://staging.acme.com/checkout?step=2#top');
  });
  it('ortam seçilmemişse URL aynen kalır', () => {
    expect(rewriteUrl('https://acme.com/a', null)).toBe('https://acme.com/a');
    expect(rewriteUrl('https://acme.com/a')).toBe('https://acme.com/a');
  });
  it('bozuk URL koşumu kırmaz, olduğu gibi döner', () => {
    expect(rewriteUrl('not-a-url', 'https://x.com')).toBe('not-a-url');
  });
  it('base URL yolu yok sayılır (origin esas alınır)', () => {
    expect(rewriteUrl('https://acme.com/login', 'https://staging.acme.com/ignored')).toBe(
      'https://staging.acme.com/login',
    );
  });
});
