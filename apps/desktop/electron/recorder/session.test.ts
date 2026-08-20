import { describe, expect, it } from 'vitest';
import type { CaptureResult } from '@testflow/locator-engine';
import { RecorderSession } from './session';

const cap = (text = 'Gönder'): CaptureResult => ({
  candidates: [{ strategy: 'visibleText', value: text, confidence: 0.6 }],
  context: { tagName: 'button', parentText: '', siblingIndex: 0, recordedText: text },
});

describe('RecorderSession — kayıt oturumu saf mantığı', () => {
  it('başlangıç URL\'ine ilk gidiş navigate adımı üretmez', () => {
    const s = new RecorderSession('Login', 'https://acme.com/login');
    s.addNavigation('https://acme.com/login');
    expect(s.finalize().steps).toHaveLength(0);
  });

  it('sonraki navigasyonlar adım olur, ardışık aynı URL tekilleştirilir', () => {
    const s = new RecorderSession('Login', 'https://acme.com/login');
    s.addNavigation('https://acme.com/login');
    s.addNavigation('https://acme.com/dashboard');
    s.addNavigation('https://acme.com/dashboard'); // SPA çift tetikleme
    s.addNavigation('https://acme.com/settings');
    const steps = s.finalize().steps;
    expect(steps.map((x) => x.value)).toEqual([
      'https://acme.com/dashboard',
      'https://acme.com/settings',
    ]);
    expect(steps.every((x) => x.action === 'navigate')).toBe(true);
  });

  it('click/type/select olayları sıralı adımlara dönüşür; password sensitive işaretlenir', () => {
    const s = new RecorderSession('Login', 'https://acme.com/login');
    s.addPageEvent({ kind: 'click', capture: cap('E-posta') }, null);
    s.addPageEvent({ kind: 'type', capture: cap(''), value: 'gizli!', sensitive: true }, null);
    s.addPageEvent(
      { kind: 'select', capture: cap(''), value: 'tr', selectedText: 'Türkçe' },
      null,
    );
    const steps = s.finalize().steps;
    expect(steps.map((x) => x.action)).toEqual(['click', 'type', 'select']);
    expect(steps.map((x) => x.orderIndex)).toEqual([0, 1, 2]);
    expect(steps[1].sensitive).toBe(true);
    expect(steps[2].meta.recordedText).toBe('Türkçe');
  });

  it('iframe içindeki olay frame zincirini taşır', () => {
    const s = new RecorderSession('X', 'https://a.com');
    s.addPageEvent({ kind: 'click', capture: cap() }, ['https://pay.example/frame']);
    expect(s.finalize().steps[0].frame).toEqual(['https://pay.example/frame']);
  });

  it('upload adımı: candidates korunur, dosya meta.pendingUpload\'da bekler, dataBinding boş', () => {
    const s = new RecorderSession('X', 'https://a.com');
    s.addUpload(cap('') as never, '/tmp/cv.pdf', 'cv.pdf', null);
    const step = s.finalize().steps[0];
    expect(step.action).toBe('upload');
    expect(step.candidates.length).toBeGreaterThan(0);
    expect(step.dataBinding).toBeNull();
    expect(step.meta.pendingUpload).toEqual({ path: '/tmp/cv.pdf', name: 'cv.pdf' });
  });

  it('finalize orderIndex\'i her zaman 0..n-1 normalize eder', () => {
    const s = new RecorderSession('X', 'https://a.com');
    s.addNavigation('https://a.com');
    s.addPageEvent({ kind: 'click', capture: cap() }, null);
    s.addNavigation('https://a.com/next');
    s.addPageEvent({ kind: 'click', capture: cap('Devam') }, null);
    expect(s.finalize().steps.map((x) => x.orderIndex)).toEqual([0, 1, 2]);
  });
});
