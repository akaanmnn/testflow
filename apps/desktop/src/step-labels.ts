/**
 * Adımların kullanıcıya gösterimi — UI/UX kuralı: TEKNİK TERİM YOK.
 * locator/XPath/selector kavramları kullanıcıya asla gösterilmez.
 */
interface LabelStep {
  action: 'click' | 'type' | 'select' | 'upload' | 'navigate' | 'assert';
  value?: string | null;
  sensitive?: boolean;
  meta?: Record<string, unknown>;
  dataBinding?: { testDataSetId: string; key: string } | null;
}

export function stepTitle(step: LabelStep): string {
  switch (step.action) {
    case 'click': return 'Tıkla';
    case 'type': return 'Yaz';
    case 'select': return 'Seç';
    case 'upload': return 'Dosya yükle';
    case 'navigate': return 'Sayfaya git';
    case 'assert': return 'Doğrula';
  }
}

export function stepDescription(step: LabelStep, dataSetName?: string): string {
  const meta = (step.meta ?? {}) as { recordedText?: string; pendingUpload?: { name: string } };
  const target = meta.recordedText?.trim();

  if (step.dataBinding) {
    const source = dataSetName ? `“${dataSetName}” verisindeki` : 'test verisindeki';
    const what = `${source} “${step.dataBinding.key}” değeri`;
    if (step.action === 'upload') return `${what} olarak kayıtlı dosyayı yükle`;
    return target ? `“${target}” alanına ${what}ni yaz` : `${what}ni yaz`;
  }

  switch (step.action) {
    case 'click':
      return target ? `“${target}” öğesine tıkla` : 'Sayfadaki bir öğeye tıkla';
    case 'type': {
      const value = step.sensitive ? '••••••' : `“${step.value ?? ''}”`;
      return target ? `“${target}” alanına ${value} yaz` : `${value} yaz`;
    }
    case 'select':
      return target ? `“${target}” seçeneğini seç` : `“${step.value ?? ''}” seçeneğini seç`;
    case 'upload':
      return meta.pendingUpload ? `“${meta.pendingUpload.name}” dosyasını yükle` : 'Dosya yükle';
    case 'navigate':
      return `${step.value ?? ''} adresine git`;
    case 'assert':
      return 'Görünümü doğrula';
  }
}
