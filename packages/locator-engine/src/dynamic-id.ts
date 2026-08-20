/**
 * Dinamik ID heuristiği (spec Bölüm 3.2).
 * Bir id şu kalıplardan birine uyuyorsa "dinamik" sayılır:
 *  - UUID formatı
 *  - Sonda 4+ ardışık rakam (input-83921) — rakam bloğu id'nin sonunda
 *    veya sondan ayraçla ayrılmış son parçada (react-select-2-input gibi
 *    framework kalıpları ayrıca yakalanır)
 *  - Bilinen framework-üretimi kalıpları (:r0:, ember123, mui-12 ...)
 */
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Sonda 4+ ardışık rakam (opsiyonel kapanış ayracı hariç). */
const TRAILING_DIGITS_RE = /\d{4,}[^0-9a-zA-Z]*$/;

const FRAMEWORK_PATTERNS: RegExp[] = [
  /^:r[0-9a-z]+:$/i, // React useId → :r0:, :r1a:
  /^ember\d+$/i, // Ember → ember123
  /^mui-\d+$/i, // MUI → mui-12
  /^mui-\d+-.*$/i, // mui-12-label gibi türevler
  /^react-select-\d+(-.*)?$/i, // react-select-2-input
  /^radix-[:\w-]+$/i, // Radix UI → radix-:r1:
  /^headlessui-[\w-]+$/i, // HeadlessUI
  /^downshift-\d+(-.*)?$/i,
  /^yui_[\w-]+$/i,
  /^ext-gen\d+$/i,
];

export function isDynamicId(id: string): boolean {
  const trimmed = id.trim();
  if (!trimmed) return true; // boş id hiçbir zaman stabil sayılmaz
  if (UUID_RE.test(trimmed)) return true;
  if (TRAILING_DIGITS_RE.test(trimmed)) return true;
  return FRAMEWORK_PATTERNS.some((re) => re.test(trimmed));
}
