import { describe, expect, it } from 'vitest';
import { captureCandidates, captureContext, STRATEGY_ORDER } from '../src/capture';

function render(html: string): Document {
  document.body.innerHTML = html;
  return document;
}

describe('captureCandidates — strateji bazlı yakalama (spec 3.1)', () => {
  it('testid: data-testid en yüksek öncelikle yakalanır', () => {
    render(`<button data-testid="submit-btn">Gönder</button>`);
    const c = captureCandidates(document.querySelector('button')!);
    expect(c[0]).toMatchObject({ strategy: 'testid', value: "[data-testid='submit-btn']", confidence: 1.0 });
  });

  it('testid: data-cy / data-qa varyantları da tanınır', () => {
    render(`<button data-cy="save">Kaydet</button>`);
    const c = captureCandidates(document.querySelector('button')!);
    expect(c[0].value).toBe("[data-cy='save']");
  });

  it('ariaLabel: aria-label yakalanır', () => {
    render(`<button aria-label="Menüyü aç">☰</button>`);
    const c = captureCandidates(document.querySelector('button')!);
    const aria = c.find((x) => x.strategy === 'ariaLabel');
    expect(aria).toMatchObject({ value: 'Menüyü aç', confidence: 0.9 });
  });

  it('ariaLabel: form kontrolünde for= ile bağlı label erişilebilir isim olur', () => {
    render(`<label for="email">E-posta adresi</label><input id="email" name="email">`);
    const c = captureCandidates(document.querySelector('input')!);
    expect(c.find((x) => x.strategy === 'ariaLabel')?.value).toBe('E-posta adresi');
  });

  it('stableId: stabil id yakalanır, dinamik id LİSTEYE GİRMEZ', () => {
    render(`<input id="email-field"><input id="react-select-2-input">`);
    const stable = captureCandidates(document.querySelectorAll('input')[0]);
    const dynamic = captureCandidates(document.querySelectorAll('input')[1]);
    expect(stable.find((x) => x.strategy === 'stableId')?.value).toBe("[id='email-field']");
    expect(dynamic.find((x) => x.strategy === 'stableId')).toBeUndefined();
  });

  it('visibleText: buton/link metni normalize edilerek yakalanır', () => {
    render(`<a href="/x">   Sepete\n   Ekle </a>`);
    const c = captureCandidates(document.querySelector('a')!);
    expect(c.find((x) => x.strategy === 'visibleText')?.value).toBe('Sepete Ekle');
  });

  it('visibleText: div gibi metin-dışı elemanlarda üretilmez (role yoksa)', () => {
    render(`<div>Sadece metin</div>`);
    const c = captureCandidates(document.querySelector('div')!);
    expect(c.find((x) => x.strategy === 'visibleText')).toBeUndefined();
  });

  it("visibleText: role='button' olan div'de üretilir", () => {
    render(`<div role="button">Onayla</div>`);
    const c = captureCandidates(document.querySelector('div')!);
    expect(c.find((x) => x.strategy === 'visibleText')?.value).toBe('Onayla');
  });

  it('nameAttr: form elemanının name attribute\'u tag ile birlikte yakalanır', () => {
    render(`<input name="password" type="password">`);
    const c = captureCandidates(document.querySelector('input')!);
    expect(c.find((x) => x.strategy === 'nameAttr')?.value).toBe("input[name='password']");
  });

  it('cssPath: en yakın stabil atadan nth-child zinciri kurulur', () => {
    render(`<form id="login-form"><div></div><div><button>Gönder</button></div></form>`);
    const c = captureCandidates(document.querySelector('button')!);
    const css = c.find((x) => x.strategy === 'cssPath')!;
    expect(css.value).toBe("[id='login-form'] > div:nth-child(2) > button:nth-child(1)");
    expect(document.querySelector(css.value)).toBe(document.querySelector('button'));
  });

  it('xpath: her zaman üretilir ve mutlaktır', () => {
    render(`<div><span>a</span><span>b</span></div>`);
    const c = captureCandidates(document.querySelectorAll('span')[1]);
    const xp = c.find((x) => x.strategy === 'xpath')!;
    expect(xp.value).toMatch(/^\/html\/body\/div\/span\[2\]$/);
  });

  it('sıra: bulunan adaylar her zaman spec 3.1 öncelik sırasındadır', () => {
    render(
      `<button data-testid="t" aria-label="Etiket" id="stable-btn" name="btn">Gönder</button>`,
    );
    const c = captureCandidates(document.querySelector('button')!);
    const order = c.map((x) => x.strategy);
    const expected = STRATEGY_ORDER.filter((s) => order.includes(s));
    expect(order).toEqual(expected);
    // Tüm 7 strateji bu elemanda mevcut
    expect(order).toEqual(STRATEGY_ORDER);
  });

  it('captureContext: ebeveyn metni, sibling sırası ve kendi metni saklanır', () => {
    render(`<div><p>Başlık</p><button>Gönder</button></div>`);
    const ctx = captureContext(document.querySelector('button')!);
    expect(ctx).toMatchObject({
      tagName: 'button',
      siblingIndex: 1,
      recordedText: 'Gönder',
    });
    expect(ctx.parentText).toContain('Başlık');
  });
});
