/** Ekip yönetimi (Bölüm 3.7): üye listesi, e-posta ile davet, rol görüntüleme. */
import { useEffect, useState } from 'react';
import { api, ApiError } from '../api';
import { useAuth } from '../auth';
import type { Member } from '../types';
import { Button, Card, Chip, Empty, Field } from '../ui';

export function TeamScreen() {
  const { me } = useAuth();
  const [members, setMembers] = useState<Member[]>([]);
  const [workspaceName, setWorkspaceName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const isAdmin = me?.role === 'admin';

  const load = async () => {
    const [ws, m] = await Promise.all([
      api.get<{ name: string }>('/workspace'),
      api.get<Member[]>('/workspace/members'),
    ]);
    setWorkspaceName(ws.name);
    setMembers(m);
  };
  useEffect(() => void load(), []);

  const invite = async () => {
    setError('');
    setNotice('');
    try {
      await api.post('/invites', { email: inviteEmail.trim() });
      setNotice(`Davet e-postası ${inviteEmail.trim()} adresine gönderildi. Kişi katıldığında listede görünecek.`);
      setInviteEmail('');
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Davet gönderilemedi.');
    }
  };

  const removeMember = async (id: string) => {
    setError('');
    try {
      await api.delete(`/workspace/members/${id}`);
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Üye çıkarılamadı.');
    }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Ekip</h1>
          <p className="sub">{workspaceName}</p>
        </div>
      </div>

      {isAdmin && (
        <Card>
          <h2>Üye davet et</h2>
          <div className="row" style={{ alignItems: 'flex-end' }}>
            <div style={{ flex: 1 }}>
              <Field label="E-posta">
                <input className="input" type="email" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} placeholder="ornek@sirket.com" />
              </Field>
            </div>
            <Button onClick={() => void invite()} disabled={!inviteEmail.includes('@')}>Davet Gönder</Button>
          </div>
          {notice && <p className="hint" style={{ color: 'var(--success)', marginTop: 8 }}>{notice}</p>}
        </Card>
      )}

      <Card>
        <h2>Üyeler</h2>
        {members.length === 0 ? (
          <Empty>Yükleniyor…</Empty>
        ) : (
          <ul className="list">
            {members.map((m) => (
              <li key={m.id}>
                <div className="grow">
                  <div className="item-title">{m.name || m.email}</div>
                  <div className="item-sub">{m.email}</div>
                </div>
                <Chip kind={m.role === 'admin' ? 'tag' : 'muted'}>
                  {m.role === 'admin' ? 'Yönetici' : 'Üye'}
                </Chip>
                {isAdmin && m.id !== me?.id && (
                  <Button kind="danger-ghost" small onClick={() => void removeMember(m.id)}>Çıkar</Button>
                )}
              </li>
            ))}
          </ul>
        )}
        {error && <p className="error">{error}</p>}
      </Card>
    </>
  );
}
