import { useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import { stepDescription, stepTitle } from '../step-labels';
import type { Folder, Scenario, Step, TestDataSet } from '../types';
import { Button, Card, Chip, Empty, Field, Modal } from '../ui';
import { RunLaunchModal } from './run-launch';

/** Senaryo listesi — klasör grupları + etiket filtresi (Bölüm 3.1). */
export function ScenariosScreen({
  onOpen,
  onNewScenario,
}: {
  onOpen: (id: string) => void;
  onNewScenario: () => void;
}) {
  const [scenarios, setScenarios] = useState<Scenario[]>([]);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [tagFilter, setTagFilter] = useState<string | null>(null);
  const [newFolder, setNewFolder] = useState(false);
  const [folderName, setFolderName] = useState('');

  const load = async () => {
    const [s, f] = await Promise.all([
      api.get<Scenario[]>('/scenarios'),
      api.get<Folder[]>('/folders'),
    ]);
    setScenarios(s);
    setFolders(f);
  };
  useEffect(() => void load(), []);

  const allTags = useMemo(
    () => Array.from(new Set(scenarios.flatMap((s) => s.tags))).sort(),
    [scenarios],
  );
  const visible = tagFilter ? scenarios.filter((s) => s.tags.includes(tagFilter)) : scenarios;
  const grouped = [
    ...folders.map((f) => ({ key: f.id, title: f.name, items: visible.filter((s) => s.folderId === f.id) })),
    { key: 'none', title: folders.length ? 'Klasörsüz' : '', items: visible.filter((s) => !s.folderId) },
  ].filter((g) => g.items.length > 0 || g.key !== 'none');

  const createFolder = async () => {
    if (!folderName.trim()) return;
    await api.post('/folders', { name: folderName.trim() });
    setFolderName('');
    setNewFolder(false);
    await load();
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Senaryolar</h1>
          <p className="sub">Kaydettiğiniz test akışları</p>
        </div>
        <div className="row">
          <Button kind="secondary" onClick={() => setNewFolder(true)}>Yeni Klasör</Button>
          <Button onClick={onNewScenario}>Yeni Senaryo</Button>
        </div>
      </div>

      {allTags.length > 0 && (
        <div className="row wrap" style={{ marginBottom: 14 }}>
          {allTags.map((t) => (
            <Chip key={t} kind="tag" on={tagFilter === t} onClick={() => setTagFilter(tagFilter === t ? null : t)}>
              {t}
            </Chip>
          ))}
        </div>
      )}

      {scenarios.length === 0 ? (
        <Card>
          <Empty>Henüz senaryonuz yok. “Yeni Senaryo” ile ilk kaydınızı başlatın.</Empty>
        </Card>
      ) : (
        grouped.map((g) => (
          <Card key={g.key}>
            {g.title && <h2>{g.title}</h2>}
            {g.items.length === 0 ? (
              <Empty>Bu klasörde senaryo yok.</Empty>
            ) : (
              <ul className="list">
                {g.items.map((s) => (
                  <li key={s.id}>
                    <div className="grow">
                      <div className="item-title link" onClick={() => onOpen(s.id)}>{s.name}</div>
                      <div className="item-sub">
                        {new Date(s.updatedAt).toLocaleString('tr-TR')}
                        {s.tags.length > 0 && <> · {s.tags.join(', ')}</>}
                      </div>
                    </div>
                    <Button kind="secondary" small onClick={() => onOpen(s.id)}>Aç</Button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        ))
      )}

      {newFolder && (
        <Modal title="Yeni Klasör" onClose={() => setNewFolder(false)}>
          <Field label="Klasör adı">
            <input className="input" value={folderName} onChange={(e) => setFolderName(e.target.value)} autoFocus placeholder="Örn. Giriş testleri" />
          </Field>
          <div className="row" style={{ marginTop: 16 }}>
            <Button onClick={() => void createFolder()}>Oluştur</Button>
            <Button kind="ghost" onClick={() => setNewFolder(false)}>Vazgeç</Button>
          </div>
        </Modal>
      )}
    </>
  );
}

/** Senaryo düzenleme: adımları görüntüle / sil / sırala / test verisine bağla. */
export function ScenarioEditScreen({
  id,
  onBack,
  onRunFinished,
}: {
  id: string;
  onBack: () => void;
  onRunFinished: (runId: string) => void;
}) {
  const [scenario, setScenario] = useState<Scenario | null>(null);
  const [steps, setSteps] = useState<Step[]>([]);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [dataSets, setDataSets] = useState<TestDataSet[]>([]);
  const [name, setName] = useState('');
  const [folderId, setFolderId] = useState<string>('');
  const [tags, setTags] = useState('');
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [binding, setBinding] = useState<number | null>(null); // adım index
  const [launching, setLaunching] = useState(false);
  const [editingValue, setEditingValue] = useState<number | null>(null); // adım index

  useEffect(() => {
    void (async () => {
      const [sc, f, ds] = await Promise.all([
        api.get<Scenario>(`/scenarios/${id}`),
        api.get<Folder[]>('/folders'),
        api.get<TestDataSet[]>('/test-data-sets'),
      ]);
      setScenario(sc);
      setSteps(sc.steps ?? []);
      setName(sc.name);
      setFolderId(sc.folderId ?? '');
      setTags(sc.tags.join(', '));
      setFolders(f);
      setDataSets(ds);
    })();
  }, [id]);

  if (!scenario) return <Card><Empty>Yükleniyor…</Empty></Card>;

  const mark = (next: Step[]) => {
    setSteps(next);
    setDirty(true);
  };
  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= steps.length) return;
    const next = [...steps];
    [next[i], next[j]] = [next[j], next[i]];
    mark(next);
  };
  const remove = (i: number) => mark(steps.filter((_, k) => k !== i));
  const toggleSensitive = (i: number) =>
    mark(steps.map((s, k) => (k === i ? { ...s, sensitive: !s.sensitive } : s)));

  const save = async () => {
    setSaving(true);
    setError('');
    try {
      await api.patch(`/scenarios/${id}`, {
        name: name.trim(),
        folderId: folderId || null,
        tags: tags.split(',').map((t) => t.trim()).filter(Boolean),
        steps: steps.map((s, i) => ({
          orderIndex: i,
          action: s.action,
          frame: s.frame,
          candidates: s.candidates,
          value: s.value,
          dataBinding: s.dataBinding,
          sensitive: s.sensitive,
          meta: s.meta,
        })),
      });
      setDirty(false);
      onBack();
    } catch {
      setError('Kaydedilemedi. Bağlantınızı kontrol edip tekrar deneyin.');
    } finally {
      setSaving(false);
    }
  };

  const dsName = (dsId?: string) => dataSets.find((d) => d.id === dsId)?.name;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{scenario.name}</h1>
          <p className="sub">{steps.length} adım</p>
        </div>
        <div className="row">
          <Button kind="ghost" onClick={onBack}>Geri</Button>
          <Button kind="secondary" onClick={() => setLaunching(true)} disabled={dirty}>
            Çalıştır
          </Button>
          <Button onClick={() => void save()} disabled={saving || !dirty}>Kaydet</Button>
        </div>
      </div>

      <Card>
        <div className="row" style={{ gap: 14, alignItems: 'flex-end' }}>
          <div style={{ flex: 2 }}>
            <Field label="Senaryo adı">
              <input className="input" value={name} onChange={(e) => { setName(e.target.value); setDirty(true); }} />
            </Field>
          </div>
          <div style={{ flex: 1 }}>
            <Field label="Klasör">
              <select className="input" value={folderId} onChange={(e) => { setFolderId(e.target.value); setDirty(true); }}>
                <option value="">Klasörsüz</option>
                {folders.map((f) => (
                  <option key={f.id} value={f.id}>{f.name}</option>
                ))}
              </select>
            </Field>
          </div>
          <div style={{ flex: 1 }}>
            <Field label="Etiketler" hint="Virgülle ayırın">
              <input className="input" value={tags} onChange={(e) => { setTags(e.target.value); setDirty(true); }} />
            </Field>
          </div>
        </div>
      </Card>

      <Card>
        <h2>Adımlar</h2>
        {steps.length === 0 ? (
          <Empty>Tüm adımlar silindi. Kaydetmeden geri dönerseniz değişiklikler uygulanmaz.</Empty>
        ) : (
          <ul className="steps">
            {steps.map((s, i) => (
              <li key={s.id ?? i}>
                <span className="step-no">{i + 1}</span>
                <div className="step-body">
                  <div className="step-title">
                    {stepTitle(s)}{' '}
                    {s.sensitive && <Chip kind="muted">Hassas</Chip>}{' '}
                    {s.dataBinding && <Chip kind="tag">Veriye bağlı</Chip>}
                  </div>
                  <div className="step-desc">{stepDescription(s, dsName(s.dataBinding?.testDataSetId))}</div>
                </div>
                <div className="step-tools">
                  {(s.action === 'type' || s.action === 'select' || s.action === 'navigate') &&
                    !s.dataBinding && (
                      <button className="icon-btn" title="Değeri düzenle" onClick={() => setEditingValue(i)}>✎</button>
                    )}
                  {(s.action === 'type' || s.action === 'upload') && (
                    <button className="icon-btn" title="Test verisine bağla" onClick={() => setBinding(i)}>⛓</button>
                  )}
                  {s.action === 'type' && (
                    <button className="icon-btn" title={s.sensitive ? 'Hassas işaretini kaldır' : 'Hassas olarak işaretle'} onClick={() => toggleSensitive(i)}>
                      {s.sensitive ? '👁' : '🔒'}
                    </button>
                  )}
                  <button className="icon-btn" onClick={() => move(i, -1)} disabled={i === 0} title="Yukarı taşı">↑</button>
                  <button className="icon-btn" onClick={() => move(i, 1)} disabled={i === steps.length - 1} title="Aşağı taşı">↓</button>
                  <button className="icon-btn" onClick={() => remove(i)} title="Adımı sil">🗑</button>
                </div>
              </li>
            ))}
          </ul>
        )}
        {error && <p className="error">{error}</p>}
      </Card>

      {launching && scenario && (
        <RunLaunchModal
          scenario={{ ...scenario, steps }}
          onClose={() => setLaunching(false)}
          onFinished={(runId) => {
            setLaunching(false);
            onRunFinished(runId);
          }}
        />
      )}
      {editingValue !== null && steps[editingValue] && (
        <EditValueModal
          step={steps[editingValue]}
          onClose={() => setEditingValue(null)}
          onSave={(value) => {
            mark(steps.map((st, k) => (k === editingValue ? { ...st, value } : st)));
            setEditingValue(null);
          }}
        />
      )}
      {binding !== null && steps[binding] && (
        <BindDataModal
          dataSets={dataSets}
          current={steps[binding].dataBinding}
          onClose={() => setBinding(null)}
          onBind={(db) => {
            mark(steps.map((s, k) => (k === binding ? { ...s, dataBinding: db } : s)));
            setBinding(null);
          }}
        />
      )}
    </>
  );
}

function BindDataModal({
  dataSets,
  current,
  onBind,
  onClose,
}: {
  dataSets: TestDataSet[];
  current: { testDataSetId: string; key: string } | null;
  onBind: (db: { testDataSetId: string; key: string } | null) => void;
  onClose: () => void;
}) {
  const [setId, setSetId] = useState(current?.testDataSetId ?? dataSets[0]?.id ?? '');
  const selected = dataSets.find((d) => d.id === setId);
  const [key, setKey] = useState(current?.key ?? '');

  return (
    <Modal title="Test verisine bağla" onClose={onClose}>
      {dataSets.length === 0 ? (
        <Empty>Önce “Test Verileri” ekranından bir veri seti oluşturun.</Empty>
      ) : (
        <>
          <p className="hint">
            Bu adım, kayıttaki sabit değer yerine seçtiğiniz veriyi kullanır. Aynı senaryoyu
            farklı verilerle tekrar koşabilirsiniz.
          </p>
          <Field label="Veri seti">
            <select className="input" value={setId} onChange={(e) => { setSetId(e.target.value); setKey(''); }}>
              {dataSets.map((d) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
          </Field>
          <Field label="Alan">
            <select className="input" value={key} onChange={(e) => setKey(e.target.value)}>
              <option value="">Seçin…</option>
              {selected?.entries.map((en) => (
                <option key={en.key} value={en.key}>{en.key}</option>
              ))}
            </select>
          </Field>
          <div className="row" style={{ marginTop: 16 }}>
            <Button disabled={!setId || !key} onClick={() => onBind({ testDataSetId: setId, key })}>Bağla</Button>
            {current && (
              <Button kind="danger-ghost" onClick={() => onBind(null)}>Bağlantıyı kaldır</Button>
            )}
            <Button kind="ghost" onClick={onClose}>Vazgeç</Button>
          </div>
        </>
      )}
    </Modal>
  );
}

/** Madde 7 — kayıttaki sabit değeri veriye bağlamadan hızlıca değiştirme. */
function EditValueModal({
  step,
  onSave,
  onClose,
}: {
  step: Step;
  onSave: (value: string) => void;
  onClose: () => void;
}) {
  const [value, setValue] = useState(step.value ?? '');
  const label =
    step.action === 'navigate'
      ? 'Gidilecek adres'
      : step.action === 'select'
        ? 'Seçilecek değer'
        : 'Yazılacak metin';
  return (
    <Modal title="Adım değerini düzenle" onClose={onClose}>
      <p className="hint">
        Bu adım her koşumda aşağıdaki sabit değeri kullanır. Aynı senaryoyu farklı
        verilerle koşmak isterseniz ⛓ ile bir test verisine bağlamak daha esnektir.
      </p>
      <Field label={label}>
        <input
          className="input"
          type={step.sensitive ? 'password' : step.action === 'navigate' ? 'url' : 'text'}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          autoFocus
        />
      </Field>
      <div className="row" style={{ marginTop: 16 }}>
        <Button onClick={() => onSave(value)} disabled={step.action === 'navigate' && !value.trim()}>
          Uygula
        </Button>
        <Button kind="ghost" onClick={onClose}>Vazgeç</Button>
      </div>
    </Modal>
  );
}
