/** Ortam yönetimi (Bölüm 3.5): isim + temel adres. */
import { useEffect, useState } from 'react';
import { api } from '../api';
import type { Environment } from '../types';
import { Button, Card, Empty, Field, Modal } from '../ui';

export function EnvironmentsScreen() {
  const [envs, setEnvs] = useState<Environment[]>([]);
  const [editing, setEditing] = useState<Environment | 'new' | null>(null);

  const load = async () => setEnvs(await api.get<Environment[]>('/environments'));
  useEffect(() => void load(), []);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Ortamlar</h1>
          <p className="sub">Testlerinizin çalışacağı adresler (örn. Staging, Canlı)</p>
        </div>
        <Button onClick={() => setEditing('new')}>Yeni Ortam</Button>
      </div>
      <Card>
        {envs.length === 0 ? (
          <Empty>Henüz ortam yok. Örn. “Staging” adıyla test ortamınızın adresini ekleyin.</Empty>
        ) : (
          <ul className="list">
            {envs.map((e) => (
              <li key={e.id}>
                <div className="grow">
                  <div className="item-title">{e.name}</div>
                  <div className="item-sub">{e.baseUrl}</div>
                </div>
                <Button kind="secondary" small onClick={() => setEditing(e)}>Düzenle</Button>
                <Button kind="danger-ghost" small onClick={() => void api.delete(`/environments/${e.id}`).then(load)}>Sil</Button>
              </li>
            ))}
          </ul>
        )}
      </Card>
      {editing && (
        <EnvModal
          existing={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); void load(); }}
        />
      )}
    </>
  );
}

function EnvModal({
  existing,
  onClose,
  onSaved,
}: {
  existing: Environment | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(existing?.name ?? '');
  const [baseUrl, setBaseUrl] = useState(existing?.baseUrl ?? 'https://');
  const [error, setError] = useState('');

  const save = async () => {
    setError('');
    try {
      if (existing) await api.patch(`/environments/${existing.id}`, { name, baseUrl });
      else await api.post('/environments', { name, baseUrl });
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Kaydedilemedi.');
    }
  };

  return (
    <Modal title={existing ? 'Ortamı Düzenle' : 'Yeni Ortam'} onClose={onClose}>
      <Field label="Ortam adı">
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Örn. Staging" autoFocus />
      </Field>
      <Field label="Temel adres" hint="Senaryolar bu adres üzerinde koşar.">
        <input className="input" type="url" value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} placeholder="https://staging.uygulamaniz.com" />
      </Field>
      {error && <p className="error">{error}</p>}
      <div className="row" style={{ marginTop: 16 }}>
        <Button onClick={() => void save()}>Kaydet</Button>
        <Button kind="ghost" onClick={onClose}>Vazgeç</Button>
      </div>
    </Modal>
  );
}
