import { normalizeText } from './text';

/**
 * Erişilebilir isim yaklaşımı (v1): aria-label → aria-labelledby →
 * form kontrolü için ilişkili <label>. Tam ARIA spec hesaplaması değil —
 * kayıt ve çözümleme AYNI fonksiyonu kullandığı için tutarlıdır.
 */
export function computeAccessibleName(el: Element): string {
  const ariaLabel = el.getAttribute('aria-label');
  if (ariaLabel && ariaLabel.trim()) return normalizeText(ariaLabel);

  const labelledBy = el.getAttribute('aria-labelledby');
  if (labelledBy) {
    const doc = el.ownerDocument;
    const text = labelledBy
      .split(/\s+/)
      .map((id) => doc?.getElementById(id)?.textContent ?? '')
      .join(' ');
    const normalized = normalizeText(text);
    if (normalized) return normalized;
  }

  // Form kontrolü: for=id ile bağlı label veya saran label
  const tag = el.tagName.toLowerCase();
  if (['input', 'select', 'textarea'].includes(tag)) {
    const id = el.getAttribute('id');
    if (id) {
      const label = el.ownerDocument?.querySelector(`label[for='${id.replace(/'/g, "\\'")}']`);
      if (label) return normalizeText(label.textContent);
    }
    const wrapping = el.closest('label');
    if (wrapping) return normalizeText(wrapping.textContent);
  }

  return '';
}
