import type { Step } from '@testflow/shared-types';

/** Koşum için çözülmüş (maskesiz) test verisi. file → indirilmiş yerel yol. */
export interface ResolvedTestData {
  [key: string]: { type: 'text' | 'file'; value: string; filePath?: string };
}

/** type adımının koşumda yazılacak gerçek değeri. */
export function resolveTypeValue(step: Step, data?: ResolvedTestData): string {
  if (step.dataBinding) {
    const entry = data?.[step.dataBinding.key];
    if (!entry) {
      throw new Error(
        `Test verisinde “${step.dataBinding.key}” alanı bulunamadı. Koşumu bir veri setiyle başlatın.`,
      );
    }
    return entry.value;
  }
  return step.value ?? '';
}

/** upload adımının koşumda kullanılacak dosya yolu. */
export function resolveUploadPath(step: Step, data?: ResolvedTestData): string {
  if (step.dataBinding) {
    const entry = data?.[step.dataBinding.key];
    if (!entry?.filePath) {
      throw new Error(
        `“${step.dataBinding.key}” için dosya hazırlanamadı. Koşumu bir veri setiyle başlatın.`,
      );
    }
    return entry.filePath;
  }
  const pending = (step.meta as { pendingUpload?: { path: string } }).pendingUpload;
  if (!pending?.path) throw new Error('Bu adım için yüklenecek dosya bulunamadı.');
  return pending.path;
}
