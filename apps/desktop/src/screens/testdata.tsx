/** Test verisi yönetimi: text/file alanlar, hassas işaretleme (Bölüm 3.4). */
import { useEffect, useState } from 'react';
import { api } from '../api';
import { bridge } from '../bridge';
import type { TestDataSet } from '../types';
import { Button, Card, Chip, Empty, Field, Modal } from '../ui';

interface EntryDraft {
  key: string;
  type: 'text' | 'file';
  /** file tipi: buluta yüklendiyse depo anahtarı; yüklenmediyse boş. */
  value: string;
  fileName?: string;
  sensitive: boolean;
  /** Henüz buluta yüklenmemiş yerel dosya yolu — kaydederken yüklenir. */
  pendingPath?: string;
}

export function TestDataScreen() {
  const [sets, setSets] = useState<TestDataSet[]>([]);
  const [editing, setEditing] = useState<TestDataSet | 'new' | null>(null);

  const load = async () => setSets(await api.get<TestDataSet[]>('/test-data-sets'));
  useEffect(() => void load(), []);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Test Verileri</h1>
          <p className="sub">Senaryolarınızda sabit değer yerine kullanılacak veriler</p>
        </div>
        <Button onClick={() => setEditing('new')}>Yeni Veri Seti</Button>
      </div>
      <Card>
        {sets.length === 0 ? (
          <Empty>Henüz veri seti yok. Örn. “Deneme kullanıcısı” adında bir set oluşturup e-posta ve şifre alanları ekleyin.</Empty>
        ) : (
          <ul className="list">
            {sets.map((s) => (
              <li key={s.id}>
                <div className="grow">
                  <div className="item-title link" onClick={() => setEditing(s)}>{s.name}</div>
                  <div className="item-sub">{s.entries.length} alan · {s.entries.filter((e) => e.sensitive).length} hassas</div>
                </div>
                <Button kind="secondary" small onClick={() => setEditing(s)}>Düzenle</Button>
                <Button kind="danger-ghost" small onClick={() => void api.delete(`/test-data-sets/${s.id}`).then(load)}>Sil</Button>
              </li>
            ))}
          </ul>
        )}
      </Card>
      {editing && (
        <EditSetModal
          existing={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            void load();
          }}
        />
      )}
    </>
  );
}

function EditSetModal({
  existing,
  onClose,
  onSaved,
}: {
  existing: TestDataSet | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(existing?.name ?? '');
  const [entries, setEntries] = useState<EntryDraft[]>(
    existing?.entries.map((e) => ({ ...e })) ?? [{ key: '', type: 'text', value: '', sensitive: false }],
  );
  const [error, setError] = useState('');

  const update = (i: number, patch: Partial<EntryDraft>) =>
    setEntries(entries.map((e, k) => (k === i ? { ...e, ...patch } : e)));

  const pickFile = async (i: number) => {
    const file = await bridge().pickFile();
    if (file) update(i, { value: '', fileName: file.name, pendingPath: file.path });
  };

  const save = async () => {
    setError('');
    const clean = entries.filter((e) => e.key.trim());
    if (!name.trim()) return setError('Veri setine bir ad verin.');
    if (clean.length === 0) return setError('En az bir alan ekleyin.');
    try {
      // Yerel seçilen dosyalar önce buluta yüklenir; entry değeri depo anahtarı olur
      for (const e of clean) {
        if (e.type === 'file' && e.pendingPath) {
          const { base64 } = await bridge().readFile(e.pendingPath);
          const up = await api.post<{ key: string }>('/files', {
            fileName: e.fileName ?? e.key,
            base64,
          });
          e.value = up.key;
          delete e.pendingPath;
        }
      }
      const missing = clean.find((e) => e.type === 'file' && !e.value);
      if (missing) return setError(`“${missing.key}” alanı için bir dosya seçin.`);
      const body = {
        name: name.trim(),
        entries: clean.map(({ pendingPath: _p, ...rest }) => rest),
      };
      if (existing) await api.patch(`/test-data-sets/${existing.id}`, body);
      else await api.post('/test-data-sets', body);
      onSaved();
    } catch {
      setError('Kaydedilemedi. Lütfen tekrar deneyin.');
    }
  };

  return (
    <Modal title={existing ? 'Veri Setini Düzenle' : 'Yeni Veri Seti'} onClose={onClose}>
      <Field label="Set adı">
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Örn. Deneme kullanıcısı" autoFocus />
      </Field>
      <label className="field-label">Alanlar</label>
      <div className="stack">
        {entries.map((e, i) => (
          <div key={i} className="row" style={{ alignItems: 'center' }}>
            <input className="input" style={{ flex: 1.2 }} placeholder="Alan adı (örn. eposta)" value={e.key} onChange={(ev) => update(i, { key: ev.target.value })} />
            <select className="input" style={{ flex: 0.8 }} value={e.type} onChange={(ev) => update(i, { type: ev.target.value as 'text' | 'file', value: '', fileName: undefined })}>
              <option value="text">Metin</option>
              <option value="file">Dosya</option>
            </select>
            {e.type === 'text' ? (
              <input className="input" style={{ flex: 1.6 }} type={e.sensitive ? 'password' : 'text'} placeholder="Değer" value={e.value} onChange={(ev) => update(i, { value: ev.target.value })} />
            ) : (
              <div className="row" style={{ flex: 1.6 }}>
                <Button kind="secondary" small onClick={() => void pickFile(i)}>Dosya Seç</Button>
                {e.fileName && <Chip kind="muted">{e.fileName}</Chip>}
              </div>
            )}
            <button className="icon-btn" title={e.sensitive ? 'Hassas işaretini kaldır' : 'Hassas olarak işaretle'} onClick={() => update(i, { sensitive: !e.sensitive })}>
              {e.sensitive ? '🔒' : '🔓'}
            </button>
            <button className="icon-btn" title="Alanı kaldır" onClick={() => setEntries(entries.filter((_, k) => k !== i))}>🗑</button>
          </div>
        ))}
      </div>
      <div style={{ marginTop: 10 }}>
        <Button kind="ghost" small onClick={() => setEntries([...entries, { key: '', type: 'text', value: '', sensitive: false }])}>
          + Alan ekle
        </Button>
      </div>
      <p className="hint" style={{ marginTop: 8 }}>
        Hassas işaretli alanların değeri hiçbir ekranda ve raporda görünmez.
      </p>
      {error && <p className="error">{error}</p>}
      <div className="row" style={{ marginTop: 16 }}>
        <Button onClick={() => void save()}>Kaydet</Button>
        <Button kind="ghost" onClick={onClose}>Vazgeç</Button>
      </div>
    </Modal>
  );
}
