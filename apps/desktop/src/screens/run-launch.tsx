/** Koşum başlatma modalı + canlı ilerleme (Bölüm 4: anında geri bildirim). */
import { useEffect, useMemo, useState } from 'react';
import { api, apiBase, getToken } from '../api';
import { bridge, type RunProgress } from '../bridge';
import { stepDescription, stepTitle } from '../step-labels';
import type { Environment, Scenario, Step, TestDataSet } from '../types';
import { Button, Chip, Empty, Field, Modal } from '../ui';

export function RunLaunchModal({
  scenario,
  onClose,
  onFinished,
}: {
  scenario: Scenario;
  onClose: () => void;
  onFinished: (runId: string) => void;
}) {
  const [envs, setEnvs] = useState<Environment[]>([]);
  const [dataSets, setDataSets] = useState<TestDataSet[]>([]);
  const [environmentId, setEnvironmentId] = useState('');
  const [testDataSetId, setTestDataSetId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [phase, setPhase] = useState<'pick' | 'running'>('pick');
  const [progress, setProgress] = useState<Record<number, RunProgress['status']>>({});

  const steps = useMemo(
    () => [...(scenario.steps ?? [])].sort((a, b) => a.orderIndex - b.orderIndex),
    [scenario],
  );
  const needsData = steps.some((s) => s.dataBinding);

  useEffect(() => {
    void Promise.all([
      api.get<Environment[]>('/environments'),
      api.get<TestDataSet[]>('/test-data-sets'),
    ]).then(([e, d]) => {
      setEnvs(e);
      setDataSets(d);
    });
  }, []);

  useEffect(() => bridge().onRunProgress((u) => setProgress((p) => ({ ...p, [u.orderIndex]: u.status }))), []);

  const runDesktop = async () => {
    setError('');
    setPhase('running');
    setProgress({});
    try {
      const { runId } = await bridge().runLocal({
        apiBase: apiBase(),
        token: getToken() ?? '',
        scenarioId: scenario.id,
        environmentId: environmentId || null,
        testDataSetId: testDataSetId || null,
      });
      onFinished(runId);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Koşum başlatılamadı.');
      setPhase('pick');
    }
  };

  const runCloud = async () => {
    setError('');
    setNotice('');
    try {
      await api.post('/runs/dispatch', {
        scenarioId: scenario.id,
        environmentId: environmentId || null,
        testDataSetId: testDataSetId || null,
      });
      setNotice('Bulut koşumu sıraya alındı. Sonucu “Koşumlar” ekranından takip edebilirsiniz.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Bulut koşumu başlatılamadı.');
    }
  };

  return (
    <Modal title={phase === 'pick' ? 'Senaryoyu Çalıştır' : 'Koşum sürüyor'} onClose={onClose}>
      {phase === 'pick' ? (
        <>
          <Field label="Ortam" hint="Seçerseniz adresler bu ortam üzerinde koşar.">
            <select className="input" value={environmentId} onChange={(e) => setEnvironmentId(e.target.value)}>
              <option value="">Kayıttaki adresler</option>
              {envs.map((e) => (
                <option key={e.id} value={e.id}>{e.name}</option>
              ))}
            </select>
          </Field>
          <Field
            label="Test verisi"
            hint={needsData ? 'Bu senaryoda veriye bağlı adımlar var — bir set seçin.' : 'İsteğe bağlı.'}
          >
            <select className="input" value={testDataSetId} onChange={(e) => setTestDataSetId(e.target.value)}>
              <option value="">Kayıttaki değerler</option>
              {dataSets.map((d) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
          </Field>
          {error && <p className="error">{error}</p>}
          {notice && <p className="hint" style={{ color: 'var(--success)', marginTop: 8 }}>{notice}</p>}
          <div className="row" style={{ marginTop: 18 }}>
            <Button onClick={() => void runDesktop()} disabled={needsData && !testDataSetId}>
              Masaüstünde Çalıştır
            </Button>
            <Button kind="secondary" onClick={() => void runCloud()} disabled={needsData && !testDataSetId}>
              Bulutta Çalıştır
            </Button>
            <Button kind="ghost" onClick={onClose}>Vazgeç</Button>
          </div>
        </>
      ) : (
        <>
          <p className="hint">Adımlar sırayla çalışıyor; bittiğinde sonuç ekranına geçilecek.</p>
          {steps.length === 0 ? (
            <Empty>Bu senaryoda adım yok.</Empty>
          ) : (
            <ul className="steps" style={{ marginTop: 8 }}>
              {steps.map((s: Step, i: number) => {
                const st = progress[s.orderIndex];
                const cls = st === 'failed' ? 'failed' : '';
                return (
                  <li key={s.id ?? i} className={cls}>
                    <span className="step-no">{i + 1}</span>
                    <div className="step-body">
                      <div className="step-title">
                        {stepTitle(s)}{' '}
                        {st === 'running' && <Chip kind="muted">Çalışıyor…</Chip>}
                        {st === 'passed' && <Chip kind="ok">Tamam</Chip>}
                        {st === 'failed' && <Chip kind="fail">Başarısız</Chip>}
                        {st === 'skipped' && <Chip kind="muted">Atlandı</Chip>}
                      </div>
                      <div className="step-desc">{stepDescription(s)}</div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          {error && <p className="error">{error}</p>}
        </>
      )}
    </Modal>
  );
}
