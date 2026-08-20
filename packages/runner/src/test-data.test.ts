import type { Step } from '@testflow/shared-types';
import { describe, expect, it } from 'vitest';
import { resolveTypeValue, resolveUploadPath } from './test-data';

const step = (over: Partial<Step>): Step => ({
  id: '1', scenarioId: '1', orderIndex: 0, action: 'type', frame: null,
  candidates: [], value: null, dataBinding: null, sensitive: false, meta: {}, ...over,
});

describe('test verisi çözümleme', () => {
  it('dataBinding varsa değer veri setinden gelir', () => {
    const s = step({ value: 'kayıttaki', dataBinding: { testDataSetId: 'x', key: 'eposta' } });
    expect(resolveTypeValue(s, { eposta: { type: 'text', value: 'canli@a.com' } })).toBe('canli@a.com');
  });
  it('dataBinding yoksa kayıt anındaki sabit değer kullanılır', () => {
    expect(resolveTypeValue(step({ value: 'sabit' }))).toBe('sabit');
  });
  it('bağlı alan veri setinde yoksa anlaşılır hata fırlatır', () => {
    const s = step({ dataBinding: { testDataSetId: 'x', key: 'yok' } });
    expect(() => resolveTypeValue(s, {})).toThrow(/yok/);
  });
  it('upload: binding → indirilen dosya yolu; binding yoksa pendingUpload yolu', () => {
    const bound = step({ action: 'upload', dataBinding: { testDataSetId: 'x', key: 'cv' } });
    expect(
      resolveUploadPath(bound, { cv: { type: 'file', value: 'k', filePath: '/tmp/cv.pdf' } }),
    ).toBe('/tmp/cv.pdf');
    const local = step({ action: 'upload', meta: { pendingUpload: { path: '/y/z.png', name: 'z.png' } } });
    expect(resolveUploadPath(local)).toBe('/y/z.png');
  });
});
