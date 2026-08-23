/**
 * Madde 1 — İlk açılış sunucu kurulumu.
 * Paketli sürümde config.json yoksa bir kez gösterilir; adres doğrulanıp
 * kaydedilir ve bir daha sorulmaz. IT config dosyası dağıttıysa hiç görünmez.
 */
import { useState } from 'react';
import { probeServer, setApiBase } from './api';
import { bridge } from './bridge';
import { Button, Field } from './ui';

export function ServerSetupScreen({ onDone }: { onDone: () => void }) {
  const [url, setUrl] = useState('https://');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setError('');
    const trimmed = url.trim().replace(/\/+$/, '');
    try {
      new URL(trimmed);
    } catch {
      return setError('Geçerli bir adres girin (örn. https://testflow.sirket.local).');
    }
    setBusy(true);
    const ok = await probeServer(trimmed);
    if (!ok) {
      setBusy(false);
      return setError(
        'Bu adreste TestFlow sunucusuna ulaşılamadı. Adresi kontrol edin veya IT ekibinize danışın.',
      );
    }
    await bridge().setConfig({ apiUrl: trimmed });
    setApiBase(trimmed);
    setBusy(false);
    onDone();
  };

  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <div className="auth-brand">
          Test<span>Flow</span>
        </div>
        <p className="sub">
          İlk kurulum: şirketinizin TestFlow sunucu adresini girin. Bu bilgi size IT
          ekibiniz veya yöneticiniz tarafından iletilmiştir; bir kez kaydedilir.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <Field label="Sunucu adresi">
            <input
              className="input"
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://testflow.sirket.local"
              autoFocus
            />
          </Field>
          {error && <p className="error">{error}</p>}
          <div style={{ marginTop: 18 }}>
            <Button type="submit" disabled={busy}>
              {busy ? 'Bağlantı sınanıyor…' : 'Bağlan ve Kaydet'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
