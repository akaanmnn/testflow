/** Kayıt akışı: form → kayıt sürüyor → gözden geçirme → backend'e kaydet. */
import { useEffect, useState } from 'react';
import { api } from '../api';
import { bridge, type RecordingDraft } from '../bridge';
import { stepDescription, stepTitle } from '../step-labels';
import { Button, Card, Empty, Field } from '../ui';

/** Aynı ada sahip dosyalar için benzersiz veri anahtarı üretir. */
function uniqueKey(existing: string[], fileName: string): string {
  const base = fileName.replace(/\.[^.]+$/, '').replace(/[^\wçğıöşüÇĞİÖŞÜ-]+/g, '_') || 'dosya';
  let key = base;
  let n = 2;
  while (existing.includes(key)) key = `${base}_${n++}`;
  return key;
}

type Stage =
  | { name: 'form' }
  | { name: 'recording'; scenarioName: string }
  | { name: 'review'; draft: RecordingDraft };

export function RecorderFlow({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const [stage, setStage] = useState<Stage>({ name: 'form' });

  useEffect(() => {
    return bridge().onRecordingFinished((draft) => setStage({ name: 'review', draft }));
  }, []);

  if (stage.name === 'form') {
    return (
      <NewScenarioForm
        onCancel={onCancel}
        onStarted={(scenarioName) => setStage({ name: 'recording', scenarioName })}
      />
    );
  }
  if (stage.name === 'recording') {
    return (
      <Card>
        <div className="row">
          <span className="rec-dot" />
          <h2 style={{ margin: 0 }}>“{stage.scenarioName}” kaydediliyor</h2>
        </div>
        <p className="sub" style={{ marginTop: 12 }}>
          Açılan pencerede uygulamanızı normal şekilde kullanın. Yaptığınız her işlem arka
          planda sessizce kaydedilir.
        </p>
        <p className="sub">
          Bitirmek için <strong>tarayıcı penceresini kapatmanız yeterli</strong> — adımlarınız
          burada gözden geçirmeniz için listelenecek.
        </p>
      </Card>
    );
  }
  return <ReviewScreen draft={stage.draft} onDone={onDone} onDiscard={onCancel} />;
}

function NewScenarioForm({
  onCancel,
  onStarted,
}: {
  onCancel: () => void;
  onStarted: (name: string) => void;
}) {
  const [name, setName] = useState('');
  const [url, setUrl] = useState('https://');
  const [error, setError] = useState('');
  const [starting, setStarting] = useState(false);

  const start = async () => {
    setError('');
    if (!name.trim()) return setError('Senaryoya bir ad verin.');
    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      return setError('Geçerli bir adres girin (örn. https://uygulamaniz.com).');
    }
    setStarting(true);
    onStarted(name.trim());
    try {
      await bridge().startRecording({ name: name.trim(), startUrl: parsed.toString() });
    } catch {
      setError('Kayıt başlatılamadı. Adresi kontrol edip tekrar deneyin.');
      setStarting(false);
    }
  };

  return (
    <Card>
      <h2>Yeni Senaryo</h2>
      <Field label="Senaryo adı">
        <input className="input" value={name} placeholder="Örn. Giriş akışı" onChange={(e) => setName(e.target.value)} autoFocus />
      </Field>
      <Field label="Başlangıç adresi">
        <input className="input" type="url" value={url} onChange={(e) => setUrl(e.target.value)} />
      </Field>
      {error && <p className="error">{error}</p>}
      <div className="row" style={{ marginTop: 18 }}>
        <Button onClick={() => void start()} disabled={starting}>Kaydı Başlat</Button>
        <Button kind="ghost" onClick={onCancel}>Vazgeç</Button>
      </div>
    </Card>
  );
}

function ReviewScreen({
  draft,
  onDone,
  onDiscard,
}: {
  draft: RecordingDraft;
  onDone: () => void;
  onDiscard: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const save = async () => {
    setSaving(true);
    setError('');
    try {
      // Kayıt sırasında seçilen dosyalar otomatik file-tipi Test Data kaydına
      // dönüştürülür ve adım dataBinding ile bu kayda bağlanır (Bölüm 6).
      const steps = draft.steps.map((s) => ({ ...s, meta: { ...s.meta } }));
      const uploads = steps.filter(
        (s) => s.action === 'upload' && (s.meta as { pendingUpload?: { path: string; name: string } }).pendingUpload,
      );
      if (uploads.length > 0) {
        const entries: { key: string; type: 'file'; value: string; fileName: string; sensitive: boolean }[] = [];
        for (const s of uploads) {
          const pending = (s.meta as { pendingUpload: { path: string; name: string } }).pendingUpload;
          const { base64 } = await bridge().readFile(pending.path);
          const up = await api.post<{ key: string }>('/files', { fileName: pending.name, base64 });
          const key = uniqueKey(entries.map((e) => e.key), pending.name);
          entries.push({ key, type: 'file', value: up.key, fileName: pending.name, sensitive: false });
          (s as { dataBinding: unknown }).dataBinding = { testDataSetId: '', key };
          delete (s.meta as { pendingUpload?: unknown }).pendingUpload;
          (s.meta as { recordedText?: string }).recordedText ??= pending.name;
        }
        const set = await api.post<{ id: string }>('/test-data-sets', {
          name: `${draft.name} dosyaları`,
          entries,
        });
        for (const s of uploads) {
          (s.dataBinding as unknown as { testDataSetId: string }).testDataSetId = set.id;
        }
      }

      await api.post('/scenarios', {
        name: draft.name,
        startUrl: draft.startUrl,
        steps: steps.map((s) => ({
          orderIndex: s.orderIndex,
          action: s.action,
          frame: s.frame,
          candidates: s.candidates,
          value: s.value,
          dataBinding: s.dataBinding,
          sensitive: s.sensitive,
          meta: s.meta,
        })),
      });
      onDone();
    } catch {
      setError('Kaydedilemedi. Bağlantınızı kontrol edip tekrar deneyin.');
      setSaving(false);
    }
  };

  return (
    <Card>
      <h2>Kaydınızı gözden geçirin</h2>
      <p className="sub">
        “{draft.name}” için {draft.steps.length} adım kaydedildi. Kaydettikten sonra
        adımları düzenleyebilir, silebilir ve test verisine bağlayabilirsiniz.
      </p>
      {draft.steps.length === 0 ? (
        <Empty>Hiç adım kaydedilmedi. Yeniden kayıt almayı deneyin.</Empty>
      ) : (
        <ul className="steps" style={{ marginTop: 8 }}>
          {draft.steps.map((s, i) => (
            <li key={s.id}>
              <span className="step-no">{i + 1}</span>
              <div className="step-body">
                <div className="step-title">{stepTitle(s)}</div>
                <div className="step-desc">{stepDescription(s)}</div>
              </div>
            </li>
          ))}
        </ul>
      )}
      {error && <p className="error">{error}</p>}
      <div className="row" style={{ marginTop: 18 }}>
        <Button onClick={() => void save()} disabled={saving || draft.steps.length === 0}>
          Senaryo Olarak Kaydet
        </Button>
        <Button kind="ghost" onClick={onDiscard}>Kaydetme</Button>
      </div>
    </Card>
  );
}
