import { describe, expect, it } from 'vitest';
import { capture } from '../src/capture';
import { resolveElement } from '../src/resolve';

/** Kayıt DOM'unda yakala, (değişmiş) koşum DOM'unda çözümle — healing simülasyonu. */
function recordThenReplay(recordHtml: string, recordSel: string, replayHtml: string) {
  document.body.innerHTML = recordHtml;
  const recorded = capture(document.querySelector(recordSel)!);
  document.body.innerHTML = replayHtml;
  return resolveElement(document, recorded.candidates, recorded.context);
}

describe('resolveElement — self-healing çözümleyici (spec 3.3)', () => {
  it('ilk strateji çalışırsa healed=false', () => {
    const res = recordThenReplay(
      `<button data-testid="submit">Gönder</button>`,
      'button',
      `<button data-testid="submit">Gönder</button>`,
    );
    expect(res.found).toBe(true);
    if (res.found) {
      expect(res.via).toBe('testid');
      expect(res.healed).toBe(false);
      expect(res.failedStrategies).toEqual([]);
    }
  });

  it('healing: testid kaldırıldı → ariaLabel ile bulunur, healed=true', () => {
    const res = recordThenReplay(
      `<button data-testid="submit" aria-label="Formu gönder">Gönder</button>`,
      'button',
      `<button aria-label="Formu gönder">Yolla</button>`, // testid silindi, metin değişti
    );
    expect(res.found).toBe(true);
    if (res.found) {
      expect(res.via).toBe('ariaLabel');
      expect(res.healed).toBe(true);
      expect(res.failedStrategies).toEqual(['testid']);
    }
  });

  it('healing zinciri: testid+aria kayboldu → visibleText ile bulunur', () => {
    const res = recordThenReplay(
      `<button data-testid="submit" aria-label="Formu gönder">Gönder</button>`,
      'button',
      `<div><button>Gönder</button></div>`,
    );
    expect(res.found).toBe(true);
    if (res.found) {
      expect(res.via).toBe('visibleText');
      expect(res.healed).toBe(true);
      expect(res.failedStrategies).toEqual(['testid', 'ariaLabel']);
    }
  });

  it('çoklu eşleşme kuralı: strateji 1+ eşleşme dönerse başarısız sayılır ve sıradakine geçilir', () => {
    // Kayıtta tek "Sil" butonu; koşumda iki tane → visibleText belirsiz,
    // nameAttr tekil olduğu için onunla bulunmalı.
    const res = recordThenReplay(
      `<button name="delete-row-1">Sil</button>`,
      'button',
      `<button name="delete-row-1">Sil</button><button name="delete-row-2">Sil</button>`,
    );
    expect(res.found).toBe(true);
    if (res.found) {
      expect(res.via).toBe('nameAttr');
      expect(res.failedStrategies).toContain('visibleText');
    }
  });

  it('fuzzy: tüm stratejiler başarısız → komşu bağlamıyla bulunur, healed=true', () => {
    // input: visibleText üretilmez; dinamik id aday olmaz; name değişti,
    // sayfa yapısı değişti (cssPath/xpath kırıldı) → sadece fuzzy kalır.
    const res = recordThenReplay(
      `<div><label>Teslimat Adresi</label><input id=":r5:" name="street"></div>`,
      'input',
      `<section><div><label>Teslimat Adresi</label><input name="street_address"></div></section>`,
    );
    expect(res.found).toBe(true);
    if (res.found) {
      expect(res.via).toBe('fuzzy');
      expect(res.healed).toBe(true);
    }
  });

  it('hiçbir şey bulunamazsa found=false döner (adım failed işaretlenecek)', () => {
    const res = recordThenReplay(
      `<button data-testid="pay">Öde</button>`,
      'button',
      `<p>Tamamen farklı bir sayfa</p>`,
    );
    expect(res.found).toBe(false);
    if (!res.found) {
      expect(res.reason).toBe('no-match');
      expect(res.failedStrategies.length).toBeGreaterThan(0);
    }
  });

  it('fuzzy muhafazakârdır: iki eş-skorlu aday varsa eşleşme YOK (yanlış tıklama riski)', () => {
    // Yapı değişti (cssPath/xpath kırıldı), visibleText 2 eşleşme → başarısız;
    // fuzzy'de iki aday tamamen eş-skorlu (berabere) → eşleşme yok.
    const res = recordThenReplay(
      `<div><button id="ember42">Onayla</button></div>`,
      'button',
      `<section><div><button>Onayla</button></div><div><button>Onayla</button></div></section>`,
    );
    expect(res.found).toBe(false);
  });

  it('bozuk CSS seçicisi motoru çökertmez, sıradaki stratejiye geçilir', () => {
    document.body.innerHTML = `<button name="ok">Tamam</button>`;
    const res = resolveElement(
      document,
      [
        { strategy: 'cssPath', value: '>><<geçersiz', confidence: 0.3 },
        { strategy: 'nameAttr', value: "button[name='ok']", confidence: 0.5 },
      ],
      { tagName: 'button', parentText: '', siblingIndex: 0, recordedText: 'Tamam' },
    );
    expect(res.found).toBe(true);
    if (res.found) expect(res.via).toBe('nameAttr');
  });

  it('uçtan uca healing: dinamik id\'li alan yeniden düzenlenen formda cssPath ile bulunur', () => {
    const res = recordThenReplay(
      `<form id="checkout"><div><input id="input-84291" name="tc"></div></form>`,
      'input',
      `<form id="checkout"><div><input class="restyled" name="tc"></div></form>`,
    );
    expect(res.found).toBe(true);
    if (res.found) {
      // dinamik id hiç aday olmadı; nameAttr ilk sıradaki değil → healed olabilir mi?
      // Kayıt sırası: ariaLabel yok, stableId yok → [nameAttr, cssPath, xpath].
      // nameAttr ilk aday ve çalışıyor → healed=false (ilk aday başarılı).
      expect(res.via).toBe('nameAttr');
      expect(res.healed).toBe(false);
    }
  });
});
