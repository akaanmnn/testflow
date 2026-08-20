/** Koşum geçmişi + detay (Bölüm 3.6): adım bazlı sonuç, healed etiketi, hata. */
import { useEffect, useState } from 'react';
import { api, apiBase, getToken } from '../api';
import { stepDescription, stepTitle } from '../step-labels';
import type { RunDetail, RunListItem } from '../types';
import { Button, Card, Chip, Empty } from '../ui';

const STATUS_TR: Record<string, { label: string; kind: 'ok' | 'fail' | 'muted' }> = {
  passed: { label: 'Başarılı', kind: 'ok' },
  failed: { label: 'Başarısız', kind: 'fail' },
  running: { label: 'Çalışıyor', kind: 'muted' },
  queued: { label: 'Sırada', kind: 'muted' },
  canceled: { label: 'İptal edildi', kind: 'muted' },
};

export function RunsScreen() {
  const [runs, setRuns] = useState<RunListItem[]>([]);
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    void api.get<RunListItem[]>('/runs').then(setRuns);
  }, []);

  if (selected) return <RunDetailScreen id={selected} onBack={() => setSelected(null)} />;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Koşumlar</h1>
          <p className="sub">Ekipçe yapılan tüm test koşumları — masaüstü ve bulut</p>
        </div>
      </div>
      <Card>
        {runs.length === 0 ? (
          <Empty>
            Henüz koşum yok. Bir senaryoyu çalıştırdığınızda sonuçlar burada görünecek
            (koşum özelliği bir sonraki sürümde etkinleşiyor).
          </Empty>
        ) : (
          <ul className="list">
            {runs.map((r) => {
              const st = STATUS_TR[r.status] ?? STATUS_TR.queued;
              return (
                <li key={r.id}>
                  <div className="grow">
                    <div className="item-title link" onClick={() => setSelected(r.id)}>{r.scenarioName}</div>
                    <div className="item-sub">
                      {new Date(r.createdAt).toLocaleString('tr-TR')} · {r.triggeredByName}
                      {r.environmentName && <> · {r.environmentName}</>}
                    </div>
                  </div>
                  <Chip kind="muted">{r.runSource === 'local' ? 'Masaüstü' : 'Bulut'}</Chip>
                  <Chip kind={st.kind}>{st.label}</Chip>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </>
  );
}

export function RunDetailScreen({ id, onBack }: { id: string; onBack: () => void }) {
  const [run, setRun] = useState<RunDetail | null>(null);

  useEffect(() => {
    void api.get<RunDetail>(`/runs/${id}`).then(setRun);
  }, [id]);

  if (!run) return <Card><Empty>Yükleniyor…</Empty></Card>;
  const st = STATUS_TR[run.status] ?? STATUS_TR.queued;
  const stepByIndex = new Map(run.steps.map((s) => [s.orderIndex, s]));

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{run.scenarioName}</h1>
          <p className="sub">
            {new Date(run.createdAt).toLocaleString('tr-TR')} · {run.triggeredByName} ·{' '}
            {run.runSource === 'local' ? 'Masaüstünde koştu' : 'Bulutta koştu'}
          </p>
        </div>
        <div className="row">
          <Chip kind={st.kind}>{st.label}</Chip>
          <Button kind="ghost" onClick={onBack}>Geri</Button>
        </div>
      </div>
      <Card>
        <h2>Adım sonuçları</h2>
        {run.stepResults.length === 0 ? (
          <Empty>Bu koşum için adım sonucu bulunamadı.</Empty>
        ) : (
          <ul className="steps">
            {run.stepResults.map((r) => {
              const step = stepByIndex.get(r.orderIndex);
              const cls = r.status === 'failed' ? 'failed' : r.healed ? 'healed' : '';
              return (
                <li key={r.id} className={cls}>
                  <span className="step-no">{r.orderIndex + 1}</span>
                  <div className="step-body">
                    <div className="step-title">
                      {step ? stepTitle(step) : 'Adım'}{' '}
                      {r.healed && <Chip kind="healed">İyileştirildi</Chip>}{' '}
                      {r.status === 'failed' && <Chip kind="fail">Başarısız</Chip>}
                      {r.status === 'skipped' && <Chip kind="muted">Atlandı</Chip>}
                    </div>
                    {step && <div className="step-desc">{stepDescription(step)}</div>}
                    {r.healed && (
                      <div className="step-desc" style={{ color: 'var(--amber-text)' }}>
                        Sayfa değişmişti; bu adım otomatik olarak yeni haline uyarlandı.
                      </div>
                    )}
                    {r.errorMessage && <div className="step-desc" style={{ color: 'var(--danger)' }}>{r.errorMessage}</div>}
                    {r.status === 'failed' && r.screenshotKey && (
                      <Screenshot screenshotKey={r.screenshotKey} />
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </>
  );
}


/** img etiketi Authorization gönderemediği için görüntü fetch+blob ile yüklenir. */
function Screenshot({ screenshotKey }: { screenshotKey: string }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let url: string | null = null;
    void fetch(`${apiBase()}/files?key=${encodeURIComponent(screenshotKey)}`, {
      headers: { Authorization: `Bearer ${getToken() ?? ''}` },
    })
      .then((r) => (r.ok ? r.blob() : null))
      .then((b) => {
        if (b) {
          url = URL.createObjectURL(b);
          setSrc(url);
        }
      });
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [screenshotKey]);
  if (!src) return <div className="step-desc">Hata anının ekran görüntüsü kaydedildi.</div>;
  return (
    <img
      src={src}
      alt="Hata anındaki ekran görüntüsü"
      style={{ marginTop: 8, maxWidth: '100%', borderRadius: 8, border: '1px solid var(--border)' }}
    />
  );
}
