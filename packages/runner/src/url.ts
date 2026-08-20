/**
 * Ortam yeniden yazımı (Bölüm 3.5): senaryo adımlarındaki mutlak URL'in
 * origin'i, seçilen ortamın base URL'iyle değiştirilir; yol/parametre korunur.
 */
export function rewriteUrl(url: string, baseUrl?: string | null): string {
  if (!baseUrl) return url;
  try {
    const target = new URL(url);
    const base = new URL(baseUrl);
    return `${base.origin}${target.pathname}${target.search}${target.hash}`;
  } catch {
    return url;
  }
}
