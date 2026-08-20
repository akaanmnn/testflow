import { describe, expect, it } from 'vitest';
import { isDynamicId } from '../src/dynamic-id';

describe('isDynamicId — dinamik id heuristiği (spec 3.2)', () => {
  it.each([
    // UUID formatı
    '550e8400-e29b-41d4-a716-446655440000',
    'A3F2B8C1-1234-5678-9ABC-DEF012345678',
    // Sonda 4+ ardışık rakam
    'input-83921',
    'row10001',
    'field_202401',
    // Framework-üretimi kalıplar
    ':r0:',
    ':r1a:',
    'ember123',
    'mui-12',
    'mui-12-label',
    'react-select-2-input',
    'radix-:r1:',
    'ext-gen1042',
  ])('dinamik sayar (pozitif): %s', (id) => {
    expect(isDynamicId(id)).toBe(true);
  });

  it.each([
    // Stabil, anlamlı id'ler
    'submit-btn',
    'login-form',
    'email',
    'user-profile-card',
    'nav',
    // Kısa rakam ekleri (4'ten az) stabil sayılır
    'step-2',
    'col3',
    'input-99',
    'section-123',
    // İçinde rakam olan ama sonu rakamla bitmeyen
    'grid-2-column-layout',
  ])('stabil sayar (negatif): %s', (id) => {
    expect(isDynamicId(id)).toBe(false);
  });

  it('boş/boşluk id asla stabil değildir', () => {
    expect(isDynamicId('')).toBe(true);
    expect(isDynamicId('   ')).toBe(true);
  });
});
