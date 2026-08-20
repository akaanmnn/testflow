/** Görünür metin normalizasyonu: boşluk sıkıştırma + kırpma + kısaltma. */
export function normalizeText(raw: string | null | undefined, maxLen = 60): string {
  const collapsed = (raw ?? '').replace(/\s+/g, ' ').trim();
  return collapsed.length > maxLen ? collapsed.slice(0, maxLen) : collapsed;
}

/** Attribute değeri için CSS seçici kaçışı (tek tırnaklı form). */
export function escapeAttrValue(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}
